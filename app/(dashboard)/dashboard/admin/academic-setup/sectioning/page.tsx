// ============================================
// T040 (004-academic-setup P1): sectioning page (US2; FR-020–FR-024, FR-023a)
// ============================================

import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { can } from "@/lib/academic-setup/permissions";
import { getIntakeOptions } from "./actions";
import { SectioningBoard } from "./SectioningBoard";

export const metadata = {
  title: "Sectioning | Academic Setup",
  description: "Assign enrolled students to sections by elective combination",
};

export default async function SectioningPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");
  if (!can(session.user.role, "sectioning.manage")) redirect("/dashboard");

  const options = await getIntakeOptions();

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">Sectioning</h2>
        <p className="text-muted-foreground">
          Group enrolled students into sections by elective combination. Section names are unique across the college.
        </p>
      </div>
      {options.success ? (
        <SectioningBoard
          options={options.data}
          canLock={can(session.user.role, "sectioning.lock")}
          canManagePending={can(session.user.role, "pending.manage")}
        />
      ) : (
        <p role="alert" className="text-destructive">
          {options.error}
        </p>
      )}
    </div>
  );
}
