// ============================================
// T052: Parent Dashboard Page
// Displays children's academic progress for parents
// ============================================

import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import {
  UsersRound,
  TrendingUp,
  Calendar,
  Bell,
  GraduationCap,
  User,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata = {
  title: "Parent Dashboard",
  description: "IMCG Humak Parent Dashboard - Monitor your children's progress",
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

export default async function ParentDashboardPage() {
  const session = await auth();

  // Verify user is authenticated
  if (!session?.user) {
    redirect("/login");
  }

  // Verify user has parent or admin role
  if (session.user.role !== "PARENT" && session.user.role !== "ADMIN") {
    redirect("/dashboard");
  }

  // TODO: Fetch actual data from database
  const stats = {
    children: 0,
    averageAttendance: "0%",
    upcomingEvents: 0,
    newNotifications: 0,
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Parent Dashboard</h1>
        <p className="text-muted-foreground">
          Welcome back, {session.user.name || "Parent"}.
        </p>
      </div>

      {/* Stats Grid */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Children"
          value={stats.children}
          description="Enrolled students"
          icon={<UsersRound className="h-4 w-4" />}
        />
        <StatCard
          title="Avg. Attendance"
          value={stats.averageAttendance}
          description="Combined attendance"
          icon={<TrendingUp className="h-4 w-4" />}
        />
        <StatCard
          title="Upcoming Events"
          value={stats.upcomingEvents}
          description="School events"
          icon={<Calendar className="h-4 w-4" />}
        />
        <StatCard
          title="Notifications"
          value={stats.newNotifications}
          description="New updates"
          icon={<Bell className="h-4 w-4" />}
        />
      </div>

      {/* Quick Actions */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <UsersRound className="h-5 w-5" />
              My Children
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground mb-4">
              View your children&apos;s profiles, attendance, and academic
              information.
            </p>
            <a
              href="/dashboard/parent/children"
              className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2"
            >
              View Children
            </a>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <GraduationCap className="h-5 w-5" />
              Academic Progress
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground mb-4">
              View grades, results, and academic performance reports.
            </p>
            <a
              href="/dashboard/parent/progress"
              className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2"
            >
              View Progress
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
              Update your contact information and notification preferences.
            </p>
            <a
              href="/dashboard/parent/profile"
              className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2"
            >
              View Profile
            </a>
          </CardContent>
        </Card>
      </div>

      {/* Children Overview */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <UsersRound className="h-5 w-5" />
            Children Overview
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-center py-8 text-muted-foreground">
            <p>No children linked to your account yet.</p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
