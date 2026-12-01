// ============================================
// T013 (004-academic-setup): Academic Setup tab definitions
// Each tab names the permission that lets a role see it; tabs are added as phases ship.
// ============================================

import type { PermissionKey } from "./permissions";

export type AcademicSetupTab = {
  href: string;
  label: string;
  permission: PermissionKey;
};

export const ACADEMIC_SETUP_BASE = "/dashboard/admin/academic-setup";

export const ACADEMIC_SETUP_TABS: readonly AcademicSetupTab[] = [
  { href: `${ACADEMIC_SETUP_BASE}/enrollment`, label: "Enrollment", permission: "enrollment.list" },
  { href: `${ACADEMIC_SETUP_BASE}/sectioning`, label: "Sectioning", permission: "sectioning.manage" },
  { href: `${ACADEMIC_SETUP_BASE}/roll-numbers`, label: "Roll numbers", permission: "rollNumber.generate" },
  { href: `${ACADEMIC_SETUP_BASE}/roll-number-formats`, label: "Roll-number formats", permission: "rollNumberFormat.view" },
  { href: `${ACADEMIC_SETUP_BASE}/faculty-assignment`, label: "Teacher assignment", permission: "assignment.view" },
  { href: `${ACADEMIC_SETUP_BASE}/periods`, label: "Periods & shifts", permission: "periods.manage" },
  { href: `${ACADEMIC_SETUP_BASE}/rooms`, label: "Rooms", permission: "rooms.manage" },
  { href: `${ACADEMIC_SETUP_BASE}/timetable`, label: "Timetable", permission: "timetable.view" },
];
