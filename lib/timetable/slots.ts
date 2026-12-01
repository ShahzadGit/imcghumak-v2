// ============================================
// 004-academic-setup P3: entries as clash-engine input (pure, client-safe)
// Used by the server context (lib/timetable/context.ts) and by the editor in the browser, so both build
// exactly the same SlotEntry from the same group data.
// ============================================

import type { DayName, SlotEntry } from "./clash-engine";

export type GroupMeta = {
  id: number;
  courseId: number;
  course: string;
  courseCode: string;
  isCompulsory: boolean;
  isCombined: boolean;
  weeklyPeriods: number | null;
  needsConsecutivePeriods: boolean;
  sectionIds: number[];
  sections: string[];
  teacherId: string | null;
  teacher: string | null;
  teacherActive: boolean;
  /** Enrollment ids; [] unless the group is an elective in a focus section (or loaded `withMembers`) */
  studentIds: string[];
  /** Member count; null when members were not loaded */
  size: number | null;
};

export function slotKey(groupId: number, day: DayName, start: number): string {
  return `${groupId}|${day}|${start}`;
}

/** An entry (stored or proposed) as the engine sees it. */
export function toSlot(
  row: { classGroupId: number; day: DayName; startMinute: number; endMinute: number; roomId: number | null },
  meta: GroupMeta
): SlotEntry {
  return {
    key: slotKey(row.classGroupId, row.day, row.startMinute),
    groupId: row.classGroupId,
    isCombined: meta.isCombined,
    isCompulsory: meta.isCompulsory,
    day: row.day,
    start: row.startMinute,
    end: row.endMinute,
    teacherId: meta.teacherId,
    teacherActive: meta.teacherActive,
    roomId: row.roomId,
    sectionIds: meta.sectionIds,
    studentIds: meta.studentIds,
    course: meta.course,
    teacher: meta.teacher,
    sections: meta.sections,
  };
}
