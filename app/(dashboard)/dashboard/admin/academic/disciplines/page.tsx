// ============================================
// T026: Disciplines Management Page
// US1: Admin Manages Lookup Data
// ============================================

import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { DisciplineList } from "@/components/dashboard/admin/academic/DisciplineList";
import { listDisciplines } from "./actions";

export const metadata = {
  title: "Disciplines | Academic Management",
  description: "Manage disciplines and link them to programs with elective limits",
};

export default async function DisciplinesPage() {
  const session = await auth();

  if (!session?.user) {
    redirect("/login");
  }

  if (session.user.role !== "ADMIN") {
    redirect("/dashboard");
  }

  const initialData = await listDisciplines();

  return (
    <div className="space-y-6">
      <DisciplineList
        initialData={initialData.success ? initialData.data : undefined}
      />
    </div>
  );
}
