// ============================================
// T013 (004-academic-setup): Academic Setup layout
// Server guard (ADMIN, STAFF) + tab bar filtered by permission (Art. VI 6.8).
// Pages render their own headings.
// ============================================

import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { can } from "@/lib/academic-setup/permissions";
import { ACADEMIC_SETUP_TABS } from "@/lib/academic-setup/tabs";
import { AcademicSetupTabs } from "./AcademicSetupTabs";

export default async function AcademicSetupLayout({ children }: { children: React.ReactNode }) {
  const session = await auth();
  if (!session?.user) redirect("/login");

  const role = session.user.role;
  if (role !== "ADMIN" && role !== "STAFF") redirect("/dashboard");

  const tabs = ACADEMIC_SETUP_TABS.filter((tab) => can(role, tab.permission)).map(({ href, label }) => ({
    href,
    label,
  }));

  return (
    <div className="space-y-6">
      <AcademicSetupTabs tabs={tabs} />
      <div>{children}</div>
    </div>
  );
}
