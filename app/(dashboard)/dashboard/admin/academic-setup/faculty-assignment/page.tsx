// ============================================
// T056 (004-academic-setup P2): teacher assignment page (US5; FR-040–FR-045, FR-057, SC-004)
// ADMIN edits; STAFF sees the grid, history and load read-only (and may set course targets, FR-057).
// ============================================

import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { can } from "@/lib/academic-setup/permissions";
import { getAssignmentOptions } from "./actions";
import { FacultyAssignmentClient } from "./FacultyAssignmentClient";

export const metadata = {
  title: "Teacher assignment | Academic Setup",
  description: "Assign teachers to course-sections and combined classes",
};

export default async function FacultyAssignmentPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");
  const role = session.user.role;
  if (!can(role, "assignment.view")) redirect("/dashboard");

  const options = await getAssignmentOptions();
  const canEdit = can(role, "assignment.edit");

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">Teacher assignment</h2>
        <p className="text-muted-foreground">
          Each course-section has one active teacher. Reassigning keeps the earlier teacher in the history. A combined
          class teaches one course to several sections together with one teacher.
          {!canEdit && " Only an administrator can change assignments."}
        </p>
      </div>
      {options.success ? (
        <FacultyAssignmentClient
          options={options.data}
          permissions={{
            canEdit,
            canManageCombined: can(role, "combinedClass.manage"),
            canEditSettings: can(role, "settings.edit"),
            canEditTargets: can(role, "courseTargets.edit"),
          }}
        />
      ) : (
        <p role="alert" className="text-destructive">
          {options.error}
        </p>
      )}
    </div>
  );
}
