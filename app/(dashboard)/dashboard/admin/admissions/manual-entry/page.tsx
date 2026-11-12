// ============================================
// T073: Manual Entry Page (US5A)
// Lists existing manual entries + link to create new
// ============================================

import { redirect } from "next/navigation";
import Link from "next/link";
import { auth } from "@/lib/auth";
import { listManualEntries } from "./actions";
import { ManualEntryList } from "@/components/dashboard/admin/admissions/ManualEntryList";
import { Button } from "@/components/ui/button";
import { Plus } from "lucide-react";

export const metadata = {
  title: "Manual Entries | Admissions Management",
  description: "View and manage manual student entries",
};

export default async function ManualEntryPage() {
  const session = await auth();

  if (!session?.user) {
    redirect("/login");
  }

  if (session.user.role !== "ADMIN" && session.user.role !== "STAFF") {
    redirect("/dashboard");
  }

  const result = await listManualEntries();
  const entries = result.success ? result.data : [];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Manual Entries</h1>
          <p className="text-muted-foreground">
            View and manage manually created student profiles and applications
          </p>
        </div>
        <Button asChild>
          <Link href="/dashboard/admin/admissions/manual-entry/new">
            <Plus className="mr-2 h-4 w-4" />
            New Entry
          </Link>
        </Button>
      </div>

      <ManualEntryList entries={entries} />
    </div>
  );
}
