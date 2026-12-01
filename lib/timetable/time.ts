// ============================================
// 004-academic-setup T066: clock times (US7; research D3)
// Times are stored as minutes since 00:00 so overlap checks are integer comparisons; the UI shows "HH:mm".
// Pure and client-safe.
// ============================================

const HH_MM = /^(\d{1,2}):(\d{2})$/;

/** "08:45" → 525. Throws on malformed or out-of-range input. */
export function toMinutes(value: string): number {
  const match = HH_MM.exec(value);
  if (!match) throw new Error(`Invalid time "${value}" (use HH:mm)`);
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours > 23 || minutes > 59) throw new Error(`Invalid time "${value}" (use HH:mm)`);
  return hours * 60 + minutes;
}

/** 525 → "08:45" */
export function toHHmm(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

/** True when the ranges share time. End-exclusive, so 08:00–08:45 and 08:45–09:30 do not overlap. */
export function overlaps(a: { start: number; end: number }, b: { start: number; end: number }): boolean {
  return a.start < b.end && b.start < a.end;
}

/** "08:00–08:45" */
export function formatRange(start: number, end: number): string {
  return `${toHHmm(start)}–${toHHmm(end)}`;
}

/** " 2 timetable clashes now need attention." or "" (FR-059 notices after a change). */
export function clashNotice(count: number): string {
  if (count <= 0) return "";
  return ` ${count} timetable ${count === 1 ? "clash now needs" : "clashes now need"} attention.`;
}

/** " 3 draft timetable entries of the merged classes were removed; place the combined class again." or "" */
export function droppedNotice(count: number): string {
  if (count <= 0) return "";
  return ` ${count} draft timetable ${count === 1 ? "entry" : "entries"} of the merged classes ${count === 1 ? "was" : "were"} removed; place the combined class again.`;
}
