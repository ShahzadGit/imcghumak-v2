// ============================================
// 004-academic-setup P3: read-only week grid (contract P3 WeekGrid; FR-058, FR-060)
// Pure. One shape for the section, teacher and room views, the print page and "My timetable".
// ============================================

import { DAY_NAMES, type DayName } from "./clash-engine";
import { formatRange } from "./time";

export type WeekGridRow = { startMinute: number; endMinute: number; label: string; isBreak?: boolean };
export type WeekGridCell = {
  day: DayName;
  startMinute: number;
  endMinute: number;
  course: string;
  sections: string[];
  teacher: string | null;
  room: string | null;
};
export type WeekGrid = { title: string; days: DayName[]; rows: WeekGridRow[]; cells: WeekGridCell[] };

export type GridEntry = WeekGridCell & { groupId: number };

const WEEKDAYS: DayName[] = ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY"];

/**
 * Builds the grid. Rows are the given periods, else every distinct time range in the entries. A combined
 * group's slot appears once even when several member sections are shown.
 */
export function buildWeekGrid(
  title: string,
  entries: readonly GridEntry[],
  opts: { periods?: readonly WeekGridRow[]; days?: readonly DayName[] } = {}
): WeekGrid {
  const seen = new Set<string>();
  const cells: WeekGridCell[] = [];
  for (const e of entries) {
    const k = `${e.groupId}|${e.day}|${e.startMinute}`;
    if (seen.has(k)) continue;
    seen.add(k);
    cells.push({
      day: e.day,
      startMinute: e.startMinute,
      endMinute: e.endMinute,
      course: e.course,
      sections: e.sections,
      teacher: e.teacher,
      room: e.room,
    });
  }

  let rows: WeekGridRow[];
  if (opts.periods && opts.periods.length > 0) {
    rows = [...opts.periods];
  } else {
    const ranges = new Map<string, WeekGridRow>();
    for (const c of cells) {
      const k = `${c.startMinute}-${c.endMinute}`;
      if (!ranges.has(k)) ranges.set(k, { startMinute: c.startMinute, endMinute: c.endMinute, label: formatRange(c.startMinute, c.endMinute) });
    }
    rows = [...ranges.values()].sort((a, b) => a.startMinute - b.startMinute || a.endMinute - b.endMinute);
  }

  let days: DayName[];
  if (opts.days && opts.days.length > 0) {
    days = DAY_NAMES.filter((d) => opts.days!.includes(d));
  } else {
    const used = new Set(cells.map((c) => c.day));
    days = DAY_NAMES.filter((d) => WEEKDAYS.includes(d) || used.has(d));
  }

  cells.sort((a, b) => DAY_NAMES.indexOf(a.day) - DAY_NAMES.indexOf(b.day) || a.startMinute - b.startMinute);
  return { title, days, rows, cells };
}

/** Cells that belong in a row: the same start, or (for rows from another period set) any overlap. */
export function cellsAt(grid: WeekGrid, day: DayName, row: WeekGridRow): WeekGridCell[] {
  return grid.cells.filter(
    (c) => c.day === day && (c.startMinute === row.startMinute || (c.startMinute < row.endMinute && row.startMinute < c.endMinute))
  );
}
