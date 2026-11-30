// ============================================
// T047 (004-academic-setup P1): roll-number formats page (US4; FR-028–FR-030)
// ADMIN edits; STAFF sees a read-only list.
// ============================================

import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { can } from "@/lib/academic-setup/permissions";
import { listRollNumberFormats } from "./actions";
import { FormatsClient } from "./FormatsClient";

export const metadata = {
  title: "Roll-number formats | Academic Setup",
  description: "Roll-number format for each program",
};

export default async function RollNumberFormatsPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");
  if (!can(session.user.role, "rollNumberFormat.view")) redirect("/dashboard");

  const formats = await listRollNumberFormats();
  const canEdit = can(session.user.role, "rollNumberFormat.edit");

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">Roll-number formats</h2>
        <p className="text-muted-foreground">
          Each program builds roll numbers from the admission year, program code, discipline code and a serial. A format
          is refused if it could produce the same number as another program&apos;s. Changing a format never changes
          numbers already issued.
          {!canEdit && " Only an administrator can change formats."}
        </p>
      </div>
      {formats.success ? (
        <FormatsClient initial={formats.data} canEdit={canEdit} />
      ) : (
        <p role="alert" className="text-destructive">
          {formats.error}
        </p>
      )}
    </div>
  );
}
