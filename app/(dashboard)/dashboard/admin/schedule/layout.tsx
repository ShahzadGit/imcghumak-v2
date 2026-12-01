// ============================================
// T098 (004-academic-setup P3b): Schedule layout (FR-063)
// Server guard (ADMIN, STAFF) + tab bar filtered by permission. Pages render their own headings.
// ============================================

import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { can } from "@/lib/academic-setup/permissions";
import { SCHEDULE_TABS } from "@/lib/schedule/tabs";
import { AcademicSetupTabs } from "../academic-setup/AcademicSetupTabs";

export default async function ScheduleLayout({ children }: { children: React.ReactNode }) {
  const session = await auth();
  if (!session?.user) redirect("/login");

  const role = session.user.role;
  if (role !== "ADMIN" && role !== "STAFF") redirect("/dashboard");

  const tabs = SCHEDULE_TABS.filter((tab) => can(role, tab.permission)).map(({ href, label }) => ({ href, label }));

  return (
    <div className="space-y-6">
      <AcademicSetupTabs tabs={tabs} label="Schedule navigation" />
      <div>{children}</div>
    </div>
  );
}
