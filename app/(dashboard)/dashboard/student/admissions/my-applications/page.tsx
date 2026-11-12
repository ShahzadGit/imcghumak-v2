// ============================================
// T061: My Applications Page
// US8: Student Views Application Outcomes
// ============================================

import { redirect } from "next/navigation";
import Link from "next/link";
import { auth } from "@/lib/auth";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { MyApplicationsList } from "@/components/dashboard/student/admissions/MyApplicationsList";
import { listMyApplications } from "../apply/actions";

export const metadata = {
  title: "My Applications | Student Dashboard",
  description: "View your admission application status and outcomes",
};

export default async function MyApplicationsPage() {
  const session = await auth();

  if (!session?.user) {
    redirect("/login");
  }

  if (session.user.role !== "STUDENT") {
    redirect("/dashboard");
  }

  const applicationsResult = await listMyApplications();

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">
            My Applications
          </h2>
          <p className="text-muted-foreground">
            Track the status of your admission applications.
          </p>
        </div>
        <Button variant="outline" asChild>
          <Link href="/dashboard/student/admissions">
            Browse Admissions
          </Link>
        </Button>
      </div>

      <MyApplicationsList
        initialData={
          applicationsResult.success ? applicationsResult.data : undefined
        }
      />
    </div>
  );
}
