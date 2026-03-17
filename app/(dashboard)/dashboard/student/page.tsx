// ============================================
// T142+T143: Student Dashboard Page
// Status-based conditional rendering per FR-030
// ============================================

import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import type { StudentStatus } from "@prisma/client";
import {
  ApplicationView,
  AdmittedView,
  AcademicView,
  AlumniView,
  StatusNoticeView,
} from "@/components/dashboard/student";
import { Card, CardContent } from "@/components/ui/card";
import { AlertCircle } from "lucide-react";

export const metadata = {
  title: "Student Dashboard",
  description: "IMCG Humak Student Dashboard",
};

// T143: Server-side data fetcher
async function getStudentWithApplications(userId: string) {
  const student = await prisma.student.findUnique({
    where: { userId },
    select: {
      id: true,
      status: true,
      rollNumber: true,
      class: true,
      section: true,
      session: true,
      admissionDate: true,
      applicationDate: true,
      graduationDate: true,
      admissionApplications: {
        select: {
          id: true,
          appliedClass: true,
          applicationDate: true,
          decisionDate: true,
          status: true,
          documents: true,
          remarks: true,
        },
        orderBy: { applicationDate: "desc" },
      },
    },
  });

  return student;
}

// Render the appropriate view based on student status
function StudentDashboardContent({
  status,
  student,
  userName,
}: {
  status: StudentStatus;
  student: NonNullable<Awaited<ReturnType<typeof getStudentWithApplications>>>;
  userName: string;
}) {
  switch (status) {
    case "APPLICANT":
    case "REJECTED":
      return (
        <ApplicationView
          studentStatus={status}
          applicationDate={student.applicationDate}
          applications={student.admissionApplications}
        />
      );

    case "ADMITTED":
      return (
        <AdmittedView
          admissionDate={student.admissionDate}
          studentName={userName}
        />
      );

    case "ENROLLED":
      return (
        <AcademicView
          studentClass={student.class}
          section={student.section}
          rollNumber={student.rollNumber}
          session={student.session}
        />
      );

    case "GRADUATED":
      return (
        <AlumniView
          graduationDate={student.graduationDate}
          studentClass={student.class}
          rollNumber={student.rollNumber}
          session={student.session}
          studentName={userName}
        />
      );

    case "SUSPENDED":
    case "WITHDRAWN":
    case "EXPELLED":
      return <StatusNoticeView status={status} />;

    default:
      return null;
  }
}

export default async function StudentDashboardPage() {
  const session = await auth();

  if (!session?.user) {
    redirect("/login");
  }

  if (session.user.role !== "STUDENT" && session.user.role !== "ADMIN") {
    redirect("/dashboard");
  }

  const student = await getStudentWithApplications(session.user.id);

  const userName = session.user.name || "Student";

  // Status display names for the header
  const statusDisplayNames: Record<StudentStatus, string> = {
    APPLICANT: "Applicant",
    ADMITTED: "Admitted",
    ENROLLED: "Enrolled",
    SUSPENDED: "Suspended",
    WITHDRAWN: "Withdrawn",
    EXPELLED: "Expelled",
    REJECTED: "Rejected",
    GRADUATED: "Graduated",
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Student Dashboard</h1>
        <p className="text-muted-foreground">
          Welcome back, {userName}.
          {student && (
            <span className="ml-1">
              Status:{" "}
              <span className="font-medium">
                {statusDisplayNames[student.status]}
              </span>
            </span>
          )}
        </p>
      </div>

      {/* Status-based Content */}
      {student ? (
        <StudentDashboardContent
          status={student.status}
          student={student}
          userName={userName}
        />
      ) : (
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-start gap-4">
              <div className="rounded-full bg-muted p-2">
                <AlertCircle className="h-6 w-6 text-muted-foreground" />
              </div>
              <div>
                <h2 className="text-lg font-semibold">
                  Student Record Not Found
                </h2>
                <p className="text-sm text-muted-foreground mt-1">
                  Your student record has not been created yet. Please contact
                  the administration for assistance.
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
