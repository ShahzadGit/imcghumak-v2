// ============================================
// T058: Application Form Page
// US4: Submit Application
// ============================================

import { redirect, notFound } from "next/navigation";
import Link from "next/link";
import { auth } from "@/lib/auth";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ApplicationForm } from "@/components/dashboard/student/admissions/ApplicationForm";
import {
  getWindowForApplication,
  getStudentProfileSummary,
} from "../actions";

export const metadata = {
  title: "Apply | Student Dashboard",
  description: "Submit your admission application",
};

interface ApplicationFormPageProps {
  params: Promise<{ windowId: string }>;
}

export default async function ApplicationFormPage({
  params,
}: ApplicationFormPageProps) {
  const session = await auth();

  if (!session?.user) {
    redirect("/login");
  }

  if (session.user.role !== "STUDENT") {
    redirect("/dashboard");
  }

  const { windowId } = await params;
  const windowIdNum = parseInt(windowId, 10);

  if (isNaN(windowIdNum) || windowIdNum <= 0) {
    notFound();
  }

  const [windowResult, profileResult] = await Promise.all([
    getWindowForApplication(windowIdNum),
    getStudentProfileSummary(),
  ]);

  if (!windowResult.success) {
    return (
      <div className="space-y-6">
        <Button variant="ghost" size="sm" asChild>
          <Link href="/dashboard/student/admissions">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to Admissions
          </Link>
        </Button>
        <div className="text-center py-12">
          <h3 className="text-lg font-semibold">Cannot Apply</h3>
          <p className="mt-2 text-sm text-muted-foreground">
            {windowResult.error}
          </p>
        </div>
      </div>
    );
  }

  if (!profileResult.success) {
    redirect("/dashboard/student/profile");
  }

  if (!profileResult.data.isComplete) {
    redirect("/dashboard/student/profile");
  }

  return (
    <div className="space-y-6">
      <Button variant="ghost" size="sm" asChild>
        <Link href="/dashboard/student/admissions">
          <ArrowLeft className="mr-2 h-4 w-4" />
          Back to Admissions
        </Link>
      </Button>

      <div>
        <h2 className="text-2xl font-bold tracking-tight">
          Apply: {windowResult.data.program.name} —{" "}
          {windowResult.data.discipline.name}
        </h2>
        <p className="text-muted-foreground">
          Review your information and select courses to submit your application.
        </p>
      </div>

      <ApplicationForm
        windowDetail={windowResult.data}
        profileSummary={profileResult.data}
      />
    </div>
  );
}
