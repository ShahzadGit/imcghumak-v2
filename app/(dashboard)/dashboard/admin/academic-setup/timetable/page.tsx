// ============================================
// T078/T080 (004-academic-setup P3): timetable page (US7; FR-053–FR-058, FR-062). ADMIN and STAFF.
// ?section=<id or name>&session=<id> opens a section directly (quickstart P3).
// ============================================

import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { can } from "@/lib/academic-setup/permissions";
import { getTimetableOptions } from "./actions";
import { TimetableClient } from "./TimetableClient";

export const metadata = {
  title: "Timetable | Academic Setup",
  description: "Section timetables with live clash checks, publishing, and teacher and room views",
};

export default async function TimetablePage({
  searchParams,
}: {
  searchParams: Promise<{ section?: string; session?: string }>;
}) {
  const session = await auth();
  if (!session?.user) redirect("/login");
  const role = session.user.role;
  if (!can(role, "timetable.view")) redirect("/dashboard");

  const params = await searchParams;
  const options = await getTimetableOptions();

  let initial = { sessionId: "", sectionId: "" };
  if (options.success) {
    const active = options.data.sessions.find((s) => s.isActive) ?? options.data.sessions[0];
    const sessionId = options.data.sessions.some((s) => String(s.id) === params.session) ? params.session! : active ? String(active.id) : "";
    const wanted = params.section?.trim().toLowerCase();
    const section = wanted
      ? options.data.sections.find((s) => String(s.id) === wanted || s.name.toLowerCase() === wanted)
      : undefined;
    initial = { sessionId, sectionId: section ? String(section.id) : "" };
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">Timetable</h2>
        <p className="text-muted-foreground">
          Place each class in a period and a room. Clashes are checked as you go and again when you save. Students and
          teachers see a section&apos;s timetable once it is published.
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
