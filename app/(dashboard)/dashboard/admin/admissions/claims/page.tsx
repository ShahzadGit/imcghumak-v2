// ============================================
// T076: Claims Management Page (US5A)
// Admin reviews and processes profile claim requests
// ============================================

import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { listClaimRequests } from "./actions";
import { ClaimRequestList } from "@/components/dashboard/admin/admissions/ClaimRequestList";

export const metadata = {
  title: "Profile Claims | Admissions Management",
  description: "Review and process student profile claim requests",
};

export default async function ClaimsPage() {
  const session = await auth();

  if (!session?.user) {
    redirect("/login");
  }

  if (session.user.role !== "ADMIN" && session.user.role !== "STAFF") {
    redirect("/dashboard");
  }

  const claimsResult = await listClaimRequests("PENDING");
  const claims = claimsResult.success ? claimsResult.data : [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Profile Claims</h1>
        <p className="text-muted-foreground">
          Review and process profile claim requests from students who registered with a CNIC matching a manual entry
        </p>
      </div>

      <ClaimRequestList initialClaims={claims} />
    </div>
  );
}
