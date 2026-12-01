// ============================================
// T070 (004-academic-setup P3): period set and shift actions (US6)
// FR-050, FR-051, FR-059. Contract: specs/004-academic-setup/contracts/p3-timetable.ts
// Order in every action: requirePermission → Zod → transaction (+ audit) → revalidatePath
// ============================================

"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { AUDIT_ACTIONS, writeAudit } from "@/lib/audit";
import { requirePermission } from "@/lib/academic-setup/require-permission";
import { SetupError, type ActionResult } from "@/lib/academic-setup/types";
import type { DayName } from "@/lib/timetable/clash-engine";
import { failFrom, plural, TX_OPTIONS } from "@/lib/timetable/action-utils";
import { recheckSessions } from "@/lib/timetable/recheck";
import { toHHmm, toMinutes } from "@/lib/timetable/time";
import {
  deletePeriodSetSchema,
  periodSetSchema,
  programDefaultShiftSchema,
  sectionShiftSchema,
  shiftScheduleSchema,
  shiftSchema,
  type PeriodSetInput,
  type ProgramDefaultShiftInput,
  type SectionShiftInput,
  type ShiftInput,
  type ShiftScheduleInput,
} from "@/lib/validations/timetable";
import type { Prisma } from "@prisma/client";

const PERIODS_PATH = "/dashboard/admin/academic-setup/periods";
const TIMETABLE_PATH = "/dashboard/admin/academic-setup/timetable";

type Tx = Prisma.TransactionClient;

// ============================================
// Types
// ============================================

export type PeriodSetDto = {
  id: number;
  name: string;
  days: DayName[];
  isActive: boolean;
  periods: { id: number; label: string; start: string; end: string; isBreak: boolean }[];
  usedBySchedules: number;
};

export type PeriodsData = {
  periodSets: PeriodSetDto[];
  shifts: { id: number; name: string; isActive: boolean }[];
  sessions: { id: number; name: string; isActive: boolean }[];
  /** keyed by `${shiftId}:${sessionId}` → periodSetId */
  schedules: Record<string, number>;
  programs: { id: number; code: string; defaultShiftId: number | null }[];
  sections: { id: number; name: string; program: string; shiftId: number | null }[];
};

// ============================================
// Helpers
// ============================================

/** Sections (any of the given) that already have timetable entries in any state. */
async function sectionsWithEntries(tx: Tx, sectionIds: readonly number[]): Promise<string[]> {
  if (sectionIds.length === 0) return [];
  const rows = await tx.classGroupSection.findMany({
    where: { sectionId: { in: [...sectionIds] }, classGroup: { timetableEntries: { some: {} } } },
    select: { section: { select: { name: true } } },
    distinct: ["sectionId"],
  });
  return rows.map((r) => r.section.name).sort();
}

function refuseIfScheduled(names: string[], what: string): void {
  if (names.length === 0) return;
  const shown = names.slice(0, 5).join(", ") + (names.length > 5 ? ` and ${names.length - 5} more` : "");
  throw new SetupError(
    "PRECONDITION",
    `${what} would change the periods of sections that already have a timetable (${shown}). Clear or move their entries first.`
  );
}

// ============================================
// getPeriodsData — permission: periods.manage
// ============================================

export async function getPeriodsData(): Promise<ActionResult<PeriodsData>> {
  const grant = await requirePermission("periods.manage");
  if (!grant.ok) return { success: false, error: grant.error, code: grant.code };
  try {
    const [sets, shifts, sessions, schedules, programs, sections] = await Promise.all([
      prisma.periodSet.findMany({
        select: {
          id: true,
          name: true,
          days: true,
          isActive: true,
          periods: { orderBy: { sortOrder: "asc" }, select: { id: true, label: true, startMinute: true, endMinute: true, isBreak: true } },
          _count: { select: { schedules: true } },
        },
        orderBy: { name: "asc" },
      }),
      prisma.shift.findMany({ select: { id: true, name: true, isActive: true }, orderBy: { name: "asc" } }),
      prisma.academicSession.findMany({ select: { id: true, name: true, isActive: true }, orderBy: { startDate: "desc" } }),
      prisma.shiftSchedule.findMany({ select: { shiftId: true, sessionId: true, periodSetId: true } }),
      prisma.program.findMany({ where: { isActive: true }, select: { id: true, code: true, defaultShiftId: true }, orderBy: { id: "asc" } }),
      prisma.section.findMany({
        where: { isActive: true },
        select: { id: true, name: true, shiftId: true, programLevel: { select: { program: { select: { code: true } } } } },
        orderBy: { name: "asc" },
      }),
    ]);
    return {
      success: true,
      data: {
        periodSets: sets.map((s) => ({
          id: s.id,
          name: s.name,
          days: s.days as DayName[],
          isActive: s.isActive,
          periods: s.periods.map((p) => ({
            id: p.id,
            label: p.label,
            start: toHHmm(p.startMinute),
            end: toHHmm(p.endMinute),
            isBreak: p.isBreak,
          })),
          usedBySchedules: s._count.schedules,
        })),
        shifts,
        sessions,
        schedules: Object.fromEntries(schedules.map((s) => [`${s.shiftId}:${s.sessionId}`, s.periodSetId])),
        programs,
        sections: sections.map((s) => ({ id: s.id, name: s.name, program: s.programLevel.program.code, shiftId: s.shiftId })),
      },
    };
  } catch (error) {
    return failFrom(error, "Failed to load periods and shifts");
  }
}

// ============================================
// savePeriodSet — permission: periods.manage (FR-050, FR-059, US6-AS3)
// ============================================

export async function savePeriodSet(
  input: PeriodSetInput
): Promise<ActionResult<{ id: number; affectedEntries: number; newClashCount: number }>> {
  const grant = await requirePermission("periods.manage");
  if (!grant.ok) return { success: false, error: grant.error, code: grant.code };
  const parsed = periodSetSchema.safeParse(input);
  if (!parsed.success) return { success: false, error: parsed.error.errors[0].message, code: "VALIDATION" };
  const { id, name, days, periods, isActive, confirmAffected } = parsed.data;

  try {
    const result = await prisma.$transaction(async (tx) => {
      const wanted = periods.map((p, i) => ({
        id: p.id,
        sortOrder: i + 1,
        label: p.label,
        startMinute: toMinutes(p.start),
        endMinute: toMinutes(p.end),
        isBreak: p.isBreak,
      }));

      if (!id) {
        const created = await tx.periodSet.create({
          data: {
            name,
            days,
            isActive,
            periods: {
              create: wanted.map((p) => ({
                sortOrder: p.sortOrder,
                label: p.label,
                startMinute: p.startMinute,
                endMinute: p.endMinute,
                isBreak: p.isBreak,
              })),
            },
          },
          select: { id: true },
        });
        await writeAudit(tx, {
          actorId: grant.userId,
          action: AUDIT_ACTIONS.PERIOD_SET_CHANGED,
          entityType: "PeriodSet",
          entityId: created.id,
          details: { name, created: true },
        });
        return { id: created.id, affectedEntries: 0, sessionIds: [] as number[] };
      }

      const existing = await tx.periodSet.findUnique({
        where: { id },
        select: { id: true, days: true, periods: { select: { id: true, label: true, startMinute: true, endMinute: true, isBreak: true } } },
      });
      if (!existing) throw new SetupError("NOT_FOUND", "Period set not found");
      const byId = new Map(existing.periods.map((p) => [p.id, p]));
      for (const p of wanted) {
        if (p.id !== undefined && !byId.has(p.id)) throw new SetupError("VALIDATION", `Period ${p.label} is not part of this set`);
      }

      const usage = await tx.timetableEntry.groupBy({
        by: ["periodId"],
        where: { periodId: { in: existing.periods.map((p) => p.id) } },
        _count: { _all: true },
      });
      const used = new Map(usage.map((u) => [u.periodId, u._count._all]));

      // Removed periods, or periods turned into a break, must not hold entries
      const keptIds = new Set(wanted.map((p) => p.id).filter((x): x is number => x !== undefined));
      for (const old of existing.periods) {
        const n = used.get(old.id) ?? 0;
        if (n === 0) continue;
        if (!keptIds.has(old.id)) {
          throw new SetupError("PRECONDITION", `${old.label} holds ${plural(n, "timetable entry", "timetable entries")}; move them before removing it`);
        }
        const next = wanted.find((p) => p.id === old.id);
        if (next?.isBreak && !old.isBreak) {
          throw new SetupError("PRECONDITION", `${old.label} holds ${plural(n, "timetable entry", "timetable entries")}; it cannot become a break`);
        }
      }
      // Removed days must not hold entries
      const removedDays = (existing.days as DayName[]).filter((d) => !days.includes(d));
      if (removedDays.length > 0) {
        const onDays = await tx.timetableEntry.count({
          where: { periodId: { in: existing.periods.map((p) => p.id) }, day: { in: removedDays } },
        });
        if (onDays > 0) {
          throw new SetupError("PRECONDITION", `${plural(onDays, "entry is", "entries are")} placed on the days you removed; move them first`);
        }
      }

      // Time changes on used periods need confirmation (US6-AS3)
      const retimed = wanted.filter((p) => {
        if (p.id === undefined) return false;
        const old = byId.get(p.id)!;
        return (used.get(p.id) ?? 0) > 0 && (old.startMinute !== p.startMinute || old.endMinute !== p.endMinute);
      });
      const affectedEntries = retimed.reduce((sum, p) => sum + (used.get(p.id!) ?? 0), 0);
      if (affectedEntries > 0 && !confirmAffected) {
        throw new SetupError(
          "PRECONDITION",
          `Changing the times of ${retimed.map((p) => p.label).join(", ")} moves ${plural(affectedEntries, "timetable entry", "timetable entries")}. Confirm to continue.`
        );
      }

      await tx.periodSet.update({ where: { id }, data: { name, days, isActive } });
      // Park sort orders first so the (set, sortOrder) unique never trips while reordering
      await tx.period.updateMany({ where: { periodSetId: id }, data: { sortOrder: { multiply: -1 } } });
      await tx.period.deleteMany({ where: { periodSetId: id, id: { notIn: [...keptIds] } } });
      for (const p of wanted) {
        const data = { sortOrder: p.sortOrder, label: p.label, startMinute: p.startMinute, endMinute: p.endMinute, isBreak: p.isBreak };
        if (p.id !== undefined) await tx.period.update({ where: { id: p.id }, data });
        else await tx.period.create({ data: { ...data, periodSetId: id } });
      }

      // Entries copy their period's times for clash queries (data-model P3)
      const sessionIds = new Set<number>();
      for (const p of retimed) {
        const rows = await tx.timetableEntry.findMany({ where: { periodId: p.id }, select: { sessionId: true }, distinct: ["sessionId"] });
        rows.forEach((r) => sessionIds.add(r.sessionId));
        await tx.timetableEntry.updateMany({
          where: { periodId: p.id },
          data: { startMinute: p.startMinute, endMinute: p.endMinute, updatedById: grant.userId },
        });
      }

      await writeAudit(tx, {
        actorId: grant.userId,
        action: AUDIT_ACTIONS.PERIOD_SET_CHANGED,
        entityType: "PeriodSet",
        entityId: id,
        details: { name, days, periods: wanted.length, retimed: retimed.map((p) => p.label), affectedEntries },
      });
      return { id, affectedEntries, sessionIds: [...sessionIds] };
    }, TX_OPTIONS);

    const newClashCount = result.sessionIds.length > 0 ? await recheckSessions(prisma, result.sessionIds) : 0;
    revalidatePath(PERIODS_PATH);
    if (result.affectedEntries > 0) revalidatePath(TIMETABLE_PATH);
    return { success: true, data: { id: result.id, affectedEntries: result.affectedEntries, newClashCount } };
  } catch (error) {
    return failFrom(error, "Failed to save the period set", "A period set with this name already exists");
  }
}

// ============================================
// deletePeriodSet — refused while used (deactivate instead)
// ============================================

export async function deletePeriodSet(input: { id: number }): Promise<ActionResult<{ id: number }>> {
  const grant = await requirePermission("periods.manage");
  if (!grant.ok) return { success: false, error: grant.error, code: grant.code };
  const parsed = deletePeriodSetSchema.safeParse(input);
  if (!parsed.success) return { success: false, error: parsed.error.errors[0].message, code: "VALIDATION" };
  const { id } = parsed.data;
  try {
    await prisma.$transaction(async (tx) => {
      const set = await tx.periodSet.findUnique({
        where: { id },
        select: { name: true, _count: { select: { schedules: true } } },
      });
      if (!set) throw new SetupError("NOT_FOUND", "Period set not found");
      const entries = await tx.timetableEntry.count({ where: { period: { periodSetId: id } } });
      if (set._count.schedules > 0 || entries > 0) {
        throw new SetupError("PRECONDITION", `${set.name} is in use by shifts or timetable entries; deactivate it instead`);
      }
      await tx.periodSet.delete({ where: { id } });
      await writeAudit(tx, {
        actorId: grant.userId,
        action: AUDIT_ACTIONS.PERIOD_SET_CHANGED,
        entityType: "PeriodSet",
        entityId: id,
        details: { name: set.name, deleted: true },
      });
    }, TX_OPTIONS);
    revalidatePath(PERIODS_PATH);
    return { success: true, data: { id } };
  } catch (error) {
    return failFrom(error, "Failed to delete the period set");
  }
}

// ============================================
// Shifts — permission: shifts.manage (FR-051)
// ============================================

export async function saveShift(input: ShiftInput): Promise<ActionResult<{ id: number }>> {
  const grant = await requirePermission("shifts.manage");
  if (!grant.ok) return { success: false, error: grant.error, code: grant.code };
  const parsed = shiftSchema.safeParse(input);
  if (!parsed.success) return { success: false, error: parsed.error.errors[0].message, code: "VALIDATION" };
  const { id, name, isActive } = parsed.data;
  try {
    const saved = await prisma.$transaction(async (tx) => {
      const row = id
        ? await tx.shift.update({ where: { id }, data: { name, isActive }, select: { id: true } })
        : await tx.shift.create({ data: { name, isActive }, select: { id: true } });
      await writeAudit(tx, {
        actorId: grant.userId,
        action: AUDIT_ACTIONS.SHIFT_CHANGED,
        entityType: "Shift",
        entityId: row.id,
        details: { name, isActive, created: !id },
      });
      return row;
    }, TX_OPTIONS);
    revalidatePath(PERIODS_PATH);
    return { success: true, data: { id: saved.id } };
  } catch (error) {
    return failFrom(error, "Failed to save the shift", "A shift with this name already exists");
  }
}

/** Links a shift to a period set for one session; periodSetId null removes the link. */
export async function setShiftSchedule(input: ShiftScheduleInput): Promise<ActionResult<{ shiftId: number; sessionId: number }>> {
  const grant = await requirePermission("shifts.manage");
  if (!grant.ok) return { success: false, error: grant.error, code: grant.code };
  const parsed = shiftScheduleSchema.safeParse(input);
  if (!parsed.success) return { success: false, error: parsed.error.errors[0].message, code: "VALIDATION" };
  const { shiftId, sessionId, periodSetId } = parsed.data;
  try {
    await prisma.$transaction(async (tx) => {
      const current = await tx.shiftSchedule.findUnique({ where: { shiftId_sessionId: { shiftId, sessionId } }, select: { periodSetId: true } });
      if ((current?.periodSetId ?? null) === periodSetId) return;
      if (periodSetId !== null) {
        const set = await tx.periodSet.findUnique({ where: { id: periodSetId }, select: { isActive: true } });
        if (!set) throw new SetupError("NOT_FOUND", "Period set not found");
        if (!set.isActive) throw new SetupError("PRECONDITION", "That period set is inactive");
      }
      // Sections on this shift (their own, or by program default) that are already scheduled in this session
      const affected = await tx.section.findMany({
        where: {
          OR: [{ shiftId }, { shiftId: null, programLevel: { program: { defaultShiftId: shiftId } } }],
          classGroupSections: { some: { sessionId, classGroup: { timetableEntries: { some: {} } } } },
        },
        select: { name: true },
      });
      refuseIfScheduled(affected.map((s) => s.name).sort(), "Changing this shift's period set");
      if (periodSetId === null) {
        await tx.shiftSchedule.deleteMany({ where: { shiftId, sessionId } });
      } else {
        await tx.shiftSchedule.upsert({
          where: { shiftId_sessionId: { shiftId, sessionId } },
          create: { shiftId, sessionId, periodSetId },
          update: { periodSetId },
        });
      }
      await writeAudit(tx, {
        actorId: grant.userId,
        action: AUDIT_ACTIONS.SHIFT_CHANGED,
        entityType: "Shift",
        entityId: shiftId,
        sessionId,
        details: { schedule: periodSetId },
      });
    }, TX_OPTIONS);
    revalidatePath(PERIODS_PATH);
    return { success: true, data: { shiftId, sessionId } };
  } catch (error) {
    return failFrom(error, "Failed to link the shift");
  }
}

export async function setProgramDefaultShift(input: ProgramDefaultShiftInput): Promise<ActionResult<{ programId: number }>> {
  const grant = await requirePermission("shifts.manage");
  if (!grant.ok) return { success: false, error: grant.error, code: grant.code };
  const parsed = programDefaultShiftSchema.safeParse(input);
  if (!parsed.success) return { success: false, error: parsed.error.errors[0].message, code: "VALIDATION" };
  const { programId, shiftId } = parsed.data;
  try {
    await prisma.$transaction(async (tx) => {
      const program = await tx.program.findUnique({ where: { id: programId }, select: { defaultShiftId: true } });
      if (!program) throw new SetupError("NOT_FOUND", "Program not found");
      if (program.defaultShiftId === shiftId) return;
      const inherit = await tx.section.findMany({
        where: { shiftId: null, programLevel: { programId } },
        select: { id: true },
      });
      refuseIfScheduled(await sectionsWithEntries(tx, inherit.map((s) => s.id)), "Changing the program's default shift");
      await tx.program.update({ where: { id: programId }, data: { defaultShiftId: shiftId } });
      await writeAudit(tx, {
        actorId: grant.userId,
        action: AUDIT_ACTIONS.SHIFT_CHANGED,
        entityType: "Program",
        entityId: programId,
        details: { defaultShiftId: shiftId },
      });
    }, TX_OPTIONS);
    revalidatePath(PERIODS_PATH);
    return { success: true, data: { programId } };
  } catch (error) {
    return failFrom(error, "Failed to set the default shift");
  }
}

export async function setSectionShift(input: SectionShiftInput): Promise<ActionResult<{ sectionId: number }>> {
  const grant = await requirePermission("shifts.manage");
  if (!grant.ok) return { success: false, error: grant.error, code: grant.code };
  const parsed = sectionShiftSchema.safeParse(input);
  if (!parsed.success) return { success: false, error: parsed.error.errors[0].message, code: "VALIDATION" };
  const { sectionId, shiftId } = parsed.data;
  try {
    await prisma.$transaction(async (tx) => {
      const section = await tx.section.findUnique({ where: { id: sectionId }, select: { shiftId: true } });
      if (!section) throw new SetupError("NOT_FOUND", "Section not found");
      if (section.shiftId === shiftId) return;
      refuseIfScheduled(await sectionsWithEntries(tx, [sectionId]), "Changing this section's shift");
      await tx.section.update({ where: { id: sectionId }, data: { shiftId } });
      await writeAudit(tx, {
        actorId: grant.userId,
        action: AUDIT_ACTIONS.SHIFT_CHANGED,
        entityType: "Section",
        entityId: sectionId,
        details: { shiftId },
      });
    }, TX_OPTIONS);
    revalidatePath(PERIODS_PATH);
    return { success: true, data: { sectionId } };
  } catch (error) {
    return failFrom(error, "Failed to set the section's shift");
  }
}
