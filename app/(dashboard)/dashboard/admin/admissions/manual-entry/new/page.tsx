// ============================================
// New Manual Entry Page
// Creates a new manual student + application choices
// ============================================

import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { getOpenWindows } from "../actions";
import { ManualEntryForm } from "@/components/dashboard/admin/admissions/ManualEntryForm";

export const metadata = {
  title: "New Manual Entry | Admissions Management",
  description: "Create a new manual student application entry",
};

export default async function NewManualEntryPage() {
  const session = await auth();

  if (!session?.user) {
    redirect("/login");
  }

  if (session.user.role !== "ADMIN" && session.user.role !== "STAFF") {
    redirect("/dashboard");
  }

  const windowsResult = await getOpenWindows();
  const windows = windowsResult.success ? windowsResult.data : [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">New Manual Entry</h1>
        <p className="text-muted-foreground">
          Create a manual student profile and application choices
        </p>
      </div>

      <ManualEntryForm windows={windows} />
    </div>
  );
}
