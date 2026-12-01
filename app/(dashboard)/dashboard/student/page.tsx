// ============================================
// T142+T143: Student Dashboard Page
// Status-based conditional rendering per FR-030
// ============================================

import { redirect } from "next/navigation";
import Link from "next/link";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { TodayClasses } from "@/components/timetable/TodayClasses";
import type { StudentStatus } from "@prisma/client";
import {
  ApplicationView,
  AdmittedView,
  AcademicView,
  AlumniView,
  StatusNoticeView,
} from "@/components/dashboard/student";
import { Card, CardContent } from "@/components/ui/card";
import { AlertCircle, Clock } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { ClaimProfileCard } from "@/components/dashboard/student/ClaimProfileCard";
import { getClaimStatus } from "./claim/actions";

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
      admissionDate: true,
      graduationDate: true,
      // T086: fields for profile-completion check (mirrors profile/actions.ts computeTabCompletion)
      fullName: true,
      dob: true,
      gender: true,
      cnic: true,
      contact: true,
      guardianName: true,
      guardianContact: true,
      _count: { select: { academicRecords: true } },
      admissionApplications: {
        select: {
          id: true,
          preferenceOrder: true,
          applicationDate: true,
          decisionDate: true,
          status: true,
          source: true,
          documents: true,
          remarks: true,
          admissionWindow: {
            select: {
              sessionId: true,
              program: { select: { name: true, code: true } },
              discipline: { select: { name: true, code: true } },
              session: { select: { name: true } },
            },
          },
          // T085: course selections with program level (class) for display
          courseSelections: {
            select: {
              id: true,
              isCompulsory: true,
              course: {
                select: {
                  name: true,
                  code: true,
                  programLevel: { select: { label: true } },
                },
              },
            },
            orderBy: [{ isCompulsory: "desc" }, { course: { name: "asc" } }],
          },
        },
        orderBy: { preferenceOrder: "asc" },
      },
      enrollments: {
        where: { status: "ACTIVE" },
        select: {
          rollNumber: true,
          section: { select: { name: true } },
          session: { select: { name: true } },
          programLevel: { select: { label: true, program: { select: { name: true } } } },
        },
        orderBy: { enrolledAt: "desc" },
        take: 1,
      },
    },
  });

  return student;
}

// T086: Same completeness rule as profile/actions.ts and admissions/page.tsx
function isStudentProfileComplete(
  student: NonNullable<Awaited<ReturnType<typeof getStudentWithApplications>>>
): boolean {
  return (
    !!student.fullName &&
    !!student.dob &&
    !!student.gender &&
    !!student.cnic &&
    !!student.contact &&
    !!student.guardianName &&
    !!student.guardianContact &&
    student._count.academicRecords > 0
  );
}

// T086: Banner linking to profile page when profile is incomplete
function IncompleteProfileBanner() {
  return (
    <Alert className="border-amber-200 bg-amber-50 dark:border-amber-800 dark:bg-amber-950">
      <AlertCircle className="h-4 w-4 text-amber-600" aria-hidden="true" />
      <AlertDescription className="flex flex-wrap items-center justify-between gap-2 text-amber-800 dark:text-amber-300">
        <span>
          Your profile is incomplete. Complete your personal, contact, guardian,
          and academic details before applying for admission.
        </span>
        <Link
          href="/dashboard/student/profile"
          className="font-medium underline underline-offset-4 hover:no-underline"
        >
          Complete Profile
        </Link>
      </AlertDescription>
    </Alert>
  );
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
  // Derive enrollment-based fields from the active enrollment (if any)
  const activeEnrollment = student.enrollments[0] ?? null;
  const rollNumber = activeEnrollment?.rollNumber ?? null;
  const studentClass = activeEnrollment?.programLevel
    ? `${activeEnrollment.programLevel.program?.name ?? ""} ${activeEnrollment.programLevel.label}`.trim()
    : null;
  const section = activeEnrollment?.section?.name ?? null;
  const session = activeEnrollment?.session?.name ?? null;

  // applicationDate comes from the most recent admission application
  const applicationDate = student.admissionApplications[0]?.applicationDate ?? null;

  switch (status) {
    case "APPLICANT":
    case "REJECTED":
      return (
        <ApplicationView
          studentStatus={status}
          applicationDate={applicationDate}
          applications={student.admissionApplications}
          profileComplete={isStudentProfileComplete(student)}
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
          studentClass={studentClass}
          section={section}
          rollNumber={rollNumber}
          session={session}
          timetable={<TodayClasses href="/dashboard/student/timetable" />}
        />
      );

    case "GRADUATED":
      return (
        <AlumniView
          graduationDate={student.graduationDate}
          studentClass={studentClass}
          rollNumber={rollNumber}
          session={session}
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

// Shown when user has no Student record — includes claim flow
async function NoStudentRecordView({ userId }: { userId: string }) {
  const claimResult = await getClaimStatus();
  const claimStatus = claimResult.success
    ? claimResult.data
    : { hasPendingClaim: false, hasStudentRecord: false };

  return (
    <div className="space-y-4">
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
                Your student record has not been created yet. If the administration
                has already created your profile, you can claim it below.
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      <ClaimProfileCard claimStatus={claimStatus} />
    </div>
  );
}

// Banner shown when student has a pending profile claim
async function PendingClaimBanner() {
  const claimResult = await getClaimStatus();
  if (!claimResult.success) return null;

  const { hasPendingClaim, claim } = claimResult.data;
  if (!hasPendingClaim || !claim) return null;

  return (
    <Alert className="border-yellow-200 bg-yellow-50">
      <Clock className="h-4 w-4 text-yellow-600" />
      <AlertDescription className="text-yellow-800">
        Your profile claim for <strong>{claim.targetStudentName}</strong>
        {claim.targetStudentCnic && <> (CNIC: {claim.targetStudentCnic})</>}
        {" "}is <strong>pending admin review</strong>. You will be notified once it is processed.
      </AlertDescription>
    </Alert>
  );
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

      {/* Pending claim notification */}
      <PendingClaimBanner />

      {/* T086: Profile-completion banner (only while profile is editable) */}
      {student?.status === "APPLICANT" && !isStudentProfileComplete(student) && (
        <IncompleteProfileBanner />
      )}

      {/* Status-based Content */}
      {student ? (
        <StudentDashboardContent
          status={student.status}
          student={student}
          userName={userName}
        />
      ) : (
        <NoStudentRecordView userId={session.user.id} />
      )}
    </div>
  );
}
