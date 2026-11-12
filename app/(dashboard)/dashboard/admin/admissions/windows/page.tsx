// ============================================
// T050: Admission Windows List Page
// US2: Admin Opens Admission Window
// ============================================

import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { WindowList } from "@/components/dashboard/admin/admissions/WindowList";
import { listWindows } from "./actions";

export const metadata = {
  title: "Admission Windows | Admissions Management",
  description: "Manage admission windows - create, open, close, and cancel windows",
};

export default async function AdmissionWindowsPage() {
  const session = await auth();

  if (!session?.user) {
    redirect("/login");
  }

  if (session.user.role !== "ADMIN") {
    redirect("/dashboard");
  }

  // Fetch initial data: windows + dropdown options (disciplines loaded dynamically per program)
  const [windowsResult, programs, sessions] = await Promise.all([
    listWindows(),
    prisma.program.findMany({
      where: { isActive: true },
      select: { id: true, name: true, code: true },
      orderBy: { name: "asc" },
    }),
    prisma.academicSession.findMany({
      select: { id: true, name: true },
      orderBy: { startDate: "desc" },
    }),
  ]);

  return (
    <div className="space-y-6">
      <WindowList
        initialData={windowsResult.success ? windowsResult.data : undefined}
        programs={programs}
        sessions={sessions}
      />
    </div>
  );
}
