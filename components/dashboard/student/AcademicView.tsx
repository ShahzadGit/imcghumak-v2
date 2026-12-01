// ============================================
// T139: AcademicView Component
// Displays academic dashboard for ENROLLED students
// ============================================

import {
  BookOpen,
  Calendar,
  GraduationCap,
  Clock,
  TrendingUp,
  FileText,
  Users,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

interface AcademicViewProps {
  studentClass: string | null;
  section: string | null;
  rollNumber: string | null;
  session: string | null;
  /** 004 P3 T086: today's published classes (rendered by the page, a server component) */
  timetable?: React.ReactNode;
}

function EmptyState({ icon: Icon, message }: { icon: React.ElementType; message: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-8 text-muted-foreground">
      <Icon className="h-8 w-8 mb-2 opacity-50" aria-hidden="true" />
      <p className="text-sm">{message}</p>
      <p className="text-xs mt-1">Coming soon</p>
    </div>
  );
}

export function AcademicView({
  studentClass,
  section,
  rollNumber,
  session,
  timetable,
}: AcademicViewProps) {
  return (
    <div className="space-y-6">
      {/* Student Info Bar */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex flex-wrap items-center gap-3">
            {studentClass && (
              <Badge variant="outline" className="text-sm">
                Class: {studentClass}
              </Badge>
            )}
            {section && (
              <Badge variant="outline" className="text-sm">
                Section: {section}
              </Badge>
            )}
            {rollNumber && (
              <Badge variant="outline" className="text-sm">
                Roll #: {rollNumber}
              </Badge>
            )}
            {session && (
              <Badge variant="outline" className="text-sm">
                Session: {session}
              </Badge>
            )}
            {!studentClass && !section && !rollNumber && !session && (
              <p className="text-sm text-muted-foreground">
                Class and section details will be updated by administration.
              </p>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Stats Grid */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Courses</CardTitle>
            <BookOpen className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">—</div>
            <p className="text-xs text-muted-foreground">Enrolled courses</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Attendance</CardTitle>
            <TrendingUp className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">—</div>
            <p className="text-xs text-muted-foreground">Overall rate</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Today</CardTitle>
            <Clock className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">—</div>
            <p className="text-xs text-muted-foreground">Classes today</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Assignments</CardTitle>
            <FileText className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">—</div>
            <p className="text-xs text-muted-foreground">Pending</p>
          </CardContent>
        </Card>
      </div>

      {/* Academic Sections */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <BookOpen className="h-5 w-5" aria-hidden="true" />
              Registered Courses
            </CardTitle>
          </CardHeader>
          <CardContent>
            <EmptyState icon={BookOpen} message="No courses registered yet." />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Users className="h-5 w-5" aria-hidden="true" />
              Attendance
            </CardTitle>
          </CardHeader>
          <CardContent>
            <EmptyState icon={Users} message="Attendance records not available." />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <GraduationCap className="h-5 w-5" aria-hidden="true" />
              Results
            </CardTitle>
          </CardHeader>
          <CardContent>
            <EmptyState icon={GraduationCap} message="No results available yet." />
          </CardContent>
        </Card>
      </div>

      {/* Timetable */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Calendar className="h-5 w-5" aria-hidden="true" />
            Timetable
          </CardTitle>
        </CardHeader>
        <CardContent>
          {timetable ?? <EmptyState icon={Calendar} message="Timetable not available yet." />}
        </CardContent>
      </Card>
    </div>
  );
}
