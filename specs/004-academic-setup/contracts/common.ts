/**
 * Contract: shared types for 004-academic-setup server actions.
 * Every action: 1) requirePermission(actionKey)  2) Zod safeParse  3) prisma.$transaction  4) writeAudit  5) revalidatePath
 * Error strings are user-facing (no internals, Article VI 6.7).
 */

export type ActionResult<T = void> =
  | { success: true; data: T }
  | { success: false; error: string; code?: ErrorCode };

/** Stable codes so UI and tests can branch without string matching. */
export type ErrorCode =
  | "UNAUTHORIZED"        // not signed in
  | "FORBIDDEN"           // role lacks the permission (FR-002, FR-003)
  | "VALIDATION"          // Zod failure; error = first message
  | "NOT_FOUND"
  | "CONFLICT"            // unique violation or state conflict (already enrolled, name taken, etc.)
  | "PRECONDITION"        // e.g. intake not locked, no shift for section
  | "CLASH"               // hard timetable clash; see ClashReport
  | "STALE"               // optimistic check failed (someone saved first)
  | "INTERNAL";

/** Per-item outcome for bulk actions (FR-015): each item succeeds or fails on its own. */
export type BulkResult<TKey = string> = {
  succeeded: TKey[];
  failed: { key: TKey; error: string; code: ErrorCode }[];
  warnings: { key: TKey; message: string }[];
};

/** Permission keys: see research.md D7 and lib/academic-setup/permissions.ts */
export type PermissionKey =
  | "enrollment.list" | "enrollment.confirm" | "enrollment.reverse"
  | "application.approveWithElectives"
  | "sectioning.manage" | "sectioning.lock" | "pending.manage"
  | "rollNumber.generate" | "student.changeDiscipline" | "student.changeElectives"
  | "rollNumberFormat.view" | "rollNumberFormat.edit"
  | "assignment.view" | "assignment.edit" | "combinedClass.manage" | "settings.edit"
  | "periods.manage" | "shifts.manage" | "rooms.manage" | "roomTypes.manage" | "courseTargets.edit"
  | "timetable.view" | "timetable.edit" | "timetable.publish" | "timetable.print"
  | "myTimetable.view";

export type DayName = "MONDAY" | "TUESDAY" | "WEDNESDAY" | "THURSDAY" | "FRIDAY" | "SATURDAY";
