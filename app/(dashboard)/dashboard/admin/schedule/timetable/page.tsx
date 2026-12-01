// ============================================
// T108/T109 (004-academic-setup P3b): timetable page (US7; FR-053–FR-058, FR-062, FR-063). ADMIN and STAFF.
// ?session=<id>&level=<id>&shift=<id> opens a level's master grid directly (quickstart P3b).
// ============================================

import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { can } from "@/lib/academic-setup/permissions";
import { getTimetableOptions } from "./actions";
import { TimetableClient } from "./TimetableClient";

export const metadata = {
  title: "Timetable | Schedule",
  description: "Period-wise timetables for each level and shift, with live clash checks, publishing, and teacher and room views",
};

export default async function TimetablePage({
  searchParams,
}: {
  searchParams: Promise<{ session?: string; level?: string; shift?: string }>;
}) {
  const session = await auth();
  if (!session?.user) redirect("/login");
  const role = session.user.role;
  if (!can(role, "timetable.view")) redirect("/dashboard");

  const params = await searchParams;
  const options = await getTimetableOptions();

  let initial = { sessionId: "", levelId: "", shiftId: "" };
  if (options.success) {
    const active = options.data.sessions.find((s) => s.isActive) ?? options.data.sessions[0];
    const sessionId = options.data.sessions.some((s) => String(s.id) === params.session) ? params.session! : active ? String(active.id) : "";
    const levelId = options.data.levels.some((l) => String(l.id) === params.level) ? params.level! : "";
    const shifts = options.data.shifts.filter((s) => s.sessionIds.includes(Number(sessionId)));
    const shiftId = shifts.some((s) => String(s.id) === params.shift) ? params.shift! : shifts.length === 1 ? String(shifts[0].id) : "";
    initial = { sessionId, levelId, shiftId };
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">Timetable</h2>
        <p className="text-muted-foreground">
          Choose a level and a shift to see all its sections by period. A class placed in a period runs every day in the same room; pick
          days only for practicals. Clashes are checked as you go and again when you save. Students and teachers see a section&apos;s
          timetable once it is published.
        </p>
      </div>
      {options.success ? (
        <TimetableClient
          options={options.data}
          initial={initial}
          permissions={{
            canEdit: can(role, "timetable.edit"),
            canPublish: can(role, "timetable.publish"),
            canPrint: can(role, "timetable.print"),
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
