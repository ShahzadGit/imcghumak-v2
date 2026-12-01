// ============================================
// T075–T077, T080 (004-academic-setup P3): section timetable, save with clash check, publish, views (US7)
// FR-053–FR-059, FR-062, SC-005. Contract: specs/004-academic-setup/contracts/p3-timetable.ts; ADR-0003
// Every write locks the session row first (lockSession), so two saves can never both pass the clash check.
// ============================================

"use server";

import { revalidatePath } from "next/cache";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { AUDIT_ACTIONS, writeAudit, writeAudits, type AuditEntry } from "@/lib/audit";
import { loadSettings } from "@/lib/academic-setup/class-groups";
import { requirePermission } from "@/lib/academic-setup/require-permission";
import { SetupError, type ActionResult, type ErrorCode } from "@/lib/academic-setup/types";
import { checkClashes, DAY_SHORT, type ClashReport, type DayName, type SlotEntry } from "@/lib/timetable/clash-engine";
import { failFrom, plural, TX_OPTIONS } from "@/lib/timetable/action-utils";
import {
  buildContext,
  draftVersion,
  ENTRY_SELECT,
  engineOptions,
  lockSession,
  roomLabel,
  sectionGroupIds,
  sectionPeriodSet,
  sectionPeriodSets,
  toSlot,
  type EntryRow,
  type GroupMeta,
  type ResolvedPeriodSet,
} from "@/lib/timetable/context";
import { formatRange } from "@/lib/timetable/time";
import { roomWeekGrid, teacherWeekGrid } from "@/lib/timetable/views";
import type { WeekGrid } from "@/lib/timetable/week-grid";
import {
  discardSectionSchema,
  publishSectionSchema,
  saveSectionTimetableSchema,
  sectionTimetableQuerySchema,
  timetableViewSchema,
  type DiscardSectionInput,
  type PublishSectionInput,
  type SaveSectionTimetableInput,
  type SectionTimetableQueryInput,
  type TimetableViewInput,
} from "@/lib/validations/timetable";

const TIMETABLE_PATH = "/dashboard/admin/academic-setup/timetable";
const MY_PATHS = ["/dashboard/faculty/timetable", "/dashboard/student/timetable"];

type Tx = Prisma.TransactionClient;

// ============================================
// Types (contract P3, with the group data the browser engine needs)
// ============================================

export type EntryDto = {
  id: number;
  classGroupId: number;
  day: DayName;
  /** A period of THIS section's set at the entry's time (combined entries may be stored on a partner's period) */
  periodId: number;
  startMinute: number;
  endMinute: number;
  roomId: number | null;
};

export type PlaceableGroup = GroupMeta & { size: number };

export type SectionTimetable = {
  section: { id: number; name: string };
  sessionId: number;
  /** null → the section has no shift / period set for the session ("No shift") */
  periodSet: { id: number; name: string; days: DayName[]; periods: ResolvedPeriodSet["periods"] } | null;
  placeable: PlaceableGroup[];
  draft: EntryDto[];
  published: EntryDto[];
  hasUnpublishedChanges: boolean;
  version: string;
  /** Every other DRAFT entry in the session, as engine input */
  context: SlotEntry[];
  rooms: { id: number; label: string; capacity: number | null; isActive: boolean }[];
  limits: { maxTeacherPeriodsPerDay: number };
  /** Courses the section takes that have no class group yet (no teacher was ever assigned) */
  unassignedCourses: string[];
};

export type TimetableOptions = {
  sessions: { id: number; name: string; isActive: boolean }[];
  sections: { id: number; name: string; level: string }[];
  faculty: { facultyId: string; name: string }[];
  rooms: { id: number; label: string }[];
};

export type SaveFailure = { success: false; error: string; code?: ErrorCode; report?: ClashReport };
export type SaveSectionResult = { success: true; data: { version: string; report: ClashReport } } | SaveFailure;

export type PublishPreview = {
  alsoPublishedSections: string[];
  changedEntries: number;
  report: ClashReport;
};

class ClashError extends SetupError {
  constructor(public readonly report: ClashReport, message: string) {
    super("CLASH", message);
  }
}

function failSave(error: unknown, fallback: string): SaveFailure {
  if (error instanceof ClashError) return { success: false, error: error.message, code: "CLASH", report: error.report };
  return failFrom(error, fallback);
}

function clashSummary(report: ClashReport): string {
  const first = report.clashes[0]?.message ?? "";
  return `${plural(report.clashes.length, "clash", "clashes")} must be fixed first${first ? `: ${first}` : ""}`;
}

// ============================================
// Shared loading
// ============================================

type SectionScope = {
  section: { id: number; name: string };
  groupIds: number[];
  /** Sections of the section's groups, including combined partners */
  focusSectionIds: number[];
  periodSet: ResolvedPeriodSet | null;
};

async function loadScope(db: Tx, sessionId: number, sectionId: number): Promise<SectionScope> {
  const section = await db.section.findUnique({ where: { id: sectionId }, select: { id: true, name: true } });
  if (!section) throw new SetupError("NOT_FOUND", "Section not found");
  const session = await db.academicSession.findUnique({ where: { id: sessionId }, select: { id: true } });
  if (!session) throw new SetupError("NOT_FOUND", "Session not found");
  const groupIds = await sectionGroupIds(db, sectionId, sessionId);
  const members = groupIds.length
    ? await db.classGroupSection.findMany({ where: { classGroupId: { in: groupIds } }, select: { sectionId: true } })
    : [];
  const focusSectionIds = [...new Set([sectionId, ...members.map((m) => m.sectionId)])];
  const periodSet = await sectionPeriodSet(db, sectionId, sessionId);
  return { section, groupIds, focusSectionIds, periodSet };
}

function sameSet(a: readonly EntryRow[], b: readonly EntryRow[]): boolean {
  const key = (r: EntryRow) => `${r.classGroupId}|${r.day}|${r.startMinute}|${r.endMinute}|${r.roomId ?? ""}`;
  if (a.length !== b.length) return false;
  const left = new Set(a.map(key));
  return b.every((r) => left.has(key(r)));
}

function toDto(row: EntryRow, periodSet: ResolvedPeriodSet | null): EntryDto {
  const local = periodSet?.periods.find((p) => p.startMinute === row.startMinute && p.endMinute === row.endMinute);
  return {
    id: row.id,
    classGroupId: row.classGroupId,
    day: row.day,
    periodId: local?.id ?? row.periodId,
    startMinute: row.startMinute,
    endMinute: row.endMinute,
    roomId: row.roomId,
  };
}

// ============================================
// getTimetableOptions — permission: timetable.view
// ============================================

export async function getTimetableOptions(): Promise<ActionResult<TimetableOptions>> {
  const grant = await requirePermission("timetable.view");
  if (!grant.ok) return { success: false, error: grant.error, code: grant.code };
  try {
    const [sessions, sections, faculty, rooms] = await Promise.all([
      prisma.academicSession.findMany({ select: { id: true, name: true, isActive: true }, orderBy: { startDate: "desc" } }),
      prisma.section.findMany({
        where: { isActive: true },
        select: { id: true, name: true, programLevel: { select: { label: true, program: { select: { code: true } } } } },
        orderBy: { name: "asc" },
      }),
      prisma.faculty.findMany({ select: { id: true, user: { select: { name: true, email: true } } } }),
      prisma.room.findMany({ select: { id: true, name: true, building: true }, orderBy: [{ building: "asc" }, { name: "asc" }] }),
    ]);
    return {
      success: true,
      data: {
        sessions,
        sections: sections.map((s) => ({ id: s.id, name: s.name, level: `${s.programLevel.program.code} ${s.programLevel.label}` })),
        faculty: faculty
          .map((f) => ({ facultyId: f.id, name: f.user.name ?? f.user.email }))
          .sort((a, b) => a.name.localeCompare(b.name)),
        rooms: rooms.map((r) => ({ id: r.id, label: roomLabel(r) })),
      },
    };
  } catch (error) {
    return failFrom(error, "Failed to load timetable options");
  }
}

// ============================================
// getSectionTimetable — permission: timetable.view (FR-053, D4). One round trip.
// ============================================

export async function getSectionTimetable(input: SectionTimetableQueryInput): Promise<ActionResult<SectionTimetable>> {
  const grant = await requirePermission("timetable.view");
  if (!grant.ok) return { success: false, error: grant.error, code: grant.code };
  const parsed = sectionTimetableQuerySchema.safeParse(input);
  if (!parsed.success) return { success: false, error: parsed.error.errors[0].message, code: "VALIDATION" };
  const { sessionId, sectionId } = parsed.data;

  try {
    const data = await prisma.$transaction(async (tx) => {
      const scope = await loadScope(tx, sessionId, sectionId);
      const settings = await loadSettings(tx);
      const ctx = await buildContext(tx, sessionId, {
        state: "DRAFT",
        forGroupIds: scope.groupIds,
        focusSectionIds: scope.focusSectionIds,
      });
      const mine = new Set(scope.groupIds);
      const draftRows = ctx.rows.filter((r) => mine.has(r.classGroupId));
      const publishedRows = scope.groupIds.length
        ? ((await tx.timetableEntry.findMany({
            where: { classGroupId: { in: scope.groupIds }, status: "PUBLISHED" },
            select: ENTRY_SELECT,
          })) as EntryRow[])
        : [];
      const rooms = await tx.room.findMany({
        select: { id: true, name: true, building: true, capacity: true, isActive: true },
        orderBy: [{ building: "asc" }, { name: "asc" }],
      });

      // Courses the section takes without a class group: nothing to place until a teacher is assigned
      const section = await tx.section.findUniqueOrThrow({ where: { id: sectionId }, select: { programLevelId: true, disciplineId: true } });
      const groupCourseIds = new Set(scope.groupIds.map((g) => ctx.groups.get(g)?.courseId));
      const courses = await tx.course.findMany({
        where: {
          programLevelId: section.programLevelId,
          isActive: true,
          courseDisciplines: { some: { disciplineId: section.disciplineId } },
        },
        select: { id: true, name: true },
        orderBy: { name: "asc" },
      });

      const placeable: PlaceableGroup[] = scope.groupIds
        .map((id) => ctx.groups.get(id))
        .filter((g): g is GroupMeta => g !== undefined)
        .map((g) => ({ ...g, size: g.size ?? 0 }))
        .sort((a, b) => Number(b.isCompulsory) - Number(a.isCompulsory) || a.course.localeCompare(b.course));

      return {
        section: scope.section,
        sessionId,
        periodSet: scope.periodSet
          ? { id: scope.periodSet.id, name: scope.periodSet.name, days: scope.periodSet.days, periods: scope.periodSet.periods }
          : null,
        placeable,
        draft: draftRows.map((r) => toDto(r, scope.periodSet)),
        published: publishedRows.map((r) => toDto(r, scope.periodSet)),
        hasUnpublishedChanges: !sameSet(draftRows, publishedRows),
        version: await draftVersion(tx, scope.groupIds),
        context: ctx.entries.filter((e) => !mine.has(e.groupId)),
        rooms: rooms.map((r) => ({ id: r.id, label: roomLabel(r), capacity: r.capacity, isActive: r.isActive })),
        limits: { maxTeacherPeriodsPerDay: settings.maxTeacherPeriodsPerDay },
        unassignedCourses: courses.filter((c) => !groupCourseIds.has(c.id)).map((c) => c.name),
      } satisfies SectionTimetable;
    }, TX_OPTIONS);
    return { success: true, data };
  } catch (error) {
    return failFrom(error, "Failed to load the timetable");
  }
}

// ============================================
// saveSectionTimetable — permission: timetable.edit (FR-053–FR-055, SC-005)
// ============================================

type Proposed = { classGroupId: number; day: DayName; periodId: number; startMinute: number; endMinute: number; roomId: number };

export async function saveSectionTimetable(input: SaveSectionTimetableInput): Promise<SaveSectionResult> {
  const grant = await requirePermission("timetable.edit");
  if (!grant.ok) return { success: false, error: grant.error, code: grant.code };
  const parsed = saveSectionTimetableSchema.safeParse(input);
  if (!parsed.success) return { success: false, error: parsed.error.errors[0].message, code: "VALIDATION" };
  const { sessionId, sectionId, version, entries } = parsed.data;

  try {
    const data = await prisma.$transaction(async (tx) => {
      await lockSession(tx, sessionId);
      const scope = await loadScope(tx, sessionId, sectionId);

      // 1. Optimistic check
      const current = await draftVersion(tx, scope.groupIds);
      if (current !== version) {
        throw new SetupError("STALE", "Someone else changed this timetable since you opened it; it has been reloaded");
      }

      // 2. Periods (no breaks, in this section's set and days) and rooms (required, active)
      const set = scope.periodSet;
      if (!set) throw new SetupError("PRECONDITION", `${scope.section.name} has no shift for this session; set one on the Periods page`);
      const mine = new Set(scope.groupIds);
      const periods = new Map(set.periods.map((p) => [p.id, p]));
      const roomIds = [...new Set(entries.map((e) => e.roomId as number))];
      const rooms = new Map(
        (await tx.room.findMany({ where: { id: { in: roomIds } }, select: { id: true, name: true, isActive: true } })).map((r) => [r.id, r])
      );
      const proposed: Proposed[] = entries.map((e) => {
        if (!mine.has(e.classGroupId)) throw new SetupError("VALIDATION", "A class does not belong to this section");
        const period = periods.get(e.periodId);
        if (!period) throw new SetupError("PRECONDITION", "A period is not part of this section's period set");
        if (period.isBreak) throw new SetupError("PRECONDITION", `${period.label} is a break; classes cannot be placed there`);
        if (!set.days.includes(e.day)) throw new SetupError("PRECONDITION", `${scope.section.name} has no classes on ${DAY_SHORT[e.day]}`);
        const room = rooms.get(e.roomId as number);
        if (!room) throw new SetupError("NOT_FOUND", "Room not found");
        if (!room.isActive) throw new SetupError("PRECONDITION", `${room.name} is inactive; choose another room`);
        return { classGroupId: e.classGroupId, day: e.day, periodId: period.id, startMinute: period.startMinute, endMinute: period.endMinute, roomId: room.id };
      });

      // 3. Combined classes: every member section's period set must offer the same time (research D3)
      const ctx = await buildContext(tx, sessionId, { state: "DRAFT", forGroupIds: scope.groupIds, focusSectionIds: scope.focusSectionIds });
      const partnerIds = scope.focusSectionIds.filter((s) => s !== sectionId);
      const partnerSets = await sectionPeriodSets(tx, partnerIds, sessionId);
      const partnerNames = new Map(
        (await tx.section.findMany({ where: { id: { in: partnerIds } }, select: { id: true, name: true } })).map((s) => [s.id, s.name])
      );
      for (const p of proposed) {
        const meta = ctx.groups.get(p.classGroupId)!;
        for (const other of meta.sectionIds) {
          if (other === sectionId) continue;
          const otherSet = partnerSets.get(other);
          const ok =
            otherSet !== undefined &&
            otherSet.days.includes(p.day) &&
            otherSet.periods.some((x) => !x.isBreak && x.startMinute === p.startMinute && x.endMinute === p.endMinute);
          if (!ok) {
            throw new SetupError(
              "PRECONDITION",
              `${meta.course} is combined with ${partnerNames.get(other) ?? "another section"}, which has no class period ${DAY_SHORT[p.day]} ${formatRange(p.startMinute, p.endMinute)}`
            );
          }
        }
      }

      // 4. Clash check against the rebuilt context (SC-005: no saved state ever holds a hard clash)
      const candidates = proposed.map((p) => toSlot(p, ctx.groups.get(p.classGroupId)!));
      const opts = await engineOptions(tx, ctx.groups, scope.groupIds, (await loadSettings(tx)).maxTeacherPeriodsPerDay);
      const report = checkClashes(candidates, ctx.entries, opts);
      if (report.clashes.length > 0) throw new ClashError(report, clashSummary(report));

      // 5. Diff the DRAFT rows of the section's groups
      const existing = ctx.rows.filter((r) => mine.has(r.classGroupId));
      const keyOf = (r: { classGroupId: number; day: string; startMinute: number }) => `${r.classGroupId}|${r.day}|${r.startMinute}`;
      const before = new Map(existing.map((r) => [keyOf(r), r]));
      const after = new Map(proposed.map((p) => [keyOf(p), p]));
      const audits: AuditEntry[] = [];
      const auditBase = { actorId: grant.userId, entityType: "TimetableEntry", sessionId } as const;

      const removed = existing.filter((r) => !after.has(keyOf(r)));
      if (removed.length > 0) {
        await tx.timetableEntry.deleteMany({ where: { id: { in: removed.map((r) => r.id) } } });
        for (const r of removed) {
          audits.push({ ...auditBase, action: AUDIT_ACTIONS.TIMETABLE_ENTRY_DELETED, entityId: r.id, details: { classGroupId: r.classGroupId, day: r.day, startMinute: r.startMinute, roomId: r.roomId, sectionId } });
        }
      }
      for (const p of proposed) {
        const old = before.get(keyOf(p));
        if (!old) {
          const created = await tx.timetableEntry.create({
            data: { ...p, sessionId, status: "DRAFT", updatedById: grant.userId },
            select: { id: true },
          });
          audits.push({ ...auditBase, action: AUDIT_ACTIONS.TIMETABLE_ENTRY_CREATED, entityId: created.id, details: { ...p, sectionId } });
        } else if (old.roomId !== p.roomId || old.endMinute !== p.endMinute) {
          await tx.timetableEntry.update({
            where: { id: old.id },
            data: { roomId: p.roomId, endMinute: p.endMinute, updatedById: grant.userId },
          });
          audits.push({
            ...auditBase,
            action: AUDIT_ACTIONS.TIMETABLE_ENTRY_UPDATED,
            entityId: old.id,
            details: { classGroupId: p.classGroupId, day: p.day, startMinute: p.startMinute, from: { roomId: old.roomId }, to: { roomId: p.roomId }, sectionId },
          });
        }
      }
      // 6. Audit per entry change
      await writeAudits(tx, audits);

      return { version: await draftVersion(tx, scope.groupIds), report };
    }, TX_OPTIONS);
    revalidatePath(TIMETABLE_PATH);
    return { success: true, data };
  } catch (error) {
    return failSave(error, "Failed to save the timetable");
  }
}

// ============================================
// previewPublish / publishSection / discardSectionChanges (FR-062, ADR-0003)
// ============================================

/** Other sections that share a combined class with this one. */
async function partnerSectionNames(tx: Tx, scope: SectionScope): Promise<string[]> {
  const ids = scope.focusSectionIds.filter((s) => s !== scope.section.id);
  if (ids.length === 0) return [];
  const rows = await tx.section.findMany({ where: { id: { in: ids } }, select: { name: true }, orderBy: { name: "asc" } });
  return rows.map((r) => r.name);
}

/** Engine check of the state after publishing: PUBLISHED rows of other groups + DRAFT rows of these groups. */
async function mixedReport(tx: Tx, sessionId: number, scope: SectionScope): Promise<{ report: ClashReport; draft: EntryRow[] }> {
  const ctx = await buildContext(tx, sessionId, { state: "MIXED", forGroupIds: scope.groupIds, focusSectionIds: scope.focusSectionIds });
  const mine = new Set(scope.groupIds);
  const draft = ctx.rows.filter((r) => mine.has(r.classGroupId));
  const candidates = ctx.entries.filter((e) => mine.has(e.groupId));
  const opts = await engineOptions(tx, ctx.groups, scope.groupIds, (await loadSettings(tx)).maxTeacherPeriodsPerDay);
  return { report: checkClashes(candidates, ctx.entries, opts), draft };
}

export async function previewPublish(input: PublishSectionInput): Promise<ActionResult<PublishPreview>> {
  const grant = await requirePermission("timetable.publish");
  if (!grant.ok) return { success: false, error: grant.error, code: grant.code };
  const parsed = publishSectionSchema.safeParse(input);
  if (!parsed.success) return { success: false, error: parsed.error.errors[0].message, code: "VALIDATION" };
  const { sessionId, sectionId } = parsed.data;
  try {
    const data = await prisma.$transaction(async (tx) => {
      const scope = await loadScope(tx, sessionId, sectionId);
      const { report, draft } = await mixedReport(tx, sessionId, scope);
      const published = scope.groupIds.length
        ? ((await tx.timetableEntry.findMany({ where: { classGroupId: { in: scope.groupIds }, status: "PUBLISHED" }, select: ENTRY_SELECT })) as EntryRow[])
        : [];
      const key = (r: EntryRow) => `${r.classGroupId}|${r.day}|${r.startMinute}|${r.endMinute}|${r.roomId ?? ""}`;
      const pubKeys = new Set(published.map(key));
      const draftKeys = new Set(draft.map(key));
      const changedEntries = draft.filter((r) => !pubKeys.has(key(r))).length + published.filter((r) => !draftKeys.has(key(r))).length;
      return { alsoPublishedSections: await partnerSectionNames(tx, scope), changedEntries, report };
    }, TX_OPTIONS);
    return { success: true, data };
  } catch (error) {
    return failFrom(error, "Failed to prepare publishing");
  }
}

export async function publishSection(
  input: PublishSectionInput
): Promise<ActionResult<{ publishedGroups: number; alsoPublishedSections: string[] }> | SaveFailure> {
  const grant = await requirePermission("timetable.publish");
  if (!grant.ok) return { success: false, error: grant.error, code: grant.code };
  const parsed = publishSectionSchema.safeParse(input);
  if (!parsed.success) return { success: false, error: parsed.error.errors[0].message, code: "VALIDATION" };
  const { sessionId, sectionId, acknowledgeCombined } = parsed.data;

  try {
    const data = await prisma.$transaction(async (tx) => {
      await lockSession(tx, sessionId);
      const scope = await loadScope(tx, sessionId, sectionId);
      if (scope.groupIds.length === 0) throw new SetupError("PRECONDITION", `${scope.section.name} has no classes to publish`);
      const partners = await partnerSectionNames(tx, scope);
      if (partners.length > 0 && !acknowledgeCombined) {
        throw new SetupError(
          "PRECONDITION",
          `Publishing ${scope.section.name} also publishes its combined classes for ${partners.join(", ")}. Confirm to continue.`
        );
      }
      const { report, draft } = await mixedReport(tx, sessionId, scope);
      if (report.clashes.length > 0) throw new ClashError(report, clashSummary(report));

      await tx.timetableEntry.deleteMany({ where: { classGroupId: { in: scope.groupIds }, status: "PUBLISHED" } });
      if (draft.length > 0) {
        await tx.timetableEntry.createMany({
          data: draft.map((r) => ({
            classGroupId: r.classGroupId,
            sessionId,
            day: r.day,
            periodId: r.periodId,
            startMinute: r.startMinute,
            endMinute: r.endMinute,
            roomId: r.roomId,
            status: "PUBLISHED" as const,
            updatedById: grant.userId,
          })),
        });
      }
      await writeAudit(tx, {
        actorId: grant.userId,
        action: AUDIT_ACTIONS.TIMETABLE_PUBLISHED,
        entityType: "Section",
        entityId: sectionId,
        sessionId,
        details: { groupIds: scope.groupIds, entries: draft.length, alsoPublishedSections: partners },
      });
      return { publishedGroups: scope.groupIds.length, alsoPublishedSections: partners };
    }, TX_OPTIONS);
    revalidatePath(TIMETABLE_PATH);
    MY_PATHS.forEach((p) => revalidatePath(p));
    return { success: true, data };
  } catch (error) {
    return failSave(error, "Failed to publish the timetable");
  }
}

export async function discardSectionChanges(input: DiscardSectionInput): Promise<ActionResult<{ restored: number }>> {
  const grant = await requirePermission("timetable.edit");
  if (!grant.ok) return { success: false, error: grant.error, code: grant.code };
  const parsed = discardSectionSchema.safeParse(input);
  if (!parsed.success) return { success: false, error: parsed.error.errors[0].message, code: "VALIDATION" };
  const { sessionId, sectionId } = parsed.data;
  try {
    const restored = await prisma.$transaction(async (tx) => {
      await lockSession(tx, sessionId);
      const scope = await loadScope(tx, sessionId, sectionId);
      if (scope.groupIds.length === 0) return 0;
      const published = await tx.timetableEntry.findMany({
        where: { classGroupId: { in: scope.groupIds }, status: "PUBLISHED" },
        select: ENTRY_SELECT,
      });
      await tx.timetableEntry.deleteMany({ where: { classGroupId: { in: scope.groupIds }, status: "DRAFT" } });
      if (published.length > 0) {
        await tx.timetableEntry.createMany({
          data: published.map((r) => ({
            classGroupId: r.classGroupId,
            sessionId,
            day: r.day,
            periodId: r.periodId,
            startMinute: r.startMinute,
            endMinute: r.endMinute,
            roomId: r.roomId,
            status: "DRAFT" as const,
            updatedById: grant.userId,
          })),
        });
      }
      await writeAudit(tx, {
        actorId: grant.userId,
        action: AUDIT_ACTIONS.TIMETABLE_DISCARDED,
        entityType: "Section",
        entityId: sectionId,
        sessionId,
        details: { groupIds: scope.groupIds, restored: published.length },
      });
      return published.length;
    }, TX_OPTIONS);
    revalidatePath(TIMETABLE_PATH);
    return { success: true, data: { restored } };
  } catch (error) {
    return failFrom(error, "Failed to discard the changes");
  }
}

// ============================================
// getTeacherTimetable / getRoomTimetable — permission: timetable.view (FR-058)
// ============================================

export async function getTeacherTimetable(input: TimetableViewInput): Promise<ActionResult<WeekGrid>> {
  return viewGrid(input, "teacher");
}

export async function getRoomTimetable(input: TimetableViewInput): Promise<ActionResult<WeekGrid>> {
  return viewGrid(input, "room");
}

async function viewGrid(input: TimetableViewInput, kind: "teacher" | "room"): Promise<ActionResult<WeekGrid>> {
  const grant = await requirePermission("timetable.view");
  if (!grant.ok) return { success: false, error: grant.error, code: grant.code };
  const parsed = timetableViewSchema.safeParse(input);
  if (!parsed.success) return { success: false, error: parsed.error.errors[0].message, code: "VALIDATION" };
  const q = parsed.data;
  try {
    let grid: WeekGrid | null = null;
    if (kind === "teacher" && "facultyId" in q) grid = await teacherWeekGrid(prisma, q.sessionId, q.facultyId, q.state);
    else if (kind === "room" && "roomId" in q) grid = await roomWeekGrid(prisma, q.sessionId, q.roomId, q.state);
    else return { success: false, error: kind === "teacher" ? "Choose a teacher" : "Choose a room", code: "VALIDATION" };
    if (!grid) return { success: false, error: kind === "teacher" ? "Teacher not found" : "Room not found", code: "NOT_FOUND" };
    return { success: true, data: grid };
  } catch (error) {
    return failFrom(error, "Failed to load the timetable");
  }
}
