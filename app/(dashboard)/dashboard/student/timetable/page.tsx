// ============================================
// T085 (004-academic-setup P3): student "My timetable" (US8; FR-060, FR-061)
// ENROLLED students only: their section's compulsory classes plus their own electives, PUBLISHED only.
// ============================================

import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { WeekGrid } from "@/components/timetable/WeekGrid";
import { getMyTimetable } from "@/lib/timetable/my-timetable";

export const metadata = {
  title: "My timetable | Student",
  description: "Your published weekly class timetable",
};

export default async function StudentTimetablePage() {
  const session = await auth();
  if (!session?.user) redirect("/login");
  if (session.user.role !== "STUDENT") redirect("/dashboard");

  const res = await getMyTimetable();
  if (!res.success && res.code === "FORBIDDEN") {
    return (
      <div className="space-y-2">
        <h1 className="text-2xl font-bold tracking-tight">My timetable</h1>
        <p role="alert">Your timetable is available once you are enrolled.</p>
      </div>
    );
  }
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">My timetable</h1>
        <p className="text-muted-foreground">Your published classes this session.</p>
      </div>
      {!res.success ? (
        <p role="alert" className="text-destructive">
          {res.error}
        </p>
      ) : res.data.grid ? (
        <WeekGrid grid={res.data.grid} />
      ) : (
        <p className="rounded-md border p-6 text-center text-muted-foreground">{res.data.message}</p>
      )}
    </div>
  );
}
