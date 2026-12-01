// ============================================
// T084, T112 (004-academic-setup P3b): faculty "My timetable" (US8; FR-060)
// PUBLISHED entries of the classes the teacher holds an ACTIVE assignment for, in the active session.
// ============================================

import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { PeriodGrid } from "@/components/timetable/PeriodGrid";
import { getMyTimetable } from "@/lib/timetable/my-timetable";

export const metadata = {
  title: "My timetable | Faculty",
  description: "Your published weekly teaching timetable",
};

export default async function FacultyTimetablePage() {
  const session = await auth();
  if (!session?.user) redirect("/login");
  if (session.user.role !== "FACULTY") redirect("/dashboard");

  const res = await getMyTimetable();
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">My timetable</h1>
        <p className="text-muted-foreground">Your published classes this session, by period: one row per section (a combined class is one row), with periods per week and your total. Days are shown only for classes that do not run every day.</p>
      </div>
      {!res.success ? (
        <p role="alert" className="text-destructive">
          {res.error}
        </p>
      ) : res.data.grid ? (
        <PeriodGrid grid={res.data.grid} hide={{ teacher: true }} />
      ) : (
        <p className="rounded-md border p-6 text-center text-muted-foreground">{res.data.message}</p>
      )}
    </div>
  );
}
