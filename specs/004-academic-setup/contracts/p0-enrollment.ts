/**
 * Contract P0: approval fixes electives (extends 002) + enrollment confirmation (US1, FR-010–FR-018)
 * Locations:
 *   app/(dashboard)/dashboard/admin/admissions/applications/actions.ts   (extended)
 *   app/(dashboard)/dashboard/admin/academic-setup/enrollment/actions.ts (new)
 */
import type { ActionResult, BulkResult } from "./common";

// ---------- 002 extension: approve with electives (FR-017) ----------

/** approveApplication(input) — permission: application.approveWithElectives */
export type ApproveApplicationInput = {
  applicationId: string;
  remarks?: string;
  /** Omit = approve the requested electives unchanged. Present = the final elective set. */
  electiveCourseIds?: number[];
};
/** Errors: VALIDATION (count outside min/max electives, course not in discipline/level, inactive), NOT_FOUND, CONFLICT (not PENDING). */
export type ApproveApplicationOutput = ActionResult<{
  status: "APPROVED";
  approvedElectives: { courseId: number; name: string; addedByApprover: boolean }[];
  warning?: string; // existing seat-limit warning
}>;

/** bulkApprove keeps its 002 signature; it approves the requested electives as they are (isApproved = true). */

/** Student portal: getMyApplications() now also returns approvedElectives when status = APPROVED. */
export type MyApplicationApprovedView = {
  applicationId: string;
  approvedElectives: { courseId: number; name: string }[];
};

// ---------- Enrollment confirmation (US1) ----------

/** listEnrollableApplicants(query) — permission: enrollment.list */
export type ListEnrollableQuery = {
  sessionId?: number;      // default: every session with approved, unenrolled applicants
  programId?: number;
  programLevelId?: number;
  disciplineId?: number;
  search?: string;         // name or CNIC
  page?: number;           // default 1
  pageSize?: number;       // default 50, max 200
};
export type EnrollableApplicant = {
  studentId: string;
  fullName: string;
  cnic: string | null;
  /** More than one item means the user must pick one (FR-014). */
  approvedApplications: {
    applicationId: string;
    session: { id: number; name: string };
    program: { id: number; code: string };
    programLevel: { id: number; label: string };
    discipline: { id: number; code: string };
    electives: string[];
    inactiveCourses: string[]; // edge case: courses deactivated since approval
  }[];
};
export type ListEnrollableOutput = ActionResult<{ items: EnrollableApplicant[]; total: number }>;

/** confirmEnrollment(input) — permission: enrollment.confirm. One transaction per student. */
export type ConfirmEnrollmentInput = {
  items: { studentId: string; applicationId: string }[]; // 1..200
  skipInactiveCourses?: boolean; // default false → a student with inactive courses fails with PRECONDITION
};
/**
 * Per item: creates StudentEnrollment (sessionId = window.sessionId, programLevelId from approved courses,
 * disciplineId = window.disciplineId), RegisteredCourse for the discipline's CURRENT compulsory courses at that level
 * plus the isApproved elective selections (differences from the application snapshot returned as warnings), Student.status = ENROLLED,
 * AuditLog ENROLLMENT_CONFIRMED.
 * Item errors: CONFLICT (already enrolled in that session, FR-013), PRECONDITION (application not APPROVED,
 * mixed levels, inactive courses), NOT_FOUND.
 */
export type ConfirmEnrollmentOutput = ActionResult<BulkResult<string /* studentId */>>;

/** reverseEnrollment(input) — permission: enrollment.reverse (ADMIN only, FR-016) */
export type ReverseEnrollmentInput = { enrollmentId: string; reason: string };
/** Errors: PRECONDITION (has section, roll number, attendance or results), NOT_FOUND, FORBIDDEN. */
export type ReverseEnrollmentOutput = ActionResult<{ studentStatus: "ADMITTED" }>;
