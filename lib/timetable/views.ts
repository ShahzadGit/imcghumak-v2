// ============================================
// 004-academic-setup P3b: section, teacher-load and room views as period grids (server; FR-058, FR-060, D9)
// The teacher is always resolved from the group's ACTIVE assignment, so a reassignment shows at once
// without touching entries (FR-054). Per-day rows are merged into placements (one item per group, time and
// room); an item shows its days only when it does not run every day of its period set.
// ============================================

import type { Prisma, TimetableEntryStatus } from "@prisma/client";
import { DAY_NAMES, type DayName } from "./clash-engine";
import { loadGroupMeta, roomLabel, sectionPeriodSet, sectionPeriodSets, type ResolvedPeriodSet } from "./context";
import { sectionPeriodGrid, teacherLoadGrid, roomPeriodGrid, type GridPlacement, type PeriodGrid } from "./period-grid";
import { sortDays } from "./placements";

type Db = Prisma.TransactionClient;

export type DaySlot = {
  day: DayName;
  startMinute: number;
  endMinute: number;
  course: string;
  sections: string[];
  room: string | null;
};

type Loaded = { items: GridPlacement[]; slots: DaySlot[]; sets: ResolvedPeriodSet[] };

async function loadPlacements(db: Db, sessionId: number, where: Prisma.TimetableEntryWhereInput): Promise<Loaded> {
  const rows = await db.timetableEntry.findMany({
    where: { ...where, sessionId },
    select: {
      classGroupId: true,
      day: true,
      startMinute: true,
      endMinute: true,
      roomId: true,
      room: { select: { name: true, building: true } },
    },
  });
  const groups = await loadGroupMeta(db, [...new Set(rows.map((r) => r.classGroupId))]);
  const firstSections = [...new Set([...groups.values()].map((g) => g.sectionIds[0]).filter((s): s is number => s !== undefined))];
  const setOf = await sectionPeriodSets(db, firstSections, sessionId);

  const merged = new Map<string, GridPlacement>();
  const slots: DaySlot[] = [];
  const usedSets = new Map<number, ResolvedPeriodSet>();
  for (const r of rows) {
    const g = groups.get(r.classGroupId);
    if (!g) continue;
    const set = g.sectionIds[0] !== undefined ? setOf.get(g.sectionIds[0]) : undefined;
    if (set) usedSets.set(set.id, set);
    const room = r.room ? roomLabel(r.room) : null;
    const day = r.day as DayName;
    slots.push({ day, startMinute: r.startMinute, endMinute: r.endMinute, course: g.course, sections: g.sections, room });
    const key = `${r.classGroupId}|${r.startMinute}|${r.endMinute}|${r.roomId ?? 0}`;
    const existing = merged.get(key);
    if (existing) {
      existing.days = sortDays([...existing.days, day]);
    } else {
      merged.set(key, {
        groupId: r.classGroupId,
        startMinute: r.startMinute,
        endMinute: r.endMinute,
        course: g.course,
        teacher: g.teacher,
        room,
        sections: g.sections,
        days: [day],
        setDays: set ? [...set.days] : [...DAY_NAMES],
      });
    }
  }
  slots.sort((a, b) => DAY_NAMES.indexOf(a.day) - DAY_NAMES.indexOf(b.day) || a.startMinute - b.startMinute);
  return { items: [...merged.values()], slots, sets: [...usedSets.values()] };
}

/** The one period set every item belongs to, else undefined (columns then fall back to clock ranges). */
function onlySetPeriods(sets: readonly ResolvedPeriodSet[]): ResolvedPeriodSet["periods"] | undefined {
  return sets.length === 1 ? sets[0].periods : undefined;
}

export async function sectionPeriodView(
  db: Db,
  sessionId: number,
  sectionId: number,
  state: TimetableEntryStatus
): Promise<PeriodGrid | null> {
  const section = await db.section.findUnique({ where: { id: sectionId }, select: { name: true } });
  if (!section) return null;
  const set = await sectionPeriodSet(db, sectionId, sessionId);
  const { items } = await loadPlacements(db, sessionId, { status: state, classGroup: { sections: { some: { sectionId } } } });
  return sectionPeriodGrid(`Section ${section.name}`, section.name, items, set?.periods);
}

/** Groups the teacher holds an ACTIVE assignment for in the session (a combined group once). */
export async function teacherGroupIds(db: Db, sessionId: number, facultyId: string): Promise<number[]> {
  const rows = await db.assignedCourse.findMany({
    where: { sessionId, facultyId, status: "ACTIVE", classGroupId: { not: null } },
    select: { classGroupId: true },
  });
  return [...new Set(rows.map((r) => r.classGroupId!))];
}

export async function teacherPeriodView(
  db: Db,
  sessionId: number,
  facultyId: string,
  state: TimetableEntryStatus
): Promise<PeriodGrid | null> {
  const faculty = await db.faculty.findUnique({ where: { id: facultyId }, select: { user: { select: { name: true, email: true } } } });
  if (!faculty) return null;
  const groupIds = await teacherGroupIds(db, sessionId, facultyId);
  const { items, sets } = await loadPlacements(db, sessionId, { status: state, classGroupId: { in: groupIds } });
  return teacherLoadGrid(`Teacher ${faculty.user.name ?? faculty.user.email}`, items, onlySetPeriods(sets));
}

export async function roomPeriodView(db: Db, sessionId: number, roomId: number, state: TimetableEntryStatus): Promise<PeriodGrid | null> {
  const room = await db.room.findUnique({ where: { id: roomId }, select: { name: true, building: true } });
  if (!room) return null;
  const { items, sets } = await loadPlacements(db, sessionId, { status: state, roomId });
  return roomPeriodGrid(`Room ${roomLabel(room)}`, items, onlySetPeriods(sets));
}

/** My timetable: a teacher's load over their groups, or a student's whole section. Also the per-day slots. */
export async function myPeriodView(
  db: Db,
  title: string,
  sessionId: number,
  groupIds: readonly number[],
  view: { kind: "teacher" } | { kind: "section"; sectionId: number; sectionName: string }
): Promise<{ grid: PeriodGrid; slots: DaySlot[] }> {
  const { items, slots, sets } = await loadPlacements(db, sessionId, { status: "PUBLISHED", classGroupId: { in: [...groupIds] } });
  if (view.kind === "teacher") return { grid: teacherLoadGrid(title, items, onlySetPeriods(sets)), slots };
  const set = await sectionPeriodSet(db, view.sectionId, sessionId);
  return { grid: sectionPeriodGrid(title, view.sectionName, items, set?.periods), slots };
}
