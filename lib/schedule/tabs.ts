// ============================================
// 004-academic-setup T098 (P3b): Schedule menu tabs (FR-063)
// Periods & shifts, rooms and the timetable, for ADMIN and STAFF. Each tab names the permission that shows it.
// ============================================

import type { AcademicSetupTab } from "@/lib/academic-setup/tabs";

export const SCHEDULE_BASE = "/dashboard/admin/schedule";

export const SCHEDULE_TABS: readonly AcademicSetupTab[] = [
  { href: `${SCHEDULE_BASE}/periods`, label: "Periods & shifts", permission: "periods.manage" },
  { href: `${SCHEDULE_BASE}/rooms`, label: "Rooms", permission: "rooms.manage" },
  { href: `${SCHEDULE_BASE}/timetable`, label: "Timetable", permission: "timetable.view" },
];
