// ============================================
// T043 (004-academic-setup P1): roll-number generation page (US3; FR-025–FR-027, US3-AS8)
// ============================================

import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { can } from "@/lib/academic-setup/permissions";
import { getIntakeOptions } from "../sectioning/actions";
import { RollNumbersClient } from "./RollNumbersClient";

export const metadata = {
  title: "Roll numbers | Academic Setup",
  description: "Generate permanent roll numbers for a locked intake",
};

export default async function RollNumbersPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");
  if (!can(session.user.role, "rollNumber.generate")) redirect("/dashboard");

  const options = await getIntakeOptions();

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">Roll numbers</h2>
        <p className="text-muted-foreground">
          Roll numbers are permanent: they stay with the student for every later session and are never reissued. Serials
          run across the whole discipline intake, and late students get the next serial.
        </p>
      </div>
      {options.success ? (
        <RollNumbersClient options={options.data} />
      ) : (
        <p role="alert" className="text-destructive">
          {options.error}
        </p>
      )}
    </div>
  );
}
