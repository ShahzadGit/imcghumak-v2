// ============================================
// 004-academic-setup P3: section, teacher, room and group week grids (server; FR-058, FR-060)
// The teacher is always resolved from the group's ACTIVE assignment, so a reassignment shows at once
// without touching entries (FR-054).
// ============================================

import type { Prisma, TimetableEntryStatus } from "@prisma/client";
import type { DayName } from "./clash-engine";
import { loadGroupMeta, roomLabel, sectionPeriodSet } from "./context";
import { buildWeekGrid, type GridEntry, type WeekGrid } from "./week-grid";

type Db = Prisma.TransactionClient;

async function gridFor(
  db: Db,
  title: string,
  where: Prisma.TimetableEntryWhereInput,
  opts: { periods?: { label: string; startMinute: number; endMinute: number; isBreak: boolean }[]; days?: DayName[] } = {}
): Promise<WeekGrid> {
  const rows = await db.timetableEntry.findMany({
    where,
    select: {
      classGroupId: true,
      day: true,
      startMinute: true,
      endMinute: true,
      room: { select: { name: true, building: true } },
    },
  });
  const groups = await loadGroupMeta(db, [...new Set(rows.map((r) => r.classGroupId))]);
  const entries: GridEntry[] = [];
  for (const r of rows) {
    const g = groups.get(r.classGroupId);
    if (!g) continue;
    entries.push({
      groupId: r.classGroupId,
      day: r.day as DayName,
      startMinute: r.startMinute,
      endMinute: r.endMinute,
      course: g.course,
      sections: g.sections,
      teacher: g.teacher,
      room: r.room ? roomLabel(r.room) : null,
    });
  }
  return buildWeekGrid(title, entries, opts);
}

export async function sectionWeekGrid(db: Db, sessionId: number, sectionId: number, state: TimetableEntryStatus): Promise<WeekGrid | null> {
  const section = await db.section.findUnique({ where: { id: sectionId }, select: { name: true } });
  if (!section) return null;
  const set = await sectionPeriodSet(db, sectionId, sessionId);
  return gridFor(
    db,
    `Section ${section.name}`,
    { sessionId, status: state, classGroup: { sections: { some: { sectionId } } } },
    set ? { periods: set.periods, days: set.days } : {}
  );
}

/** Groups the teacher holds an ACTIVE assignment for in the session (a combined group once). */
export async function teacherGroupIds(db: Db, sessionId: number, facultyId: string): Promise<number[]> {
  const rows = await db.assignedCourse.findMany({
    where: { sessionId, facultyId, status: "ACTIVE", classGroupId: { not: null } },
    select: { classGroupId: true },
  });
  return [...new Set(rows.map((r) => r.classGroupId!))];
}

export async function teacherWeekGrid(db: Db, sessionId: number, facultyId: string, state: TimetableEntryStatus): Promise<WeekGrid | null> {
  const faculty = await db.faculty.findUnique({ where: { id: facultyId }, select: { user: { select: { name: true, email: true } } } });
  if (!faculty) return null;
  const groupIds = await teacherGroupIds(db, sessionId, facultyId);
  return gridFor(db, `Teacher ${faculty.user.name ?? faculty.user.email}`, { sessionId, status: state, classGroupId: { in: groupIds } });
}

export async function roomWeekGrid(db: Db, sessionId: number, roomId: number, state: TimetableEntryStatus): Promise<WeekGrid | null> {
  const room = await db.room.findUnique({ where: { id: roomId }, select: { name: true, building: true } });
  if (!room) return null;
  return gridFor(db, `Room ${roomLabel(room)}`, { sessionId, status: state, roomId });
}

/** Any set of groups (My timetable). */
export async function groupsWeekGrid(
  db: Db,
  title: string,
  sessionId: number,
  groupIds: readonly number[],
  state: TimetableEntryStatus,
  periodsOf?: { sectionId: number }
): Promise<WeekGrid> {
  const set = periodsOf ? await sectionPeriodSet(db, periodsOf.sectionId, sessionId) : null;
  return gridFor(
    db,
    title,
    { sessionId, status: state, classGroupId: { in: [...groupIds] } },
    set ? { periods: set.periods, days: set.days } : {}
  );
}
