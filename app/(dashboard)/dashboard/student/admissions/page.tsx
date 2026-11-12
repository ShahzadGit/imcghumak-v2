// ============================================
// T054: Student Admissions Page
// US3: Browse Open Admissions
// ============================================

import { redirect } from "next/navigation";
import Link from "next/link";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { AlertCircle } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { OpenAdmissionsList } from "@/components/dashboard/student/admissions/OpenAdmissionsList";
import { listOpenAdmissions } from "./apply/actions";

export const metadata = {
  title: "Admissions | Student Dashboard",
  description: "Browse open admission windows and apply",
};

export default async function StudentAdmissionsPage() {
  const session = await auth();

  if (!session?.user) {
    redirect("/login");
  }

  if (session.user.role !== "STUDENT") {
    redirect("/dashboard");
  }

  // Get student profile for completeness check
  const student = await prisma.student.findUnique({
    where: { userId: session.user.id },
    select: {
      fullName: true,
      cnic: true,
      contact: true,
      dob: true,
      gender: true,
      guardianName: true,
      guardianContact: true,
      _count: { select: { academicRecords: true } },
    },
  });

  if (!student) {
    redirect("/dashboard/student");
  }

  const profileComplete =
    !!student.fullName &&
    !!student.cnic &&
    !!student.contact &&
    !!student.dob &&
    !!student.gender &&
    !!student.guardianName &&
    !!student.guardianContact &&
    student._count.academicRecords > 0;

  const admissionsResult = await listOpenAdmissions();

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">
            Open Admissions
          </h2>
          <p className="text-muted-foreground">
            Browse available admission windows and submit your applications.
          </p>
        </div>
        <Button variant="outline" asChild>
          <Link href="/dashboard/student/admissions/my-applications">
            My Applications
          </Link>
        </Button>
      </div>

      {!profileComplete && (
        <Alert>
          <AlertCircle className="h-4 w-4" />
          <AlertDescription className="flex items-center justify-between">
            <span>
              Your profile is incomplete. Please complete it before applying.
            </span>
            <Button variant="link" size="sm" asChild className="p-0 h-auto">
              <Link href="/dashboard/student/profile">
                Complete Profile
              </Link>
            </Button>
          </AlertDescription>
        </Alert>
      )}

      <OpenAdmissionsList
        initialData={
          admissionsResult.success ? admissionsResult.data : undefined
        }
        profileComplete={profileComplete}
      />
    </div>
  );
}
