/**
 * Contract P3: shifts, period sets, rooms, timetable with clash checks + publish, "My timetable"
 * (US6, US7, US8; FR-050–FR-062)
 * NOTE (2026-12-01): the section editor, WeekGrid views and per-section save/publish are superseded by
 *   contracts/p3b-period-grid.ts (period-wise master grid; pages move to admin/schedule/*).
 * Locations:
 *   app/(dashboard)/dashboard/admin/academic-setup/periods/actions.ts   (period sets + shifts)
 *   app/(dashboard)/dashboard/admin/academic-setup/rooms/actions.ts     (rooms + room types)
 *   app/(dashboard)/dashboard/admin/academic-setup/timetable/actions.ts (grid, save, publish, views)
 *   app/(dashboard)/dashboard/faculty/timetable/page.tsx, app/(dashboard)/dashboard/student/timetable/page.tsx
 * Pure logic: lib/timetable/clash-engine.ts, lib/timetable/time.ts ("HH:mm" <-> minutes)
 */
import type { ActionResult, DayName } from "./common";

// ---------- Period sets & shifts (US6) — permission: periods.manage / shifts.manage ----------

export type PeriodDto = { id?: number; sortOrder: number; label: string; start: string /* "08:00" */; end: string; isBreak: boolean };
export type SavePeriodSetInput = { id?: number; name: string; days: DayName[]; periods: PeriodDto[]; confirmAffected?: boolean };
/**
 * Errors: VALIDATION (overlapping periods in the set, end <= start, empty days), CONFLICT (name taken),
 * PRECONDITION (times changed for periods used by entries and confirmAffected not true → lists affected entries, US6-AS3).
 * On a confirmed time change: copied start/endMinute on the entries are updated and clashes re-checked (FR-059).
 */
export type SavePeriodSetOutput = ActionResult<{ id: number; affectedEntries: number }>;
/** deletePeriodSet: refused while any ShiftSchedule or TimetableEntry uses it (PRECONDITION); deactivate instead. */

export type SaveShiftInput = { id?: number; name: string; isActive: boolean };
export type SetShiftScheduleInput = { shiftId: number; sessionId: number; periodSetId: number };
export type SetProgramDefaultShiftInput = { programId: number; shiftId: number | null };
export type SetSectionShiftInput = { sectionId: number; shiftId: number | null };

// ---------- Rooms (US6) — permission: rooms.manage / roomTypes.manage ----------

export type SaveRoomTypeInput = { id?: number; name: string; isActive: boolean };
export type SaveRoomInput = { id?: number; name: string; building: string; floor?: string; roomTypeId: number; capacity?: number; isActive: boolean };
/** Errors: CONFLICT (same name in building, US6-AS5). Deactivation flags entries that use the room (FR-056). */
export type SaveRoomOutput = ActionResult<{ id: number; flaggedEntries: number }>;
/** deleteRoom: PRECONDITION if any entry uses it → "Deactivate instead" (US6-AS6). */

// ---------- Timetable editing (US7) ----------

/** getSectionTimetable — permission: timetable.view. Loads everything the client clash engine needs. */
export type SectionTimetableQuery = { sessionId: number; sectionId: number };
export type SectionTimetable = {
  section: { id: number; name: string };
  periodSet: { id: number; name: string; days: DayName[]; periods: { id: number; label: string; startMinute: number; endMinute: number; isBreak: boolean }[] } | null; // null → "No shift" message
  placeable: { classGroupId: number; course: string; isCompulsory: boolean; isCombined: boolean; sections: string[]; teacher: string | null; weeklyPeriods: number | null; needsConsecutivePeriods: boolean; size: number }[];
  draft: EntryDto[];
  published: EntryDto[];
  hasUnpublishedChanges: boolean;
  version: string;                 // max(updatedAt) of the section's DRAFT entries, for the STALE check
  context: ClashContext;           // other sections' DRAFT entries (slim) + student sets for overlapping groups
  rooms: { id: number; label: string; capacity: number | null; isActive: boolean }[];
  limits: { maxTeacherPeriodsPerDay: number };
};
export type EntryDto = { id: number; classGroupId: number; day: DayName; periodId: number; startMinute: number; endMinute: number; roomId: number | null };

/** Input of the pure engine (lib/timetable/clash-engine.ts) — also used server-side. */
export type SlotEntry = {
  key: string; groupId: number; isCombined: boolean; isCompulsory: boolean;
  day: DayName; start: number; end: number;
  teacherId: string | null; roomId: number | null; sectionIds: number[]; studentIds: string[];
  teacherActive: boolean;          // false → TEACHER_INACTIVE warning (FR-045)
  course: string; teacher: string | null; sections: string[]; // labels for messages (implementation, T067)
};
export type ClashContext = { entries: SlotEntry[] };
export type Clash = {
  kind: "TEACHER" | "ROOM" | "SECTION" | "STUDENT";
  day: DayName; start: number; end: number;
  entryKeys: [string, string];
  message: string;                 // "Mr X already teaches PREMED-A Mon 08:00–08:45" (seen from entryKeys[0])
  otherMessage?: string;           // the same clash seen from entryKeys[1] (names entryKeys[0]'s class); STUDENT has none
  studentCount?: number;           // for STUDENT
};
export type Warning = {
  kind: "WEEKLY_TARGET" | "TEACHER_DAILY_LIMIT" | "CONSECUTIVE" | "ROOM_CAPACITY" | "ROOM_INACTIVE" | "NO_TEACHER" | "TEACHER_INACTIVE"; // TEACHER_INACTIVE: active assignment held by a deactivated user (FR-045)
  message: string;                 // "Physics: 4 of 6"
  entryKeys: string[];
};
export type ClashReport = { clashes: Clash[]; warnings: Warning[] };

/** saveSectionTimetable — permission: timetable.edit. Replaces the DRAFT entries of this section's groups. */
export type SaveSectionTimetableInput = {
  sessionId: number;
  sectionId: number;
  version: string;                 // from getSectionTimetable
  entries: { classGroupId: number; day: DayName; periodId: number; roomId: number }[]; // room required on save (FR-053)
};
/**
 * Transaction: reload context → run engine → refuse on any clash (code CLASH, data in error payload) →
 * check every combined group's member period sets cover the time → diff and write DRAFT rows → AuditLog per
 * create/update/delete (TIMETABLE_ENTRY_*).
 * Errors: CLASH, STALE (version mismatch, current clashes returned), PRECONDITION (no shift, inactive room,
 * break period, combined time not available in a member section), VALIDATION (incl. missing room, FR-053).
 */
export type SaveSectionTimetableOutput = ActionResult<{ version: string; report: ClashReport }>;

/** previewPublish / publishSection — permission: timetable.publish (FR-062) */
export type PublishSectionInput = { sessionId: number; sectionId: number; acknowledgeCombined?: boolean };
/**
 * Preview lists other sections affected through combined groups. Publish (transaction): engine check on the mixed
 * state (PUBLISHED of other groups + DRAFT of these groups) → delete the PUBLISHED rows of the groups → copy DRAFT
 * as PUBLISHED → AuditLog TIMETABLE_PUBLISHED.
 * Errors: CLASH, PRECONDITION (combined groups present and acknowledgeCombined not true).
 */
export type PublishSectionOutput = ActionResult<{ publishedGroups: number; alsoPublishedSections: string[] }>;

/** discardSectionChanges — permission: timetable.edit. Copies PUBLISHED over DRAFT for the section's groups. */
export type DiscardSectionChangesInput = { sessionId: number; sectionId: number };

/** getTeacherTimetable / getRoomTimetable — permission: timetable.view; `state` picks DRAFT or PUBLISHED. */
export type TimetableViewQuery = { sessionId: number; state: "DRAFT" | "PUBLISHED" } & ({ facultyId: string } | { roomId: number });
export type WeekGrid = {
  title: string;
  days: DayName[];
  rows: { startMinute: number; endMinute: number; label: string }[];
  cells: { day: DayName; startMinute: number; course: string; sections: string[]; teacher: string | null; room: string | null }[];
};
/** Print: the same WeekGrid rendered at .../timetable/print?view=section|teacher|room&id=… with print CSS (A4 landscape, SC-008). */

// ---------- My timetable (US8) — permission: myTimetable.view ----------

/**
 * getMyTimetable — FACULTY: PUBLISHED entries of groups where they hold an ACTIVE assignment (a combined group shows once).
 * STUDENT (status ENROLLED): PUBLISHED entries of their section's compulsory groups + groups of their ACTIVE elective
 * RegisteredCourses. Session = the active AcademicSession.
 * Empty → { grid: null, message: "Timetable not published yet" }. Non-enrolled student → FORBIDDEN (nav hides it).
 */
export type MyTimetableOutput = ActionResult<{ grid: WeekGrid | null; message?: string }>;
