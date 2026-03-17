// ============================================
// T047: Dashboard Redirect Page
// Redirects users to their role-specific dashboard
// ============================================

import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { getDashboardPathForRole } from "@/lib/dashboard-navigation";

export const metadata = {
  title: "Dashboard",
  description: "IMCG Humak Dashboard - Redirecting to your dashboard",
};

export default async function DashboardRedirectPage() {
  const session = await auth();

  if (!session?.user) {
    redirect("/login");
  }

  const dashboardPath = getDashboardPathForRole(session.user.role);
  redirect(dashboardPath);
}
