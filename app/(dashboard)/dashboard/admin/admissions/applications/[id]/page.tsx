// ============================================
// T067: Application Detail Page
// US5: Admin views full application detail
// ============================================

import { redirect, notFound } from "next/navigation";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { auth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { getApplicationDetail } from "../actions";
import { ApplicationDetail } from "@/components/dashboard/admin/admissions/ApplicationDetail";

export const metadata = {
  title: "Application Detail | Admin",
};

export default async function ApplicationDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await auth();
  if (!session?.user || (session.user.role !== "ADMIN" && session.user.role !== "STAFF")) {
    redirect("/dashboard");
  }

  const { id } = await params;
  const result = await getApplicationDetail(id);

  if (!result.success) {
    notFound();
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="sm" asChild>
          <Link href="/dashboard/admin/admissions/applications">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to Applications
          </Link>
        </Button>
      </div>

      <ApplicationDetail application={result.data} />
    </div>
  );
}
