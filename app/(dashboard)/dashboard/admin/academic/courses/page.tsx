// ============================================
// T031: Courses Management Page
// US1: Admin Manages Lookup Data
// ============================================

import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { CourseList } from "@/components/dashboard/admin/academic/CourseList";
import { listCourses } from "./actions";
import { listPrograms } from "../programs/actions";
import { listDisciplines } from "../disciplines/actions";

export const metadata = {
  title: "Courses | Academic Management",
  description: "Manage courses with discipline linking and compulsory/elective designation",
};

export default async function CoursesPage() {
  const session = await auth();

  if (!session?.user) {
    redirect("/login");
  }

  if (session.user.role !== "ADMIN") {
    redirect("/dashboard");
  }

  // Fetch all data in parallel for course form dropdowns
  const [coursesResult, programsResult, disciplinesResult] = await Promise.all([
    listCourses(),
    listPrograms(),
    listDisciplines(),
  ]);

  return (
    <div className="space-y-6">
      <CourseList
        initialData={coursesResult.success ? coursesResult.data : undefined}
        programs={programsResult.success ? programsResult.data : []}
        disciplines={disciplinesResult.success ? disciplinesResult.data : []}
      />
    </div>
  );
}
