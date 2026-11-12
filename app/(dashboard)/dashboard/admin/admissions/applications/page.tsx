// ============================================
// T066: Applications Dashboard Page
// US5: Admin views dashboard stats + filterable list
// ============================================

import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import {
  getDashboardStats,
  listApplications,
  getFilterOptions,
} from "./actions";
import { ApplicationDashboard } from "@/components/dashboard/admin/admissions/ApplicationDashboard";
import { ApplicationList } from "@/components/dashboard/admin/admissions/ApplicationList";

export const metadata = {
  title: "Applications | Admin",
};

export default async function ApplicationsPage() {
  const session = await auth();
  if (!session?.user || (session.user.role !== "ADMIN" && session.user.role !== "STAFF")) {
    redirect("/dashboard");
  }

  const [statsResult, listResult, filterResult] = await Promise.all([
    getDashboardStats(),
    listApplications({
      sortBy: "applicationDate",
      sortOrder: "desc",
      page: 1,
      pageSize: 25,
    }),
    getFilterOptions(),
  ]);

  const stats = statsResult.success ? statsResult.data : null;
  const initialList = listResult.success ? listResult.data : undefined;
  const filterOptions = filterResult.success
    ? filterResult.data
    : { windows: [], programs: [], disciplines: [] };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Applications</h1>
        <p className="text-muted-foreground">
          View and manage admission applications
        </p>
      </div>

      {stats && <ApplicationDashboard stats={stats} />}

      <ApplicationList
        initialData={initialList}
        filterOptions={filterOptions}
      />
    </div>
  );
}
