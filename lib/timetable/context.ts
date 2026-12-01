// ============================================
// 004-academic-setup T068: timetable context for the clash engine (server only; research D4, Art. VIII)
// Loads entries with their resolved teacher (the group's ACTIVE AssignedCourse), sections and rooms in a
// fixed number of queries (no N+1). Student ids are loaded only for elective groups that sit in a "focus"
// section, because only those can share students with the groups being checked.
// ============================================

import type { Prisma } from "@prisma/client";
import { selectGroupMembers } from "@/lib/academic-setup/class-groups";
import type { DayName, GroupInfo, RoomInfo, SlotEntry } from "./clash-engine";
import { toSlot, type GroupMeta } from "./slots";

export { slotKey, toSlot, type GroupMeta } from "./slots";

type Db = Prisma.TransactionClient;

export type EntryRow = {
  id: number;
  classGroupId: number;
  day: DayName;
  periodId: number;
  startMinute: number;
  endMinute: number;
  roomId: number | null;
  status: "DRAFT" | "PUBLISHED";
  updatedAt: Date;
};

export const ENTRY_SELECT = {
  id: true,
  classGroupId: true,
  day: true,
  periodId: true,
  startMinute: true,
  endMinute: true,
  roomId: true,
  status: true,
  updatedAt: true,
} as const;

function displayName(user: { name: string | null; email: string }): string {
  return user.name ?? user.email;
}

/**
 * Metadata for the given groups. Members (studentIds + size) are loaded for every group in `withMembers`
 * and for elective groups that include one of `focusSectionIds`.
 */
export async function loadGroupMeta(
  db: Db,
  groupIds: readonly number[],
  opts: { focusSectionIds?: readonly number[]; withMembers?: readonly number[] } = {}
): Promise<Map<number, GroupMeta>> {
  const result = new Map<number, GroupMeta>();
  if (groupIds.length === 0) return result;
  const groups = await db.classGroup.findMany({
    where: { id: { in: [...groupIds] } },
    select: {
      id: true,
      sessionId: true,
      isCombined: true,
      course: {
        select: { id: true, name: true, code: true, isCompulsory: true, weeklyPeriods: true, needsConsecutivePeriods: true },
      },
      sections: { select: { sectionId: true, section: { select: { name: true } } }, orderBy: { sectionId: "asc" } },
      assignedCourses: {
        where: { status: "ACTIVE" },
        select: { facultyId: true, faculty: { select: { user: { select: { name: true, email: true, isActive: true } } } } },
        take: 1,
      },
    },
  });

  const focus = new Set(opts.focusSectionIds ?? []);
  const forced = new Set(opts.withMembers ?? []);
  const needMembers = groups.filter(
    (g) => forced.has(g.id) || (!g.course.isCompulsory && g.sections.some((s) => focus.has(s.sectionId)))
  );
  const memberSections = [...new Set(needMembers.flatMap((g) => g.sections.map((s) => s.sectionId)))];
  const memberCourses = [...new Set(needMembers.map((g) => g.course.id))];
  const sessionIds = [...new Set(needMembers.map((g) => g.sessionId))];
  const enrollments =
    memberSections.length > 0
      ? await db.studentEnrollment.findMany({
          where: { sessionId: { in: sessionIds }, sectionId: { in: memberSections } },
          select: {
            id: true,
            sessionId: true,
            sectionId: true,
            status: true,
            registeredCourses: { where: { courseId: { in: memberCourses } }, select: { courseId: true, status: true } },
          },
        })
      : [];
  const needIds = new Set(needMembers.map((g) => g.id));

  for (const g of groups) {
    const sectionIds = g.sections.map((s) => s.sectionId);
    const teacherRow = g.assignedCourses[0];
    let studentIds: string[] = [];
    let size: number | null = null;
    if (needIds.has(g.id)) {
      const members = selectGroupMembers(
        g.course,
        sectionIds,
        enrollments.filter((e) => e.sessionId === g.sessionId)
      );
      size = members.length;
      if (!g.course.isCompulsory) studentIds = members;
    }
    result.set(g.id, {
      id: g.id,
      courseId: g.course.id,
      course: g.course.name,
      courseCode: g.course.code,
      isCompulsory: g.course.isCompulsory,
      isCombined: g.isCombined,
      weeklyPeriods: g.course.weeklyPeriods,
      needsConsecutivePeriods: g.course.needsConsecutivePeriods,
      sectionIds,
      sections: g.sections.map((s) => s.section.name),
      teacherId: teacherRow?.facultyId ?? null,
      teacher: teacherRow ? displayName(teacherRow.faculty.user) : null,
      teacherActive: teacherRow ? teacherRow.faculty.user.isActive : true,
      studentIds,
      size,
    });
  }
  return result;
}

export type TimetableState = "DRAFT" | "PUBLISHED" | "MIXED";

/**
 * Every entry in the session as engine input.
 *   DRAFT: all DRAFT rows. PUBLISHED: all PUBLISHED rows.
 *   MIXED (publish check): PUBLISHED rows of other groups + DRAFT rows of `forGroupIds`.
 * `focusSectionIds` decides which elective groups get student ids.
 */
export async function buildContext(
  db: Db,
  sessionId: number,
  opts: { state: TimetableState; forGroupIds?: readonly number[]; focusSectionIds?: readonly number[] }
): Promise<{ entries: SlotEntry[]; rows: EntryRow[]; groups: Map<number, GroupMeta> }> {
  const forGroups = [...(opts.forGroupIds ?? [])];
  const where: Prisma.TimetableEntryWhereInput =
    opts.state === "MIXED"
      ? {
          sessionId,
          OR: [
            { status: "PUBLISHED", classGroupId: { notIn: forGroups } },
            { status: "DRAFT", classGroupId: { in: forGroups } },
          ],
        }
      : { sessionId, status: opts.state };
  const rows = (await db.timetableEntry.findMany({ where, select: ENTRY_SELECT })) as EntryRow[];
  const groupIds = [...new Set([...rows.map((r) => r.classGroupId), ...forGroups])];
  const groups = await loadGroupMeta(db, groupIds, { focusSectionIds: opts.focusSectionIds, withMembers: forGroups });
  const entries: SlotEntry[] = [];
  for (const row of rows) {
    const meta = groups.get(row.classGroupId);
    if (meta) entries.push(toSlot(row, meta));
  }
  return { entries, rows, groups };
}

/** Engine options for the given groups: targets, sizes, every room, the daily limit. */
export async function engineOptions(
  db: Db,
  groups: Map<number, GroupMeta>,
  forGroupIds: readonly number[],
  maxTeacherPeriodsPerDay: number
): Promise<{ groups: Record<number, GroupInfo>; rooms: Record<number, RoomInfo>; maxTeacherPeriodsPerDay: number }> {
  const rooms = await db.room.findMany({ select: { id: true, name: true, building: true, capacity: true, isActive: true } });
  const groupInfo: Record<number, GroupInfo> = {};
  for (const id of forGroupIds) {
    const g = groups.get(id);
    if (!g) continue;
    groupInfo[id] = {
      course: g.course,
      weeklyPeriods: g.weeklyPeriods,
      needsConsecutivePeriods: g.needsConsecutivePeriods,
      size: g.size ?? 0,
    };
  }
  const roomInfo: Record<number, RoomInfo> = {};
  for (const r of rooms) roomInfo[r.id] = { label: roomLabel(r), capacity: r.capacity, isActive: r.isActive };
  return { groups: groupInfo, rooms: roomInfo, maxTeacherPeriodsPerDay };
}

export function roomLabel(room: { name: string; building: string }): string {
  return `${room.name} (${room.building})`;
}

export type ResolvedPeriodSet = {
  id: number;
  name: string;
  days: DayName[];
  isActive: boolean;
  periods: { id: number; label: string; sortOrder: number; startMinute: number; endMinute: number; isBreak: boolean }[];
};

/**
 * A section's period set (research D3): its own shift's schedule for the session, else its program's default
 * shift's schedule; null when neither exists ("No shift").
 */
export async function sectionPeriodSet(db: Db, sectionId: number, sessionId: number): Promise<ResolvedPeriodSet | null> {
  const map = await sectionPeriodSets(db, [sectionId], sessionId);
  return map.get(sectionId) ?? null;
}

/** Batch form of sectionPeriodSet. Sections without a set are absent from the map. */
export async function sectionPeriodSets(
  db: Db,
  sectionIds: readonly number[],
  sessionId: number
): Promise<Map<number, ResolvedPeriodSet>> {
  const result = new Map<number, ResolvedPeriodSet>();
  if (sectionIds.length === 0) return result;
  const sections = await db.section.findMany({
    where: { id: { in: [...sectionIds] } },
    select: { id: true, shiftId: true, programLevel: { select: { program: { select: { defaultShiftId: true } } } } },
  });
  const shiftOf = new Map<number, number>();
  for (const s of sections) {
    const shiftId = s.shiftId ?? s.programLevel.program.defaultShiftId;
    if (shiftId !== null) shiftOf.set(s.id, shiftId);
  }
  const shiftIds = [...new Set(shiftOf.values())];
  if (shiftIds.length === 0) return result;
  const schedules = await db.shiftSchedule.findMany({
    where: { sessionId, shiftId: { in: shiftIds } },
    select: {
      shiftId: true,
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
  const byShift = new Map(schedules.map((s) => [s.shiftId, s.periodSet as ResolvedPeriodSet]));
  for (const [sectionId, shiftId] of shiftOf) {
    const set = byShift.get(shiftId);
    if (set) result.set(sectionId, set);
  }
  return result;
}

/** The section's class groups in the session (every course-section it takes that has a group). */
export async function sectionGroupIds(db: Db, sectionId: number, sessionId: number): Promise<number[]> {
  const rows = await db.classGroupSection.findMany({
    where: { sectionId, sessionId },
    select: { classGroupId: true },
  });
  return [...new Set(rows.map((r) => r.classGroupId))].sort((a, b) => a - b);
}

/**
 * Optimistic version of a section's DRAFT state: count, newest update and id sum of its groups' DRAFT rows.
 * Any create, update or delete changes it.
 */
export async function draftVersion(db: Db, groupIds: readonly number[]): Promise<string> {
  if (groupIds.length === 0) return "0";
  const agg = await db.timetableEntry.aggregate({
    where: { classGroupId: { in: [...groupIds] }, status: "DRAFT" },
    _count: { _all: true },
    _max: { updatedAt: true },
    _sum: { id: true },
  });
  return `${agg._count._all}:${agg._max.updatedAt?.getTime() ?? 0}:${agg._sum.id ?? 0}`;
}

/**
 * Serialises timetable writes for one session (save, publish, discard, re-check triggers), so two users
 * saving different sections can never both pass the clash check with conflicting rows.
 */
export async function lockSession(db: Db, sessionId: number): Promise<void> {
  await db.$queryRaw`SELECT id FROM academic_sessions WHERE id = ${sessionId} FOR UPDATE`;
}
