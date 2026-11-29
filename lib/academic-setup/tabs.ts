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
  // P1: Sectioning, Roll numbers, Formats · P2: Faculty assignment · P3: Periods, Rooms, Timetable
];
