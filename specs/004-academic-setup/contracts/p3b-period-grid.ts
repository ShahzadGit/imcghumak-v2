/**
 * Contract P3b: period-wise master grid, placements, period-grid views, Schedule menu
 * (US7, US8; FR-053, FR-053a, FR-058, FR-060, FR-062, FR-063; research D9)
 * Supersedes the section editor / WeekGrid parts of contracts/p3-timetable.ts. Period sets, shifts,
 * rooms, the clash engine (SlotEntry, Clash, Warning, ClashReport), discard and publish rules stay as in P3.
 * Locations (moved from admin/academic-setup/*):
 *   app/(dashboard)/dashboard/admin/schedule/periods/actions.ts
 *   app/(dashboard)/dashboard/admin/schedule/rooms/actions.ts
 *   app/(dashboard)/dashboard/admin/schedule/timetable/actions.ts   (master grid, save, publish, views)
 * Pure logic: lib/timetable/placements.ts, lib/timetable/period-grid.ts
 */
import type { ActionResult, DayName } from "./common";
import type { ClashReport, SlotEntry } from "./p3-timetable";

// ---------- Placements (derived; storage stays one TimetableEntry per day) ----------

/** One class group in one period of a section row, one room, a set of days. */
export type Placement = {
  key: string; // `${classGroupId}|${periodId}|${roomId}`
  classGroupId: number;
  periodId: number;
  roomId: number;
  days: DayName[]; // sorted Mon..Sat; equals the period set's days for an "all days" placement
};

// ---------- Master grid (US7) — permission: timetable.view / timetable.edit ----------

export type MasterGridQuery = { sessionId: number; programLevelId: number; shiftId: number };
export type MasterGrid = {
  periodSet: { id: number; name: string; days: DayName[]; periods: { id: number; label: string; startMinute: number; endMinute: number; isBreak: boolean }[] } | null; // null → "No period set for this shift in this session"
  sections: {
    id: number;
    name: string;
    placeable: { classGroupId: number; course: string; teacher: string | null; weeklyPeriods: number | null; size: number; combinedWith: string[] }[];
    hasUnpublishedChanges: boolean;
  }[];
  draft: Placement[]; // every placement of the grid's sections' groups
  published: Placement[];
  version: string; // over the DRAFT rows of all the grid's sections' groups
  context: { entries: SlotEntry[] }; // other DRAFT entries in the session that can clash (other levels/shifts)
  rooms: { id: number; label: string; capacity: number | null; isActive: boolean }[];
  limits: { maxTeacherPeriodsPerDay: number };
};
export type GetMasterGridOutput = ActionResult<MasterGrid>;

export type GridPlacementInput = Omit<Placement, "key">;
export type SaveMasterGridInput = MasterGridQuery & { version: string; placements: GridPlacementInput[] };
/**
 * Expands placements to per-day DRAFT rows and replaces the DRAFT rows of the grid's groups in one transaction.
 * Errors: VALIDATION (no room, empty days, day not in the period set), PRECONDITION (break period, inactive room,
 * combined member period set does not cover the time), STALE (version), CLASH (data: { report, byPlacement }).
 */
export type PlacementClashes = Record<string /* Placement.key */, { kind: "TEACHER" | "ROOM" | "SECTION" | "STUDENT"; message: string; days: DayName[] }[]>;
export type SaveMasterGridOutput = ActionResult<{ version: string; report: ClashReport; byPlacement: PlacementClashes }>;

export type PublishSectionsInput = { sessionId: number; sectionIds: number[]; acknowledgeCombined?: boolean };
/** Publishes clash-free sections (plus their combined partners' shared groups); sections with clashes are refused, not fatal. */
export type PublishSectionsOutput = ActionResult<{
  published: string[];
  alsoPublishedSections: string[];
  refused: { section: string; reason: string }[];
}>;
/** previewPublishSections(PublishSectionsInput) → { alsoPublishedSections, changedEntries, report }. discardSectionChanges: unchanged from P3. */

// ---------- Period-grid views (FR-058, FR-060) ----------

export type PeriodGridColumn = { key: string; label: string; startMinute: number; endMinute: number; isBreak?: boolean };
export type PeriodGridItem = {
  course: string;
  teacher: string | null;
  room: string | null;
  sections: string[];
  days: string | null; // null = every day of its period set; else "Tue, Thu" / "Mon–Thu"
  periodsPerWeek: number;
};
export type PeriodGridRow = {
  label: string; // section name, or "ICS-A + ICS-B" for a combined class
  cells: Record<string /* column key */, PeriodGridItem[]>;
  perCourse: { course: string; periods: number }[]; // "Physics 6 + Physics Practical 2"
  total: number;
};
export type PeriodGrid = { title: string; columns: PeriodGridColumn[]; rows: PeriodGridRow[]; grandTotal: number; showTotals: boolean };

export type TimetableViewQuery = { sessionId: number; state: "DRAFT" | "PUBLISHED" } & (
  | { sectionId: number }
  | { facultyId: string }
  | { roomId: number }
);
/** getSectionView / getTeacherView / getRoomView — permission: timetable.view */
export type TimetableViewOutput = ActionResult<PeriodGrid>;

/** Faculty: teacher (load) grid. ENROLLED student: own section's whole grid (all groups). PUBLISHED only. */
export type MyTimetableOutput = ActionResult<{ grid: PeriodGrid | null; message?: string; slots?: { day: DayName; startMinute: number; endMinute: number; course: string; sections: string[]; room: string | null }[] }>;
