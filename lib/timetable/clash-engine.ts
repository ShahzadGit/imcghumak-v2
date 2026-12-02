// ============================================
// 004-academic-setup T067: clash engine (US7; FR-055, FR-056, SC-005, SC-006; research D4)
// Pure: no Prisma, no React. Runs in the browser on every change and again on the server inside the
// save/publish transaction, so both sides always agree.
//
// checkClashes(candidates, context, opts)
//   candidates: the entries being edited (one section's groups); context: every other entry in the session.
//   Context rows of the candidates' own groups are ignored (the candidates replace them).
//   Only pairs that involve at least one candidate are reported.
//
// Hard clashes (pairs from different groups whose clock times overlap, end-exclusive):
//   TEACHER same teacher · ROOM same room · SECTION shared section and either course compulsory ·
//   STUDENT the groups share students (electives), reported with a count.
//   Entries of one group never clash with each other: that is the combined-class exemption.
// Warnings (never block): WEEKLY_TARGET, TEACHER_DAILY_LIMIT, CONSECUTIVE, ROOM_CAPACITY, ROOM_INACTIVE,
//   NO_TEACHER, TEACHER_INACTIVE.
// Cost: a day-bucketed sweep, O(E log E) plus the overlapping pairs.
// ============================================

import { formatRange } from "./time";

export type DayName = "MONDAY" | "TUESDAY" | "WEDNESDAY" | "THURSDAY" | "FRIDAY" | "SATURDAY";

export const DAY_NAMES: readonly DayName[] = ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY"];
export const DAY_SHORT: Record<DayName, string> = {
  MONDAY: "Mon",
  TUESDAY: "Tue",
  WEDNESDAY: "Wed",
  THURSDAY: "Thu",
  FRIDAY: "Fri",
  SATURDAY: "Sat",
};
export const DAY_LONG: Record<DayName, string> = {
  MONDAY: "Monday",
  TUESDAY: "Tuesday",
  WEDNESDAY: "Wednesday",
  THURSDAY: "Thursday",
  FRIDAY: "Friday",
  SATURDAY: "Saturday",
};

/** One scheduled slot of a class group (contract P3 SlotEntry, plus display labels and teacherActive). */
export type SlotEntry = {
  key: string;
  groupId: number;
  isCombined: boolean;
  isCompulsory: boolean;
  day: DayName;
  start: number;
  end: number;
  teacherId: string | null;
  /** false when the ACTIVE assignment belongs to a deactivated user (FR-045) */
  teacherActive: boolean;
  roomId: number | null;
  sectionIds: number[];
  /** Enrollment ids; filled only for elective groups that may share students with the edited section */
  studentIds: string[];
  course: string;
  teacher: string | null;
  /** Section names, same order as sectionIds */
  sections: string[];
};

export type ClashKind = "TEACHER" | "ROOM" | "SECTION" | "STUDENT";
export type Clash = {
  kind: ClashKind;
  day: DayName;
  start: number;
  end: number;
  entryKeys: [string, string];
  /** Seen from entryKeys[0]: names the class of entryKeys[1] */
  message: string;
  /** Seen from entryKeys[1]: names the class of entryKeys[0] (both may be on the grid being edited) */
  otherMessage?: string;
  studentCount?: number;
};

export type WarningKind =
  | "WEEKLY_TARGET"
  | "TEACHER_DAILY_LIMIT"
  | "CONSECUTIVE"
  | "ROOM_CAPACITY"
  | "ROOM_INACTIVE"
  | "NO_TEACHER"
  | "TEACHER_INACTIVE";
export type Warning = { kind: WarningKind; message: string; entryKeys: string[] };

export type ClashReport = { clashes: Clash[]; warnings: Warning[] };

export type GroupInfo = { course: string; weeklyPeriods: number | null; needsConsecutivePeriods: boolean; size: number };
export type RoomInfo = { label: string; capacity: number | null; isActive: boolean };

export type CheckOptions = {
  /** Targets and sizes of the candidates' groups (by group id) */
  groups: Record<number, GroupInfo>;
  rooms: Record<number, RoomInfo>;
  maxTeacherPeriodsPerDay: number;
};

/** Periods closer than this (minutes) count as back to back for the CONSECUTIVE warning. */
export const CONSECUTIVE_GAP_MINUTES = 5;

type Item = { e: SlotEntry; cand: boolean };

function when(e: SlotEntry): string {
  return `${DAY_SHORT[e.day]} ${formatRange(e.start, e.end)}`;
}

function sectionsLabel(e: SlotEntry): string {
  return e.sections.length > 0 ? ` (${e.sections.join(", ")})` : "";
}

function shareCount(a: readonly string[], b: readonly string[]): number {
  if (a.length === 0 || b.length === 0) return 0;
  const [small, large] = a.length <= b.length ? [a, b] : [b, a];
  const set = new Set(large);
  let n = 0;
  for (const id of small) if (set.has(id)) n += 1;
  return n;
}

function pairClashes(mine: SlotEntry, other: SlotEntry, rooms: Record<number, RoomInfo>, out: Clash[]): void {
  const base = { day: other.day, start: other.start, end: other.end, entryKeys: [mine.key, other.key] as [string, string] };

  if (mine.teacherId !== null && mine.teacherId === other.teacherId) {
    out.push({
      ...base,
      kind: "TEACHER",
      message: `${mine.teacher ?? "This teacher"} already teaches ${other.course}${sectionsLabel(other)} ${when(other)}`,
      otherMessage: `${mine.teacher ?? "This teacher"} already teaches ${mine.course}${sectionsLabel(mine)} ${when(mine)}`,
    });
  }
  if (mine.roomId !== null && mine.roomId === other.roomId) {
    const room = rooms[mine.roomId]?.label ?? "This room";
    out.push({
      ...base,
      kind: "ROOM",
      message: `${room} is already used by ${other.course}${sectionsLabel(other)} ${when(other)}`,
      otherMessage: `${room} is already used by ${mine.course}${sectionsLabel(mine)} ${when(mine)}`,
    });
  }

  // Students sit in exactly one section, so groups with no section in common cannot share anyone
  const idx = other.sectionIds.findIndex((s) => mine.sectionIds.includes(s));
  if (idx < 0) return;
  if (mine.isCompulsory || other.isCompulsory) {
    const name = other.sections[idx] ?? "This section";
    out.push({
      ...base,
      kind: "SECTION",
      message: `${name} already has ${other.course} ${when(other)}`,
      otherMessage: `${name} already has ${mine.course} ${when(mine)}`,
    });
  } else {
    const n = shareCount(mine.studentIds, other.studentIds);
    if (n > 0) {
      out.push({
        ...base,
        kind: "STUDENT",
        studentCount: n,
        message: `${n} ${n === 1 ? "student takes" : "students take"} both ${mine.course} and ${other.course} ${when(other)}`,
      });
    }
  }
}

function findClashes(items: Item[], rooms: Record<number, RoomInfo>): Clash[] {
  const byDay = new Map<DayName, Item[]>();
  for (const item of items) {
    const list = byDay.get(item.e.day);
    if (list) list.push(item);
    else byDay.set(item.e.day, [item]);
  }
  const clashes: Clash[] = [];
  for (const list of byDay.values()) {
    list.sort((a, b) => a.e.start - b.e.start); // stable: candidates keep their order
    let active: Item[] = [];
    for (const cur of list) {
      active = active.filter((a) => a.e.end > cur.e.start);
      for (const prev of active) {
        if (!prev.cand && !cur.cand) continue;
        if (prev.e.groupId === cur.e.groupId) continue; // combined-class exemption
        // "mine" is the candidate (the earlier one when both are), "other" is what it runs into
        const [mine, other] = prev.cand ? [prev.e, cur.e] : [cur.e, prev.e];
        pairClashes(mine, other, rooms, clashes);
      }
      active.push(cur);
    }
  }
  return clashes;
}

function findWarnings(candidates: SlotEntry[], context: SlotEntry[], opts: CheckOptions): Warning[] {
  const warnings: Warning[] = [];

  // Per group: target, consecutive periods, room, teacher
  const byGroup = new Map<number, SlotEntry[]>();
  for (const e of candidates) {
    const list = byGroup.get(e.groupId);
    if (list) list.push(e);
    else byGroup.set(e.groupId, [e]);
  }
  for (const [groupId, entries] of byGroup) {
    const info = opts.groups[groupId];
    const course = info?.course ?? entries[0].course;
    const keys = entries.map((e) => e.key);

    if (info?.weeklyPeriods != null && entries.length !== info.weeklyPeriods) {
      warnings.push({ kind: "WEEKLY_TARGET", message: `${course}: ${entries.length} of ${info.weeklyPeriods}`, entryKeys: keys });
    }

    if (info?.needsConsecutivePeriods) {
      const badDays: DayName[] = [];
      const badKeys: string[] = [];
      const perDay = new Map<DayName, SlotEntry[]>();
      for (const e of entries) perDay.set(e.day, [...(perDay.get(e.day) ?? []), e]);
      for (const [day, list] of perDay) {
        list.sort((a, b) => a.start - b.start);
        const alone = list.filter((e, i) => {
          const prev = list[i - 1];
          const next = list[i + 1];
          const joinsPrev = prev !== undefined && e.start - prev.end <= CONSECUTIVE_GAP_MINUTES;
          const joinsNext = next !== undefined && next.start - e.end <= CONSECUTIVE_GAP_MINUTES;
          return !joinsPrev && !joinsNext;
        });
        if (alone.length > 0) {
          badDays.push(day);
          badKeys.push(...alone.map((e) => e.key));
        }
      }
      if (badDays.length > 0) {
        warnings.push({
          kind: "CONSECUTIVE",
          message: `${course} needs consecutive periods (${badDays.map((d) => DAY_LONG[d]).join(", ")})`,
          entryKeys: badKeys,
        });
      }
    }

    const roomIds = [...new Set(entries.map((e) => e.roomId).filter((r): r is number => r !== null))];
    for (const roomId of roomIds) {
      const room = opts.rooms[roomId];
      if (!room) continue;
      const roomKeys = entries.filter((e) => e.roomId === roomId).map((e) => e.key);
      if (room.capacity !== null && info && info.size > room.capacity) {
        warnings.push({
          kind: "ROOM_CAPACITY",
          message: `${room.label} seats ${room.capacity}; ${course} has ${info.size} students`,
          entryKeys: roomKeys,
        });
      }
      if (!room.isActive) {
        warnings.push({ kind: "ROOM_INACTIVE", message: `${room.label} is inactive (${course})`, entryKeys: roomKeys });
      }
    }

    const first = entries[0];
    if (first.teacherId === null) {
      warnings.push({ kind: "NO_TEACHER", message: `${course} has no teacher`, entryKeys: keys });
    } else if (!first.teacherActive) {
      warnings.push({
        kind: "TEACHER_INACTIVE",
        message: `${first.teacher ?? "The teacher"} is deactivated; ${course} needs a new teacher`,
        entryKeys: keys,
      });
    }
  }

  // Teacher daily load across the whole session (a combined group's slot counts once)
  const mineTeachers = new Set(candidates.map((e) => e.teacherId).filter((t): t is string => t !== null));
  if (mineTeachers.size > 0) {
    const counted = new Map<string, Set<string>>(); // teacher|day → slots
    const names = new Map<string, string>();
    for (const e of [...candidates, ...context]) {
      if (e.teacherId === null || !mineTeachers.has(e.teacherId)) continue;
      const k = `${e.teacherId}|${e.day}`;
      const slots = counted.get(k) ?? new Set<string>();
      slots.add(`${e.groupId}@${e.start}`);
      counted.set(k, slots);
      if (e.teacher) names.set(e.teacherId, e.teacher);
    }
    for (const [k, slots] of counted) {
      if (slots.size <= opts.maxTeacherPeriodsPerDay) continue;
      const [teacherId, day] = k.split("|") as [string, DayName];
      warnings.push({
        kind: "TEACHER_DAILY_LIMIT",
        message: `${names.get(teacherId) ?? "A teacher"} has ${slots.size} periods on ${DAY_LONG[day]} (limit ${opts.maxTeacherPeriodsPerDay})`,
        entryKeys: candidates.filter((e) => e.teacherId === teacherId && e.day === day).map((e) => e.key),
      });
    }
  }

  return warnings;
}

/** Clashes and warnings for the candidates against each other and the context (research D4). */
export function checkClashes(candidates: SlotEntry[], context: SlotEntry[], opts: CheckOptions): ClashReport {
  const mineGroups = new Set(candidates.map((e) => e.groupId));
  const others = context.filter((e) => !mineGroups.has(e.groupId));
  const items: Item[] = [
    ...candidates.map((e) => ({ e, cand: true })),
    ...others.map((e) => ({ e, cand: false })),
  ];
  return { clashes: findClashes(items, opts.rooms), warnings: findWarnings(candidates, others, opts) };
}
