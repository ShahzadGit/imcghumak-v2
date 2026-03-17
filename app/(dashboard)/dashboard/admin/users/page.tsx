// ============================================
// T064: Admin Users Management Page
// Composes UserList component for user management
// Admin User Management Feature (US6)
// ============================================

import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { UserList } from "@/components/dashboard/admin/UserList";
import { getUsers } from "./actions";

export const metadata = {
  title: "User Management | Admin Dashboard",
  description: "Manage user accounts - create, edit, deactivate users and reset passwords",
};

export default async function AdminUsersPage() {
  // Verify authentication and admin role
  const session = await auth();

  if (!session?.user) {
    redirect("/login");
  }

  if (session.user.role !== "ADMIN") {
    redirect("/dashboard");
  }

  // Fetch initial user data (server-side)
  const initialData = await getUsers({
    page: 1,
    limit: 10,
    role: "ALL",
    status: "ALL",
  });

  return (
    <div className="space-y-6">
      <UserList
        initialData={initialData.success ? initialData.data : undefined}
        currentUserId={session.user.id}
      />
    </div>
  );
}
