// ============================================
// 004-academic-setup T101 (P3b): period-wise read-only grids (pure; FR-058, FR-060, research D9)
// Periods are the columns; there are no day columns. A placement that does not run every day of its period set
// carries its day names ("Tue, Thu"). Used by the section, teacher-load and room views, print and My timetable.
// ============================================

import type { DayName } from "./clash-engine";
import { formatDays } from "./placements";
import { formatRange } from "./time";

/** One placement as a view needs it (labels resolved). */
export type GridPlacement = {
  groupId: number;
  startMinute: number;
  endMinute: number;
  course: string;
  teacher: string | null;
  room: string | null;
  sections: string[];
  days: DayName[];
  /** The days of the period set the placement belongs to ("every day" means all of these) */
  setDays: DayName[];
};

export type PeriodGridColumn = { key: string; label: string; startMinute: number; endMinute: number; isBreak?: boolean };
export type PeriodGridItem = {
  course: string;
  teacher: string | null;
  room: string | null;
  sections: string[];
  /** null = every day of its period set */
  days: string | null;
  periodsPerWeek: number;
};
export type PeriodGridRow = {
  label: string;
  cells: Record<string, PeriodGridItem[]>;
  perCourse: { course: string; periods: number }[];
  total: number;
};
export type PeriodGrid = {
  title: string;
  columns: PeriodGridColumn[];
  rows: PeriodGridRow[];
  grandTotal: number;
  /** Show the periods/week column and the grand total (teacher load and room views) */
  showTotals: boolean;
};

export type GridPeriod = { label: string; startMinute: number; endMinute: number; isBreak: boolean };

const colKey = (start: number, end: number) => `${start}-${end}`;

function buildColumns(items: readonly GridPlacement[], periods?: readonly GridPeriod[]): PeriodGridColumn[] {
  const cols = new Map<string, PeriodGridColumn>();
  for (const p of periods ?? []) {
    cols.set(colKey(p.startMinute, p.endMinute), {
      key: colKey(p.startMinute, p.endMinute),
      label: p.label,
      startMinute: p.startMinute,
      endMinute: p.endMinute,
      ...(p.isBreak ? { isBreak: true } : {}),
    });
  }
  // Items that fit no given period (or no periods given): a column per distinct clock range
  for (const i of items) {
    const fits = [...cols.values()].some((c) => !c.isBreak && c.startMinute === i.startMinute);
    if (fits) continue;
    const key = colKey(i.startMinute, i.endMinute);
    if (!cols.has(key)) {
      cols.set(key, { key, label: formatRange(i.startMinute, i.endMinute), startMinute: i.startMinute, endMinute: i.endMinute });
    }
  }
  return [...cols.values()].sort((a, b) => a.startMinute - b.startMinute || a.endMinute - b.endMinute);
}

function columnFor(columns: readonly PeriodGridColumn[], i: GridPlacement): PeriodGridColumn | undefined {
  return (
    columns.find((c) => !c.isBreak && c.startMinute === i.startMinute) ??
    columns.find((c) => !c.isBreak && c.startMinute < i.endMinute && i.startMinute < c.endMinute)
  );
}

function toItem(i: GridPlacement): PeriodGridItem {
  return {
    course: i.course,
    teacher: i.teacher,
    room: i.room,
    sections: i.sections,
    days: formatDays(i.days, i.setDays),
    periodsPerWeek: i.days.length,
  };
}

function buildRows(
  items: readonly GridPlacement[],
  columns: readonly PeriodGridColumn[],
  rowOf: (i: GridPlacement) => string
): PeriodGridRow[] {
  const rows = new Map<string, PeriodGridRow>();
  for (const i of items) {
    const col = columnFor(columns, i);
    if (!col) continue;
    const label = rowOf(i);
    let row = rows.get(label);
    if (!row) {
      row = { label, cells: Object.fromEntries(columns.map((c) => [c.key, [] as PeriodGridItem[]])), perCourse: [], total: 0 };
      rows.set(label, row);
    }
    row.cells[col.key].push(toItem(i));
    const pc = row.perCourse.find((x) => x.course === i.course);
    if (pc) pc.periods += i.days.length;
    else row.perCourse.push({ course: i.course, periods: i.days.length });
    row.total += i.days.length;
  }
  for (const row of rows.values()) {
    for (const list of Object.values(row.cells)) {
      list.sort((a, b) => a.course.localeCompare(b.course) || (a.days ?? "").localeCompare(b.days ?? ""));
    }
    row.perCourse.sort((a, b) => a.course.localeCompare(b.course));
  }
  return [...rows.values()].sort((a, b) => a.label.localeCompare(b.label));
}

function grid(title: string, columns: PeriodGridColumn[], rows: PeriodGridRow[], showTotals: boolean): PeriodGrid {
  return { title, columns, rows, grandTotal: rows.reduce((n, r) => n + r.total, 0), showTotals };
}

const sectionsLabel = (i: GridPlacement) => i.sections.join(" + ");

/** A section's timetable: one row (the section), its period set as columns. */
export function sectionPeriodGrid(
  title: string,
  sectionName: string,
  items: readonly GridPlacement[],
  periods?: readonly GridPeriod[]
): PeriodGrid {
  const columns = buildColumns(items, periods);
  return grid(title, columns, buildRows(items, columns, () => sectionName), false);
}

/** A teacher's load: one row per section, one per combined class, with per-course, row and grand totals. */
export function teacherLoadGrid(title: string, items: readonly GridPlacement[], periods?: readonly GridPeriod[]): PeriodGrid {
  const columns = buildColumns(items, periods);
  return grid(title, columns, buildRows(items, columns, sectionsLabel), true);
}

/** A room's use: one row per section or class using it. */
export function roomPeriodGrid(title: string, items: readonly GridPlacement[], periods?: readonly GridPeriod[]): PeriodGrid {
  const columns = buildColumns(items, periods);
  return grid(title, columns, buildRows(items, columns, sectionsLabel), true);
}
