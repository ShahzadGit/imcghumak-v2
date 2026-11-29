/**
 * Contract P2: teacher assignment and combined classes (US5; FR-040–FR-045). Edits are ADMIN only.
 * Location: app/(dashboard)/dashboard/admin/academic-setup/faculty-assignment/actions.ts
 * Page guard: redirect non-ADMIN; STAFF may read the grid via assignment.view (used by the timetable).
 */
import type { ActionResult } from "./common";

/** getAssignmentGrid — permission: assignment.view */
export type AssignmentGridQuery = { sessionId: number; programLevelId: number };
export type AssignmentGrid = {
  sections: { id: number; name: string; discipline: string }[];
  courses: { id: number; code: string; name: string; isCompulsory: boolean; weeklyPeriods: number | null }[];
  /** keyed by `${sectionId}:${courseId}`; missing = the section does not take the course */
  cells: Record<string, {
    classGroupId: number | null;
    isCombined: boolean;
    combinedWith: string[];             // other section names
    teacher: { facultyId: string; name: string; flagged: boolean } | null; // flagged = deactivated (FR-045)
    studentCount: number;               // derived members
  }>;
  load: TeacherLoad[];
};
export type TeacherLoad = {
  facultyId: string; name: string;
  plannedPeriods: number;               // Σ weeklyPeriods, combined counted once
  scheduledPeriods: number;             // DRAFT entries
  overWeeklyLimit: boolean;             // AcademicSettings.maxTeacherPeriodsPerWeek (FR-044, non-blocking)
};
export type GetAssignmentGridOutput = ActionResult<AssignmentGrid>;

/** assignTeacher — permission: assignment.edit. Creates a single-section ClassGroup if none exists. */
export type AssignTeacherInput = { sessionId: number; courseId: number; sectionId: number; facultyId: string };
/**
 * Transaction: ACTIVE rows of the group's member sections → TRANSFERRED (unassignedAt, activeKey null);
 * new ACTIVE rows (activeKey set) for every member section; AuditLog ASSIGNMENT_CHANGED.
 * Errors: VALIDATION (faculty inactive, course not in the section's level), CONFLICT (activeKey race → retry).
 * Response warns (does not block) when the teacher goes over the weekly limit.
 */
export type AssignTeacherOutput = ActionResult<{ classGroupId: number; previousTeacher: string | null; overWeeklyLimit: boolean }>;

/** unassignTeacher — permission: assignment.edit. ACTIVE → INACTIVE. Timetable entries stay and are flagged "no teacher". */
export type UnassignTeacherInput = { classGroupId: number; reason?: string };

/** getAssignmentHistory — permission: assignment.view (FR-042) */
export type AssignmentHistoryQuery = { sessionId: number; courseId: number; sectionId: number };
export type AssignmentHistoryOutput = ActionResult<{ teacher: string; status: "ACTIVE" | "INACTIVE" | "TRANSFERRED"; assignedAt: Date; unassignedAt: Date | null }[]>;

/** createCombinedClass — permission: combinedClass.manage (FR-043) */
export type CreateCombinedClassInput = {
  sessionId: number;
  courseId: number;
  sectionIds: number[];   // >= 2, all in course.programLevelId; may span disciplines
  facultyId: string;
  name?: string;
};
/**
 * Moves each section's existing group membership into one combined group (existing single-section groups are
 * merged; their DRAFT timetable entries are dropped and listed so they can be re-placed). Assigns the teacher as above.
 * Errors: VALIDATION (fewer than 2 sections, wrong level, a section does not take the course), CONFLICT.
 */
export type CreateCombinedClassOutput = ActionResult<{ classGroupId: number; droppedDraftEntries: number }>;

/** updateCombinedClass — add/remove sections; removing back to one section turns it into a normal group. */
export type UpdateCombinedClassInput = { classGroupId: number; sectionIds: number[] };

/** updateAcademicSettings — permission: settings.edit */
export type AcademicSettingsDto = { maxTeacherPeriodsPerWeek: number; maxTeacherPeriodsPerDay: number };

/** setCourseScheduleTarget — permission: courseTargets.edit (ADMIN, STAFF) (FR-057) */
export type CourseScheduleTargetInput = { courseId: number; weeklyPeriods: number | null; needsConsecutivePeriods: boolean };
