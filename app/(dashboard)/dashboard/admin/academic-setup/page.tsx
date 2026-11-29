// ============================================
// 004-academic-setup: /dashboard/admin/academic-setup → first tab
// ============================================

import { redirect } from "next/navigation";
import { ACADEMIC_SETUP_TABS } from "@/lib/academic-setup/tabs";

export default function AcademicSetupIndexPage() {
  redirect(ACADEMIC_SETUP_TABS[0].href);
}
