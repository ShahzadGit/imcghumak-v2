// ============================================
// 004-academic-setup T100 (P3b): placements (pure, client-safe; FR-053, FR-053a, research D9)
// Storage stays one TimetableEntry per day. A placement is what people edit: one class group in one period
// with one room, on a set of days (every day of the period set by default; a practical on chosen days).
// ============================================

import { DAY_NAMES, DAY_SHORT, type ClashKind, type ClashReport, type DayName } from "./clash-engine";
import { slotKey } from "./slots";

export type Placement = {
  /** `${classGroupId}|${periodId}|${roomId}` */
  key: string;
  classGroupId: number;
  periodId: number;
  roomId: number;
  /** Sorted Mon..Sat */
  days: DayName[];
};

export type PlacementRow = {
  classGroupId: number;
  day: DayName;
  periodId: number;
  startMinute: number;
  endMinute: number;
  roomId: number;
};

export type PlacementPeriodSet = {
  days: readonly DayName[];
  periods: readonly { id: number; label: string; startMinute: number; endMinute: number; isBreak: boolean }[];
};

export type PlacementClash = { kind: ClashKind; message: string; days: DayName[] };
export type PlacementClashes = Record<string, PlacementClash[]>;

export class PlacementError extends Error {
  constructor(
    public readonly code: "VALIDATION" | "PRECONDITION",
    message: string
  ) {
    super(message);
    this.name = "PlacementError";
  }
}

export function placementKey(classGroupId: number, periodId: number, roomId: number): string {
  return `${classGroupId}|${periodId}|${roomId}`;
}

export function sortDays(days: Iterable<DayName>): DayName[] {
  const set = new Set(days);
  return DAY_NAMES.filter((d) => set.has(d));
}

/**
 * Groups per-day rows into placements. Rows of different states (when `status` is given) are never merged,
 * so callers normally pass one state. A row without a room keeps roomId 0.
 */
export function toPlacements(
  rows: readonly { classGroupId: number; day: DayName; periodId: number; roomId: number | null; status?: string }[]
): Placement[] {
  const map = new Map<string, Placement>();
  for (const r of rows) {
    const roomId = r.roomId ?? 0;
    const key = placementKey(r.classGroupId, r.periodId, roomId);
    const mapKey = `${r.status ?? ""}#${key}`;
    const existing = map.get(mapKey);
    if (existing) existing.days.push(r.day);
    else map.set(mapKey, { key, classGroupId: r.classGroupId, periodId: r.periodId, roomId, days: [r.day] });
  }
  return [...map.values()].map((p) => ({ ...p, days: sortDays(p.days) }));
}

/** One row per day. Throws PlacementError for no days, a day outside the set, an unknown period or a break. */
export function expandPlacement(p: Omit<Placement, "key"> & { key?: string }, set: PlacementPeriodSet): PlacementRow[] {
  if (p.days.length === 0) throw new PlacementError("VALIDATION", "Choose at least one day");
  const period = set.periods.find((x) => x.id === p.periodId);
  if (!period) throw new PlacementError("PRECONDITION", "A period is not part of this shift's period set");
  if (period.isBreak) throw new PlacementError("PRECONDITION", `${period.label} is a break; classes cannot be placed there`);
  for (const d of p.days) {
    if (!set.days.includes(d)) throw new PlacementError("VALIDATION", `There are no classes on ${DAY_SHORT[d]} in this shift`);
  }
  return sortDays(p.days).map((day) => ({
    classGroupId: p.classGroupId,
    day,
    periodId: period.id,
    startMinute: period.startMinute,
    endMinute: period.endMinute,
    roomId: p.roomId,
  }));
}

/**
 * "Tue, Thu", "Mon–Thu", "Mon–Thu, Sat"; null when the days are every day of the set (shown without days).
 * Runs of three or more consecutive set days are written as a range.
 */
export function formatDays(days: readonly DayName[], setDays: readonly DayName[]): string | null {
  const ordered = sortDays(days);
  const set = sortDays(setDays);
  if (ordered.length > 0 && ordered.length === set.length && ordered.every((d, i) => d === set[i])) return null;
  const parts: string[] = [];
  let run: DayName[] = [];
  const flush = () => {
    if (run.length >= 3) parts.push(`${DAY_SHORT[run[0]]}–${DAY_SHORT[run[run.length - 1]]}`);
    else parts.push(...run.map((d) => DAY_SHORT[d]));
    run = [];
  };
  for (const d of ordered) {
    const prev = run[run.length - 1];
    const adjacent = prev !== undefined && DAY_NAMES.indexOf(d) === DAY_NAMES.indexOf(prev) + 1;
    if (run.length > 0 && !adjacent) flush();
    run.push(d);
  }
  if (run.length > 0) flush();
  return parts.join(", ");
}

const WHEN_SUFFIX = / (Mon|Tue|Wed|Thu|Fri|Sat) (\d{2}:\d{2}–\d{2}:\d{2})$/;

/**
 * Clashes per placement: one message per clash (the day taken out of it) with the days it happens on.
 * Both placements of a pair get the clash when both are being edited, each worded to name the other class.
 */
export function groupClashesByPlacement(
  report: ClashReport,
  placements: readonly Placement[],
  set: PlacementPeriodSet
): PlacementClashes {
  const startOf = new Map(set.periods.map((p) => [p.id, p.startMinute]));
  const owner = new Map<string, string>();
  for (const p of placements) {
    const start = startOf.get(p.periodId);
    if (start === undefined) continue;
    for (const d of p.days) owner.set(slotKey(p.classGroupId, d, start), p.key);
  }
  const out: PlacementClashes = {};
  for (const c of report.clashes) {
    c.entryKeys.forEach((k, side) => {
      const placement = owner.get(k);
      if (!placement) return;
      // Each side of the pair names the other class (the engine's message is written from entryKeys[0])
      const message = (side === 1 && c.otherMessage ? c.otherMessage : c.message).replace(WHEN_SUFFIX, " $2");
      const list = (out[placement] ??= []);
      const found = list.find((x) => x.kind === c.kind && x.message === message);
      if (found) {
        if (!found.days.includes(c.day)) found.days = sortDays([...found.days, c.day]);
      } else {
        list.push({ kind: c.kind, message, days: [c.day] });
      }
    });
  }
  return out;
}

/**
 * Electives that share one section's cell without clashing: they run in parallel, and each student goes to
 * the one they are registered for (e.g. Economics and Statistics for section H, each maybe combined with
 * other sections). Empty unless at least two such electives are in the cell. Keeps the items' order.
 */
export function parallelElectiveKeys(
  items: readonly Placement[],
  isElective: (classGroupId: number) => boolean,
  clashKeys: ReadonlySet<string>
): string[] {
  const keys = items.filter((p) => isElective(p.classGroupId) && !clashKeys.has(p.key)).map((p) => p.key);
  return keys.length >= 2 ? keys : [];
}
