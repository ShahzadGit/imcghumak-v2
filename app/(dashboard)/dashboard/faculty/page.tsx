// ============================================
// T049: Faculty Dashboard Page
// Displays teaching dashboard for faculty members
// ============================================

import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import {
  BookOpen,
  Calendar,
  ClipboardList,
  Users,
  Clock,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { TodayClasses } from "@/components/timetable/TodayClasses";

export const metadata = {
  title: "Faculty Dashboard",
  description: "IMCG Humak Faculty Dashboard - Manage your courses and classes",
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

export default async function FacultyDashboardPage() {
  const session = await auth();

  // Verify user is authenticated
  if (!session?.user) {
    redirect("/login");
  }

  // Verify user has faculty or admin role
  if (session.user.role !== "FACULTY" && session.user.role !== "ADMIN") {
    redirect("/dashboard");
  }

  // TODO: Fetch actual data from database
  const stats = {
    assignedCourses: 0,
    totalStudents: 0,
    classesToday: 0,
    pendingAttendance: 0,
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Faculty Dashboard</h1>
        <p className="text-muted-foreground">
          Welcome back, {session.user.name || "Professor"}.
        </p>
      </div>

      {/* Stats Grid */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Assigned Courses"
          value={stats.assignedCourses}
          description="Courses you teach"
          icon={<BookOpen className="h-4 w-4" />}
        />
        <StatCard
          title="Total Students"
          value={stats.totalStudents}
          description="Across all courses"
          icon={<Users className="h-4 w-4" />}
        />
        <StatCard
          title="Classes Today"
          value={stats.classesToday}
          description="Scheduled for today"
          icon={<Clock className="h-4 w-4" />}
        />
        <StatCard
          title="Pending Attendance"
          value={stats.pendingAttendance}
          description="Classes to mark"
          icon={<ClipboardList className="h-4 w-4" />}
        />
      </div>

      {/* Quick Actions */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <BookOpen className="h-5 w-5" />
              My Courses
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground mb-4">
              View and manage your assigned courses, course materials, and
              student lists.
            </p>
            <a
              href="/dashboard/faculty/courses"
              className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2"
            >
              View Courses
            </a>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ClipboardList className="h-5 w-5" />
              Attendance
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground mb-4">
              Mark attendance for your classes and view attendance history.
            </p>
            <a
              href="/dashboard/faculty/attendance"
              className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2"
            >
              Mark Attendance
            </a>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Calendar className="h-5 w-5" />
              Schedule
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground mb-4">
              View your class schedule and upcoming academic events.
            </p>
            <a
              href="/dashboard/faculty/timetable"
              className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2"
            >
              View my timetable
            </a>
          </CardContent>
        </Card>
      </div>

      {/* Today's Schedule */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Clock className="h-5 w-5" />
            Today&apos;s Schedule
          </CardTitle>
        </CardHeader>
        <CardContent>
          {/* 004 P3 T086: published classes for today; admins viewing this page have no timetable */}
          {session.user.role === "FACULTY" ? (
            <TodayClasses href="/dashboard/faculty/timetable" />
          ) : (
            <p className="py-8 text-center text-muted-foreground">No classes scheduled for today.</p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
