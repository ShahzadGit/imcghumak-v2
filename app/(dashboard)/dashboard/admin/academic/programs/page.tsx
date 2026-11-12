// ============================================
// T022: Programs Management Page
// US1: Admin Manages Lookup Data
// ============================================

import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { ProgramList } from "@/components/dashboard/admin/academic/ProgramList";
import { listPrograms } from "./actions";

export const metadata = {
  title: "Programs | Academic Management",
  description: "Manage academic programs - create, edit, and deactivate programs",
};

export default async function ProgramsPage() {
  const session = await auth();

  if (!session?.user) {
    redirect("/login");
  }

  if (session.user.role !== "ADMIN") {
    redirect("/dashboard");
  }

  const initialData = await listPrograms();

  return (
    <div className="space-y-6">
      <ProgramList
        initialData={initialData.success ? initialData.data : undefined}
      />
    </div>
  );
}
