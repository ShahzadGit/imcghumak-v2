// ============================================
// T051: Staff Dashboard Page
// Displays work dashboard for staff members
// ============================================

import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import {
  ClipboardList,
  CheckCircle2,
  Clock,
  AlertCircle,
  Calendar,
  User,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata = {
  title: "Staff Dashboard",
  description: "IMCG Humak Staff Dashboard - Manage your tasks and work",
};

// Stat card component
interface StatCardProps {
  title: string;
  value: string | number;
  description?: string;
  icon: React.ReactNode;
}

function StatCard({ title, value, description, icon }: StatCardProps) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium">{title}</CardTitle>
        <div className="h-4 w-4 text-muted-foreground">{icon}</div>
      </CardHeader>
      <CardContent>
        <div className="text-2xl font-bold">{value}</div>
        {description && (
          <p className="text-xs text-muted-foreground">{description}</p>
        )}
      </CardContent>
    </Card>
  );
}

export default async function StaffDashboardPage() {
  const session = await auth();

  // Verify user is authenticated
  if (!session?.user) {
    redirect("/login");
  }

  // Verify user has staff or admin role
  if (session.user.role !== "STAFF" && session.user.role !== "ADMIN") {
    redirect("/dashboard");
  }

  // TODO: Fetch actual data from database
  const stats = {
    pendingTasks: 0,
    completedTasks: 0,
    urgentTasks: 0,
    totalTasks: 0,
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Staff Dashboard</h1>
        <p className="text-muted-foreground">
          Welcome back, {session.user.name || "Staff Member"}. Here&apos;s your
          work overview.
        </p>
      </div>

      {/* Stats Grid */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Pending Tasks"
          value={stats.pendingTasks}
          description="Tasks awaiting action"
          icon={<Clock className="h-4 w-4" />}
        />
        <StatCard
          title="Completed Tasks"
          value={stats.completedTasks}
          description="Tasks done this month"
          icon={<CheckCircle2 className="h-4 w-4" />}
        />
        <StatCard
          title="Urgent Tasks"
          value={stats.urgentTasks}
          description="High priority items"
          icon={<AlertCircle className="h-4 w-4" />}
        />
        <StatCard
          title="Total Tasks"
          value={stats.totalTasks}
          description="All assigned tasks"
          icon={<ClipboardList className="h-4 w-4" />}
        />
      </div>

      {/* Quick Actions */}
      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ClipboardList className="h-5 w-5" />
              My Tasks
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground mb-4">
              View and manage your assigned tasks, update status, and track
              progress.
            </p>
            <a
              href="/dashboard/staff/tasks"
              className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2"
            >
              View Tasks
            </a>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <User className="h-5 w-5" />
              Profile
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground mb-4">
              Update your profile information and account settings.
            </p>
            <a
              href="/dashboard/staff/profile"
              className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2"
            >
              View Profile
            </a>
          </CardContent>
        </Card>
      </div>

      {/* Recent Tasks */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Calendar className="h-5 w-5" />
            Recent Tasks
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-center py-8 text-muted-foreground">
            <p>No tasks assigned yet.</p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
