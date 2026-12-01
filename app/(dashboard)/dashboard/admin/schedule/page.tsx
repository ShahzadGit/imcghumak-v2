// ============================================
// T098 (004-academic-setup P3b): /dashboard/admin/schedule opens the timetable (FR-063)
// ============================================

import { redirect } from "next/navigation";

export default function SchedulePage() {
  redirect("/dashboard/admin/schedule/timetable");
}
