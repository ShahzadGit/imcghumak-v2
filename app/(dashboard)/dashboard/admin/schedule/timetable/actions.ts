// ============================================
// T102–T105 (004-academic-setup P3b): period-wise master grid, save, publish, discard, views (US7)
// FR-053–FR-059, FR-062, SC-005. Contracts: specs/004-academic-setup/contracts/p3b-period-grid.ts (grid),
// p3-timetable.ts (engine types); ADR-0003; research D9.
// The grid is every section of one program level on one shift. People edit placements (a class in a period
// with a room, on a set of days); storage stays one TimetableEntry per day. Every write locks the session row
// first (lockSession), so two saves can never both pass the clash check.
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
  sectionPeriodSets,
  toSlot,
  type EntryRow,
  type GroupMeta,
  type ResolvedPeriodSet,
} from "@/lib/timetable/context";
import {
  expandPlacement,
  groupClashesByPlacement,
  placementKey,
  PlacementError,
  toPlacements,
  type Placement,
  type PlacementClashes,
  type PlacementRow,
} from "@/lib/timetable/placements";
import type { PeriodGrid } from "@/lib/timetable/period-grid";
import { formatRange } from "@/lib/timetable/time";
import { roomPeriodView, sectionPeriodView, teacherPeriodView } from "@/lib/timetable/views";
import {
  discardSectionSchema,
  masterGridQuerySchema,
  publishSectionsSchema,
  saveMasterGridSchema,
  timetableViewSchema,
  type DiscardSectionInput,
  type MasterGridQueryInput,
  type PublishSectionsInput,
  type SaveMasterGridInput,
  type TimetableViewInput,
} from "@/lib/validations/timetable";

const TIMETABLE_PATH = "/dashboard/admin/schedule/timetable";
const MY_PATHS = ["/dashboard/faculty/timetable", "/dashboard/student/timetable"];

type Tx = Prisma.TransactionClient;

// ============================================
// Types (contract P3b)
// ============================================

export type PlaceableGroup = GroupMeta & { size: number };

export type GridSection = {
  id: number;
  name: string;
  /** This section's class groups (its own and combined ones), compulsory first */
  placeable: PlaceableGroup[];
  hasUnpublishedChanges: boolean;
  /** Courses the section takes that have no class group yet (no teacher assigned) */
  unassignedCourses: string[];
};

export type MasterGrid = {
  sessionId: number;
  programLevelId: number;
  shiftId: number;
  /** null → the shift has no period set for this session */
  periodSet: { id: number; name: string; days: DayName[]; periods: ResolvedPeriodSet["periods"] } | null;
  sections: GridSection[];
  draft: Placement[];
  published: Placement[];
  version: string;
  /** Every other DRAFT entry in the session, as engine input */
  context: SlotEntry[];
  rooms: { id: number; label: string; capacity: number | null; isActive: boolean }[];
  limits: { maxTeacherPeriodsPerDay: number };
};

export type GridPlacementInput = { classGroupId: number; periodId: number; roomId: number; days: DayName[] };

export type TimetableOptions = {
  sessions: { id: number; name: string; isActive: boolean }[];
  levels: { id: number; label: string }[];
  /** Shifts with a period set per session */
  shifts: { id: number; name: string; sessionIds: number[] }[];
  sections: { id: number; name: string; level: string }[];
  faculty: { facultyId: string; name: string }[];
  rooms: { id: number; label: string }[];
};

export type SaveFailure = {
  success: false;
  error: string;
  code?: ErrorCode;
  report?: ClashReport;
  byPlacement?: PlacementClashes;
};
export type SaveGridResult = { success: true; data: { version: string; report: ClashReport } } | SaveFailure;

export type PublishPreview = { alsoPublishedSections: string[]; changedEntries: number; report: ClashReport };
export type PublishSectionsResult = {
  published: string[];
  alsoPublishedSections: string[];
  refused: { section: string; reason: string }[];
};

class ClashError extends SetupError {
  constructor(
    public readonly report: ClashReport,
    public readonly byPlacement: PlacementClashes | undefined,
    message: string
  ) {
    super("CLASH", message);
  }
}

function failSave(error: unknown, fallback: string): SaveFailure {
  if (error instanceof ClashError) {
    return { success: false, error: error.message, code: "CLASH", report: error.report, byPlacement: error.byPlacement };
  }
  return failFrom(error, fallback);
}

function clashSummary(report: ClashReport): string {
  const first = report.clashes[0]?.message ?? "";
  return `${plural(report.clashes.length, "clash", "clashes")} must be fixed first${first ? `: ${first}` : ""}`;
}

const rowKey = (r: { classGroupId: number; day: string; startMinute: number; endMinute: number; roomId: number | null }) =>
  `${r.classGroupId}|${r.day}|${r.startMinute}|${r.endMinute}|${r.roomId ?? ""}`;

function sameSet(a: readonly EntryRow[], b: readonly EntryRow[]): boolean {
  if (a.length !== b.length) return false;
  const left = new Set(a.map(rowKey));
  return b.every((r) => left.has(rowKey(r)));
}

/** Rows as placements on the grid's periods (matched by time, so a combined entry stored on a partner's period still lands). */
function placementsOf(rows: readonly EntryRow[], set: ResolvedPeriodSet): Placement[] {
  const byTime = new Map(set.periods.map((p) => [`${p.startMinute}-${p.endMinute}`, p.id]));
  return toPlacements(
    rows.flatMap((r) => {
      const periodId = byTime.get(`${r.startMinute}-${r.endMinute}`);
      return periodId === undefined ? [] : [{ classGroupId: r.classGroupId, day: r.day, periodId, roomId: r.roomId }];
    })
  );
}

// ============================================
// Scopes
// ============================================

type GridScope = {
  sections: { id: number; name: string; disciplineId: number }[];
  periodSet: ResolvedPeriodSet | null;
  /** Every class group of the grid's sections */
  groupIds: number[];
  groupsBySection: Map<number, number[]>;
  /** Sections of those groups, including combined partners outside the grid */
  focusSectionIds: number[];
};

async function loadGridScope(db: Tx, sessionId: number, programLevelId: number, shiftId: number): Promise<GridScope> {
  const [session, level, shift] = await Promise.all([
    db.academicSession.findUnique({ where: { id: sessionId }, select: { id: true } }),
    db.programLevel.findUnique({ where: { id: programLevelId }, select: { id: true } }),
    db.shift.findUnique({ where: { id: shiftId }, select: { id: true } }),
  ]);
  if (!session) throw new SetupError("NOT_FOUND", "Session not found");
  if (!level) throw new SetupError("NOT_FOUND", "Level not found");
  if (!shift) throw new SetupError("NOT_FOUND", "Shift not found");

  // A section's shift: its own, else its program's default (research D3)
  const sections = await db.section.findMany({
    where: {
      programLevelId,
      isActive: true,
      OR: [{ shiftId }, { shiftId: null, programLevel: { program: { defaultShiftId: shiftId } } }],
    },
    select: { id: true, name: true, disciplineId: true },
    orderBy: { name: "asc" },
  });
  const schedule = await db.shiftSchedule.findUnique({
    where: { shiftId_sessionId: { shiftId, sessionId } },
    select: {
      periodSet: {
        select: {
          id: true,
          name: true,
          days: true,
          isActive: true,
          periods: {
            select: { id: true, label: true, sortOrder: true, startMinute: true, endMinute: true, isBreak: true },
            orderBy: { sortOrder: "asc" },
          },
        },
      },
    },
  });
  const sectionIds = sections.map((s) => s.id);
  const links = sectionIds.length
    ? await db.classGroupSection.findMany({ where: { sectionId: { in: sectionIds }, sessionId }, select: { sectionId: true, classGroupId: true } })
    : [];
  const groupsBySection = new Map<number, number[]>(sectionIds.map((id) => [id, []]));
  for (const l of links) groupsBySection.get(l.sectionId)!.push(l.classGroupId);
  const groupIds = [...new Set(links.map((l) => l.classGroupId))].sort((a, b) => a - b);
  const members = groupIds.length
    ? await db.classGroupSection.findMany({ where: { classGroupId: { in: groupIds } }, select: { sectionId: true } })
    : [];
  const focusSectionIds = [...new Set([...sectionIds, ...members.map((m) => m.sectionId)])];
  return {
    sections,
    periodSet: (schedule?.periodSet as ResolvedPeriodSet | undefined) ?? null,
    groupIds,
    groupsBySection,
    focusSectionIds,
  };
}

type SectionScope = {
  section: { id: number; name: string };
  groupIds: number[];
  /** Sections of the section's groups, including combined partners */
  focusSectionIds: number[];
};

async function loadScope(db: Tx, sessionId: number, sectionId: number): Promise<SectionScope> {
  const section = await db.section.findUnique({ where: { id: sectionId }, select: { id: true, name: true } });
  if (!section) throw new SetupError("NOT_FOUND", "Section not found");
  const groupIds = await sectionGroupIds(db, sectionId, sessionId);
  const members = groupIds.length
    ? await db.classGroupSection.findMany({ where: { classGroupId: { in: groupIds } }, select: { sectionId: true } })
    : [];
  return { section, groupIds, focusSectionIds: [...new Set([sectionId, ...members.map((m) => m.sectionId)])] };
}

// ============================================
// getTimetableOptions — permission: timetable.view
// ============================================

export async function getTimetableOptions(): Promise<ActionResult<TimetableOptions>> {
  const grant = await requirePermission("timetable.view");
  if (!grant.ok) return { success: false, error: grant.error, code: grant.code };
  try {
    const [sessions, levels, shifts, sections, faculty, rooms] = await Promise.all([
      prisma.academicSession.findMany({ select: { id: true, name: true, isActive: true }, orderBy: { startDate: "desc" } }),
      prisma.programLevel.findMany({
        where: { sections: { some: { isActive: true } } },
        select: { id: true, label: true, program: { select: { code: true } } },
        orderBy: [{ program: { code: "asc" } }, { label: "asc" }],
      }),
      prisma.shift.findMany({
        where: { isActive: true },
        select: { id: true, name: true, schedules: { select: { sessionId: true } } },
        orderBy: { name: "asc" },
      }),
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
        levels: levels.map((l) => ({ id: l.id, label: `${l.program.code} ${l.label}` })),
        shifts: shifts.map((s) => ({ id: s.id, name: s.name, sessionIds: s.schedules.map((x) => x.sessionId) })),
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
// getMasterGrid — permission: timetable.view (FR-053, D9). One round trip.
// ============================================

export async function getMasterGrid(input: MasterGridQueryInput): Promise<ActionResult<MasterGrid>> {
  const grant = await requirePermission("timetable.view");
  if (!grant.ok) return { success: false, error: grant.error, code: grant.code };
  const parsed = masterGridQuerySchema.safeParse(input);
  if (!parsed.success) return { success: false, error: parsed.error.errors[0].message, code: "VALIDATION" };
  const { sessionId, programLevelId, shiftId } = parsed.data;

  try {
    const data = await prisma.$transaction(async (tx) => {
      const scope = await loadGridScope(tx, sessionId, programLevelId, shiftId);
      const settings = await loadSettings(tx);
      const ctx = await buildContext(tx, sessionId, { state: "DRAFT", forGroupIds: scope.groupIds, focusSectionIds: scope.focusSectionIds });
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
      // Courses without a class group: nothing to place until a teacher is assigned
      const courses = await tx.course.findMany({
        where: { programLevelId, isActive: true },
        select: { id: true, name: true, courseDisciplines: { select: { disciplineId: true } } },
        orderBy: { name: "asc" },
      });

      const sections: GridSection[] = scope.sections.map((s) => {
        const own = scope.groupsBySection.get(s.id) ?? [];
        const ownSet = new Set(own);
        const placeable = own
          .map((id) => ctx.groups.get(id))
          .filter((g): g is GroupMeta => g !== undefined)
          .map((g) => ({ ...g, size: g.size ?? 0 }))
          .sort((a, b) => Number(b.isCompulsory) - Number(a.isCompulsory) || a.course.localeCompare(b.course));
        const courseIds = new Set(placeable.map((g) => g.courseId));
        return {
          id: s.id,
          name: s.name,
          placeable,
          hasUnpublishedChanges: !sameSet(
            draftRows.filter((r) => ownSet.has(r.classGroupId)),
            publishedRows.filter((r) => ownSet.has(r.classGroupId))
          ),
          unassignedCourses: courses
            .filter((c) => c.courseDisciplines.some((d) => d.disciplineId === s.disciplineId) && !courseIds.has(c.id))
            .map((c) => c.name),
        };
      });

      const set = scope.periodSet;
      return {
        sessionId,
        programLevelId,
        shiftId,
        periodSet: set ? { id: set.id, name: set.name, days: set.days, periods: set.periods } : null,
        sections,
        draft: set ? placementsOf(draftRows, set) : [],
        published: set ? placementsOf(publishedRows, set) : [],
        version: await draftVersion(tx, scope.groupIds),
        context: ctx.entries.filter((e) => !mine.has(e.groupId)),
        rooms: rooms.map((r) => ({ id: r.id, label: roomLabel(r), capacity: r.capacity, isActive: r.isActive })),
        limits: { maxTeacherPeriodsPerDay: settings.maxTeacherPeriodsPerDay },
      } satisfies MasterGrid;
    }, TX_OPTIONS);
    return { success: true, data };
  } catch (error) {
    return failFrom(error, "Failed to load the timetable");
  }
}

// ============================================
// saveMasterGrid — permission: timetable.edit (FR-053–FR-055, SC-005)
// ============================================

/**
 * Replaces the DRAFT rows of `groupIds` with `proposed` after every check (P3 save pipeline, now over a whole
 * grid): version (STALE) → rooms → combined members' period sets → clash engine (CLASH) → diff → audit.
 */
async function saveDraftForGroups(
  tx: Tx,
  args: {
    actorId: string;
    sessionId: number;
    groupIds: number[];
    focusSectionIds: number[];
    /** Sections whose period set is the one the rows were expanded from */
    gridSectionIds: number[];
    version: string;
    proposed: PlacementRow[];
    placements: Placement[];
    set: ResolvedPeriodSet;
    auditDetails: Record<string, unknown>;
  }
): Promise<{ version: string; report: ClashReport }> {
  const { sessionId, groupIds, proposed } = args;
  // 1. Optimistic check
  if ((await draftVersion(tx, groupIds)) !== args.version) {
    throw new SetupError("STALE", "Someone else changed this timetable since you opened it; it has been reloaded");
  }

  // 2. Rooms: required (schema) and active
  const roomIds = [...new Set(proposed.map((p) => p.roomId))];
  const rooms = new Map(
    (await tx.room.findMany({ where: { id: { in: roomIds } }, select: { id: true, name: true, isActive: true } })).map((r) => [r.id, r])
  );
  for (const id of roomIds) {
    const room = rooms.get(id);
    if (!room) throw new SetupError("NOT_FOUND", "Room not found");
    if (!room.isActive) throw new SetupError("PRECONDITION", `${room.name} is inactive; choose another room`);
  }

  // 3. Combined classes: every member section outside the grid must offer the same time (research D3)
  const ctx = await buildContext(tx, sessionId, { state: "DRAFT", forGroupIds: groupIds, focusSectionIds: args.focusSectionIds });
  const inGrid = new Set(args.gridSectionIds);
  const partnerIds = args.focusSectionIds.filter((s) => !inGrid.has(s));
  if (partnerIds.length > 0) {
    const partnerSets = await sectionPeriodSets(tx, partnerIds, sessionId);
    const partnerNames = new Map(
      (await tx.section.findMany({ where: { id: { in: partnerIds } }, select: { id: true, name: true } })).map((s) => [s.id, s.name])
    );
    for (const p of proposed) {
      const meta = ctx.groups.get(p.classGroupId)!;
      for (const other of meta.sectionIds) {
        if (inGrid.has(other)) continue;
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
  }

  // 4. Clash check against the rebuilt context (SC-005: no saved state ever holds a hard clash)
  const candidates = proposed.map((p) => toSlot(p, ctx.groups.get(p.classGroupId)!));
  const opts = await engineOptions(tx, ctx.groups, groupIds, (await loadSettings(tx)).maxTeacherPeriodsPerDay);
  const report = checkClashes(candidates, ctx.entries, opts);
  if (report.clashes.length > 0) {
    throw new ClashError(report, groupClashesByPlacement(report, args.placements, args.set), clashSummary(report));
  }

  // 5. Diff the DRAFT rows of the groups (one row per group, day and start)
  const mine = new Set(groupIds);
  const existing = ctx.rows.filter((r) => mine.has(r.classGroupId));
  const keyOf = (r: { classGroupId: number; day: string; startMinute: number }) => `${r.classGroupId}|${r.day}|${r.startMinute}`;
  const before = new Map(existing.map((r) => [keyOf(r), r]));
  const after = new Map(proposed.map((p) => [keyOf(p), p]));
  const audits: AuditEntry[] = [];
  const auditBase = { actorId: args.actorId, entityType: "TimetableEntry", sessionId } as const;

  const removed = existing.filter((r) => !after.has(keyOf(r)));
  if (removed.length > 0) {
    await tx.timetableEntry.deleteMany({ where: { id: { in: removed.map((r) => r.id) } } });
    for (const r of removed) {
      audits.push({
        ...auditBase,
        action: AUDIT_ACTIONS.TIMETABLE_ENTRY_DELETED,
        entityId: r.id,
        details: { classGroupId: r.classGroupId, day: r.day, startMinute: r.startMinute, roomId: r.roomId, ...args.auditDetails },
      });
    }
  }
  for (const p of proposed) {
    const old = before.get(keyOf(p));
    if (!old) {
      const created = await tx.timetableEntry.create({
        data: { ...p, sessionId, status: "DRAFT", updatedById: args.actorId },
        select: { id: true },
      });
      audits.push({ ...auditBase, action: AUDIT_ACTIONS.TIMETABLE_ENTRY_CREATED, entityId: created.id, details: { ...p, ...args.auditDetails } });
    } else if (old.roomId !== p.roomId || old.endMinute !== p.endMinute || old.periodId !== p.periodId) {
      await tx.timetableEntry.update({
        where: { id: old.id },
        data: { roomId: p.roomId, endMinute: p.endMinute, periodId: p.periodId, updatedById: args.actorId },
      });
      audits.push({
        ...auditBase,
        action: AUDIT_ACTIONS.TIMETABLE_ENTRY_UPDATED,
        entityId: old.id,
        details: { classGroupId: p.classGroupId, day: p.day, startMinute: p.startMinute, from: { roomId: old.roomId }, to: { roomId: p.roomId }, ...args.auditDetails },
      });
    }
  }
  // 6. Audit per entry change
  await writeAudits(tx, audits);
  return { version: await draftVersion(tx, groupIds), report };
}

export async function saveMasterGrid(input: SaveMasterGridInput): Promise<SaveGridResult> {
  const grant = await requirePermission("timetable.edit");
  if (!grant.ok) return { success: false, error: grant.error, code: grant.code };
  const parsed = saveMasterGridSchema.safeParse(input);
  if (!parsed.success) return { success: false, error: parsed.error.errors[0].message, code: "VALIDATION" };
  const { sessionId, programLevelId, shiftId, version } = parsed.data;

  try {
    const data = await prisma.$transaction(async (tx) => {
      await lockSession(tx, sessionId);
      const scope = await loadGridScope(tx, sessionId, programLevelId, shiftId);
      const set = scope.periodSet;
      if (!set) throw new SetupError("PRECONDITION", "This shift has no period set for the session; link one on the Periods & shifts page");
      const mine = new Set(scope.groupIds);

      const placements: Placement[] = parsed.data.placements.map((p) => ({
        key: placementKey(p.classGroupId, p.periodId, p.roomId as number),
        classGroupId: p.classGroupId,
        periodId: p.periodId,
        roomId: p.roomId as number,
        days: p.days,
      }));
      const proposed: PlacementRow[] = [];
      for (const p of placements) {
        if (!mine.has(p.classGroupId)) throw new SetupError("VALIDATION", "A class does not belong to a section in this grid");
        try {
          proposed.push(...expandPlacement(p, set));
        } catch (e) {
          if (e instanceof PlacementError) throw new SetupError(e.code, e.message);
          throw e;
        }
      }

      return saveDraftForGroups(tx, {
        actorId: grant.userId,
        sessionId,
        groupIds: scope.groupIds,
        focusSectionIds: scope.focusSectionIds,
        gridSectionIds: scope.sections.map((s) => s.id),
        version,
        proposed,
        placements,
        set,
        auditDetails: { programLevelId, shiftId },
      });
    }, TX_OPTIONS);
    revalidatePath(TIMETABLE_PATH);
    return { success: true, data };
  } catch (error) {
    return failSave(error, "Failed to save the timetable");
  }
}

// ============================================
// previewPublishSections / publishSections / discardSectionChanges (FR-062, ADR-0003)
// ============================================

/** Engine check of the state after publishing: PUBLISHED rows of other groups + DRAFT rows of these groups. */
async function mixedReport(
  tx: Tx,
  sessionId: number,
  groupIds: number[],
  focusSectionIds: number[]
): Promise<{ report: ClashReport; draft: EntryRow[] }> {
  const ctx = await buildContext(tx, sessionId, { state: "MIXED", forGroupIds: groupIds, focusSectionIds });
  const mine = new Set(groupIds);
  const draft = ctx.rows.filter((r) => mine.has(r.classGroupId));
  const candidates = ctx.entries.filter((e) => mine.has(e.groupId));
  const opts = await engineOptions(tx, ctx.groups, groupIds, (await loadSettings(tx)).maxTeacherPeriodsPerDay);
  return { report: checkClashes(candidates, ctx.entries, opts), draft };
}

async function sectionScopes(tx: Tx, sessionId: number, sectionIds: number[]) {
  const scopes: SectionScope[] = [];
  for (const id of sectionIds) scopes.push(await loadScope(tx, sessionId, id));
  const requested = new Set(sectionIds);
  const partnerIds = [...new Set(scopes.flatMap((s) => s.focusSectionIds))].filter((id) => !requested.has(id));
  const names = new Map(
    partnerIds.length
      ? (await tx.section.findMany({ where: { id: { in: partnerIds } }, select: { id: true, name: true } })).map((s) => [s.id, s.name] as const)
      : []
  );
  /** Names of the sections outside the request that share a class group with `list` */
  const partnersOf = (list: readonly SectionScope[]) =>
    [...new Set(list.flatMap((s) => s.focusSectionIds))]
      .filter((id) => names.has(id))
      .map((id) => names.get(id)!)
      .sort((a, b) => a.localeCompare(b));
  return { scopes, partners: partnersOf(scopes), partnersOf };
}

export async function previewPublishSections(input: PublishSectionsInput): Promise<ActionResult<PublishPreview>> {
  const grant = await requirePermission("timetable.publish");
  if (!grant.ok) return { success: false, error: grant.error, code: grant.code };
  const parsed = publishSectionsSchema.safeParse(input);
  if (!parsed.success) return { success: false, error: parsed.error.errors[0].message, code: "VALIDATION" };
  const { sessionId, sectionIds } = parsed.data;
  try {
    const data = await prisma.$transaction(async (tx) => {
      const { scopes, partners } = await sectionScopes(tx, sessionId, sectionIds);
      const groupIds = [...new Set(scopes.flatMap((s) => s.groupIds))];
      const focus = [...new Set(scopes.flatMap((s) => s.focusSectionIds))];
      const { report, draft } = await mixedReport(tx, sessionId, groupIds, focus);
      const published = groupIds.length
        ? ((await tx.timetableEntry.findMany({ where: { classGroupId: { in: groupIds }, status: "PUBLISHED" }, select: ENTRY_SELECT })) as EntryRow[])
        : [];
      const pubKeys = new Set(published.map(rowKey));
      const draftKeys = new Set(draft.map(rowKey));
      const changedEntries = draft.filter((r) => !pubKeys.has(rowKey(r))).length + published.filter((r) => !draftKeys.has(rowKey(r))).length;
      return { alsoPublishedSections: partners, changedEntries, report };
    }, TX_OPTIONS);
    return { success: true, data };
  } catch (error) {
    return failFrom(error, "Failed to prepare publishing");
  }
}

/**
 * Publishes each section whose mixed state is clash-free; the others are returned as refused, not fatal.
 * Sections are retried while any section publishes, so "Publish all" does not depend on the order.
 */
export async function publishSections(input: PublishSectionsInput): Promise<ActionResult<PublishSectionsResult>> {
  const grant = await requirePermission("timetable.publish");
  if (!grant.ok) return { success: false, error: grant.error, code: grant.code };
  const parsed = publishSectionsSchema.safeParse(input);
  if (!parsed.success) return { success: false, error: parsed.error.errors[0].message, code: "VALIDATION" };
  const { sessionId, acknowledgeCombined } = parsed.data;
  const sectionIds = [...new Set(parsed.data.sectionIds)];

  try {
    const data = await prisma.$transaction(async (tx) => {
      await lockSession(tx, sessionId);
      const { scopes, partners, partnersOf } = await sectionScopes(tx, sessionId, sectionIds);
      if (partners.length > 0 && !acknowledgeCombined) {
        throw new SetupError(
          "PRECONDITION",
          `Publishing also publishes the shared combined classes for ${partners.join(", ")}. Confirm to continue.`
        );
      }

      const published: SectionScope[] = [];
      const reasons = new Map<number, string>();
      let pending = scopes.filter((s) => {
        if (s.groupIds.length === 0) reasons.set(s.section.id, "No classes to publish");
        return s.groupIds.length > 0;
      });
      let progressed = true;
      while (progressed && pending.length > 0) {
        progressed = false;
        const next: SectionScope[] = [];
        for (const scope of pending) {
          const { report, draft } = await mixedReport(tx, sessionId, scope.groupIds, scope.focusSectionIds);
          if (report.clashes.length > 0) {
            reasons.set(scope.section.id, clashSummary(report));
            next.push(scope);
            continue;
          }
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
            entityId: scope.section.id,
            sessionId,
            details: { groupIds: scope.groupIds, entries: draft.length },
          });
          reasons.delete(scope.section.id);
          published.push(scope);
          progressed = true;
        }
        pending = next;
      }
      const refused = scopes
        .filter((s) => reasons.has(s.section.id))
        .map((s) => ({ section: s.section.name, reason: reasons.get(s.section.id)! }));
      // Only the partners of sections that were actually published had their shared classes published
      return { published: published.map((s) => s.section.name), alsoPublishedSections: partnersOf(published), refused };
    }, TX_OPTIONS);
    revalidatePath(TIMETABLE_PATH);
    MY_PATHS.forEach((p) => revalidatePath(p));
    return { success: true, data };
  } catch (error) {
    return failFrom(error, "Failed to publish the timetable");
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
// Views — permission: timetable.view (FR-058). Period grids, no day columns.
// ============================================

export async function getSectionView(input: TimetableViewInput): Promise<ActionResult<PeriodGrid>> {
  return view(input, "section");
}

export async function getTeacherView(input: TimetableViewInput): Promise<ActionResult<PeriodGrid>> {
  return view(input, "teacher");
}

export async function getRoomView(input: TimetableViewInput): Promise<ActionResult<PeriodGrid>> {
  return view(input, "room");
}

const VIEW_LABEL = { section: "section", teacher: "teacher", room: "room" } as const;

async function view(input: TimetableViewInput, kind: "section" | "teacher" | "room"): Promise<ActionResult<PeriodGrid>> {
  const grant = await requirePermission("timetable.view");
  if (!grant.ok) return { success: false, error: grant.error, code: grant.code };
  const parsed = timetableViewSchema.safeParse(input);
  if (!parsed.success) return { success: false, error: parsed.error.errors[0].message, code: "VALIDATION" };
  const q = parsed.data;
  try {
    let grid: PeriodGrid | null;
    if (kind === "section" && "sectionId" in q) grid = await sectionPeriodView(prisma, q.sessionId, q.sectionId, q.state);
    else if (kind === "teacher" && "facultyId" in q) grid = await teacherPeriodView(prisma, q.sessionId, q.facultyId, q.state);
    else if (kind === "room" && "roomId" in q) grid = await roomPeriodView(prisma, q.sessionId, q.roomId, q.state);
    else return { success: false, error: `Choose a ${VIEW_LABEL[kind]}`, code: "VALIDATION" };
    if (!grid) return { success: false, error: `${VIEW_LABEL[kind][0].toUpperCase()}${VIEW_LABEL[kind].slice(1)} not found`, code: "NOT_FOUND" };
    return { success: true, data: grid };
  } catch (error) {
    return failFrom(error, "Failed to load the timetable");
  }
}
