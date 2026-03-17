// ============================================
// T046: Dashboard Layout
// Following /nextjs-layout-builder patterns
// Composes sidebar and header with main content
// ============================================

import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { DashboardSidebar } from "@/components/dashboard/DashboardSidebar";
import { DashboardHeader } from "@/components/dashboard/DashboardHeader";

export const metadata = {
  title: {
    default: "Dashboard",
    template: "%s | IMCG Humak",
  },
  description: "IMCG Humak Dashboard - Manage your academic activities",
};

interface DashboardLayoutProps {
  children: React.ReactNode;
}

export default async function DashboardLayout({
  children,
}: DashboardLayoutProps) {
  // Get the current session
  const session = await auth();

  // Redirect to login if not authenticated
  if (!session?.user) {
    redirect("/login");
  }

  const { user } = session;

  // T146: Fetch student status for navigation filtering
  let studentStatus = null;
  if (user.role === "STUDENT") {
    const student = await prisma.student.findUnique({
      where: { userId: user.id },
      select: { status: true },
    });
    studentStatus = student?.status ?? null;
  }

  return (
    <div className="flex h-screen overflow-hidden bg-muted/40">
      {/* Desktop Sidebar */}
      <DashboardSidebar role={user.role} studentStatus={studentStatus} />

      {/* Main Content Area */}
      <div className="flex flex-1 flex-col overflow-hidden">
        {/* Header */}
        <DashboardHeader
          role={user.role}
          userName={user.name}
          userEmail={user.email}
          userImage={user.image}
          studentStatus={studentStatus}
        />

        {/* Main Content */}
        <main className="flex-1 overflow-y-auto p-4 md:p-6">
          {children}
        </main>
      </div>
    </div>
  );
}
