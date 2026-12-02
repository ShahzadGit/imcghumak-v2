// ============================================
// T007 (004-academic-setup): permission matrix — single source of truth (FR-001–FR-003, research D7)
// Pure and client-safe: `can()` hides UI controls. Server actions call
// `requirePermission()` from ./require-permission (server-only, uses auth()).
// ============================================

import type { Role } from "@prisma/client";

export type PermissionKey =
  | "enrollment.list"
  | "enrollment.confirm"
  | "enrollment.reverse"
  | "application.approveWithElectives"
  | "sectioning.manage"
  | "sectioning.lock"
  | "pending.manage"
  | "rollNumber.generate"
  | "student.changeDiscipline"
  | "student.changeElectives"
  | "rollNumberFormat.view"
  | "rollNumberFormat.edit"
  | "assignment.view"
  | "assignment.edit"
  | "combinedClass.manage"
  | "settings.edit"
  | "periods.manage"
  | "shifts.manage"
  | "rooms.manage"
  | "roomTypes.manage"
  | "courseTargets.edit"
  | "timetable.view"
  | "timetable.edit"
  | "timetable.publish"
  | "timetable.print"
  | "myTimetable.view"
  | "audit.view";

const ADMIN: readonly Role[] = ["ADMIN"];
const ADMIN_STAFF: readonly Role[] = ["ADMIN", "STAFF"];

export const PERMISSIONS: Readonly<Record<PermissionKey, readonly Role[]>> = {
  // P0 — enrollment
  "enrollment.list": ADMIN_STAFF,
  "enrollment.confirm": ADMIN_STAFF,
  "enrollment.reverse": ADMIN, // FR-016
  "application.approveWithElectives": ADMIN_STAFF, // FR-017
  // P1 — sectioning, roll numbers
  "sectioning.manage": ADMIN_STAFF,
  "sectioning.lock": ADMIN_STAFF,
  "pending.manage": ADMIN_STAFF,
  "rollNumber.generate": ADMIN_STAFF,
  "student.changeDiscipline": ADMIN_STAFF,
  "student.changeElectives": ADMIN_STAFF,
  "rollNumberFormat.view": ADMIN_STAFF,
  "rollNumberFormat.edit": ADMIN, // FR-002
  // P2 — teacher assignment
  "assignment.view": ADMIN_STAFF, // read-only for STAFF (timetable needs it)
  "assignment.edit": ADMIN,
  "combinedClass.manage": ADMIN,
  "settings.edit": ADMIN,
  "audit.view": ADMIN, // T090: read-only audit-log viewer (FR-070)
  // P3 — periods, rooms, timetable
  "periods.manage": ADMIN_STAFF,
  "shifts.manage": ADMIN_STAFF,
  "rooms.manage": ADMIN_STAFF,
  "roomTypes.manage": ADMIN_STAFF,
  "courseTargets.edit": ADMIN_STAFF,
  "timetable.view": ADMIN_STAFF,
  "timetable.edit": ADMIN_STAFF,
  "timetable.publish": ADMIN_STAFF,
  "timetable.print": ADMIN_STAFF,
  // Own timetable only; ownership is checked in the action
  "myTimetable.view": ["FACULTY", "STUDENT"],
};

/** True when the role holds the permission. Unknown or missing roles never do. */
export function can(role: Role | null | undefined, key: PermissionKey): boolean {
  if (!role) return false;
  return PERMISSIONS[key].includes(role);
}
