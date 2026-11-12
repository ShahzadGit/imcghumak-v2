// ============================================
// Edit Manual Entry Page
// Admin can update student profile + academic records
// ============================================

import { redirect, notFound } from "next/navigation";
import { auth } from "@/lib/auth";
import { getManualEntry } from "../../actions";
import { ManualEntryEditForm } from "@/components/dashboard/admin/admissions/ManualEntryEditForm";

export const metadata = {
  title: "Edit Manual Entry | Admissions Management",
  description: "Edit a manual student profile",
};

interface EditManualEntryPageProps {
  params: Promise<{ studentId: string }>;
}

export default async function EditManualEntryPage({ params }: EditManualEntryPageProps) {
  const session = await auth();

  if (!session?.user) {
    redirect("/login");
  }

  if (session.user.role !== "ADMIN" && session.user.role !== "STAFF") {
    redirect("/dashboard");
  }

  const { studentId } = await params;
  const result = await getManualEntry(studentId);

  if (!result.success) {
    notFound();
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Edit Manual Entry</h1>
        <p className="text-muted-foreground">
          Update student profile and academic records for{" "}
          <strong>{result.data.fullName}</strong>
        </p>
      </div>

      <ManualEntryEditForm entry={result.data} />
    </div>
  );
}
