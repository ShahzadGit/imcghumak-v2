// ============================================
// T026 (004-academic-setup): Enrollment confirmation page (US1; FR-010, FR-011, FR-014–FR-016)
// ============================================

import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { can } from "@/lib/academic-setup/permissions";
import { getEnrollmentFilterOptions } from "./actions";
import { EnrollmentClient } from "./EnrollmentClient";

export const metadata = {
  title: "Enrollment | Academic Setup",
  description: "Confirm enrollment of approved applicants",
};

export default async function EnrollmentPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");
  if (!can(session.user.role, "enrollment.list")) redirect("/dashboard");

  const filters = await getEnrollmentFilterOptions();

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">Enrollment</h2>
        <p className="text-muted-foreground">
          Confirm enrollment of approved applicants into their admission session. Students are registered for the
          compulsory courses and their approved electives.
        </p>
      </div>

      {filters.success ? (
        <EnrollmentClient
          filters={filters.data}
          canConfirm={can(session.user.role, "enrollment.confirm")}
          canReverse={can(session.user.role, "enrollment.reverse")}
        />
      ) : (
        <p role="alert" className="text-destructive">
          {filters.error}
        </p>
      )}
    </div>
  );
}
