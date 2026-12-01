// ============================================
// T071 (004-academic-setup P3): periods and shifts page (US6; FR-050, FR-051). ADMIN and STAFF.
// ============================================

import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { can } from "@/lib/academic-setup/permissions";
import { getPeriodsData } from "./actions";
import { PeriodsClient } from "./PeriodsClient";

export const metadata = {
  title: "Periods and shifts | Academic Setup",
  description: "Period sets, shifts and which shift each program and section follows",
};

export default async function PeriodsPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");
  if (!can(session.user.role, "periods.manage")) redirect("/dashboard");

  const data = await getPeriodsData();
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">Periods and shifts</h2>
        <p className="text-muted-foreground">
          A period set lists the day&apos;s periods and breaks. Each shift uses one period set per session; a section
          follows its own shift, or its program&apos;s default shift.
        </p>
      </div>
      {data.success ? (
        <PeriodsClient data={data.data} />
      ) : (
        <p role="alert" className="text-destructive">
          {data.error}
        </p>
      )}
    </div>
  );
}
