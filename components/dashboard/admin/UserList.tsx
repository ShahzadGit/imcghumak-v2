// ============================================
// T056, T065: UserList Component with Table Display
// Following /nextjs-component-generator patterns
// Admin User Management Feature (US6)
// ============================================

"use client";

import { useState, useTransition, useCallback, useEffect } from "react";
import {
  Search,
  UserPlus,
  MoreHorizontal,
  UserCog,
  Ban,
  CheckCircle,
  KeyRound,
  Loader2,
  ChevronLeft,
  ChevronRight,
  AlertTriangle,
  GraduationCap,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Alert, AlertDescription } from "@/components/ui/alert";

import {
  getUsers,
  toggleUserStatus,
  changeUserRole,
  resetUserPassword,
  type UserWithoutPassword,
  type PaginatedUsers,
} from "@/app/(dashboard)/dashboard/admin/users/actions";
import { userRoles, type UserRole } from "@/lib/validations/user";
import { PasswordResetDialog } from "./PasswordResetDialog";
import { UserFormDialog } from "./UserFormDialog";
import { StudentStatusDialog } from "./StudentStatusDialog";
import type { StudentStatusType } from "@/lib/validations/user";

// Role badge colors
const roleBadgeVariants: Record<
  UserRole,
  "default" | "secondary" | "destructive" | "outline"
> = {
  ADMIN: "destructive",
  FACULTY: "default",
  STUDENT: "secondary",
  STAFF: "outline",
  PARENT: "outline",
};

// Role display names
const roleDisplayNames: Record<UserRole, string> = {
  ADMIN: "Admin",
  FACULTY: "Faculty",
  STUDENT: "Student",
  STAFF: "Staff",
  PARENT: "Parent",
};

// T135: Student status display config
const studentStatusDisplayNames: Record<string, string> = {
  APPLICANT: "Applicant",
  ADMITTED: "Admitted",
  ENROLLED: "Enrolled",
  SUSPENDED: "Suspended",
  WITHDRAWN: "Withdrawn",
  EXPELLED: "Expelled",
  REJECTED: "Rejected",
  GRADUATED: "Graduated",
};

const studentStatusBadgeVariants: Record<
  string,
  "default" | "secondary" | "destructive" | "outline"
> = {
  APPLICANT: "outline",
  ADMITTED: "secondary",
  ENROLLED: "default",
  SUSPENDED: "destructive",
  WITHDRAWN: "outline",
  EXPELLED: "destructive",
  REJECTED: "destructive",
  GRADUATED: "default",
};

interface UserListProps {
  initialData?: PaginatedUsers;
  currentUserId: string;
}

export function UserList({ initialData, currentUserId }: UserListProps) {
  // Search and filter state
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<string>("ALL");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [page, setPage] = useState(1);
  const limit = 10;

  // Data state
  const [data, setData] = useState<PaginatedUsers | null>(initialData || null);
  const [error, setError] = useState<string | null>(null);

  // Loading states
  const [isPending, startTransition] = useTransition();
  const [isActionPending, startActionTransition] = useTransition();

  // Dialog states
  const [userFormOpen, setUserFormOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<UserWithoutPassword | null>(null);
  const [confirmDialog, setConfirmDialog] = useState<{
    open: boolean;
    type: "deactivate" | "activate" | "role";
    user: UserWithoutPassword | null;
    newRole?: UserRole;
  }>({
    open: false,
    type: "deactivate",
    user: null,
  });
  const [passwordResetDialog, setPasswordResetDialog] = useState<{
    open: boolean;
    user: UserWithoutPassword | null;
  }>({
    open: false,
    user: null,
  });
  // T136: Student status dialog state
  const [studentStatusDialog, setStudentStatusDialog] = useState<{
    open: boolean;
    user: UserWithoutPassword | null;
  }>({
    open: false,
    user: null,
  });

  // Fetch users
  const fetchUsers = useCallback(() => {
    startTransition(async () => {
      setError(null);
      const result = await getUsers({
        search: search || undefined,
        role: roleFilter as UserRole | "ALL",
        status: statusFilter as "ALL" | "ACTIVE" | "INACTIVE",
        page,
        limit,
      });

      if (result.success) {
        setData(result.data);
      } else {
        setError(result.error);
      }
    });
  }, [search, roleFilter, statusFilter, page, limit]);

  // Fetch on mount and when filters change
  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  // Reset page when filters change
  useEffect(() => {
    setPage(1);
  }, [search, roleFilter, statusFilter]);

  // T065: Handle status toggle with confirmation
  const handleStatusToggle = (user: UserWithoutPassword) => {
    setConfirmDialog({
      open: true,
      type: user.isActive ? "deactivate" : "activate",
      user,
    });
  };

  // Handle role change
  const handleRoleChange = (user: UserWithoutPassword, newRole: UserRole) => {
    setConfirmDialog({
      open: true,
      type: "role",
      user,
      newRole,
    });
  };

  // T065: Handle password reset with confirmation
  const handlePasswordReset = (user: UserWithoutPassword) => {
    setPasswordResetDialog({
      open: true,
      user,
    });
  };

  // T136: Handle student status change
  const handleStudentStatus = (user: UserWithoutPassword) => {
    setStudentStatusDialog({ open: true, user });
  };

  const handleStudentStatusClose = (success?: boolean) => {
    setStudentStatusDialog({ open: false, user: null });
    if (success) {
      fetchUsers();
    }
  };

  // Confirm action execution
  const executeConfirmedAction = async () => {
    if (!confirmDialog.user) return;

    startActionTransition(async () => {
      let result;

      if (confirmDialog.type === "deactivate" || confirmDialog.type === "activate") {
        result = await toggleUserStatus({
          userId: confirmDialog.user!.id,
          isActive: confirmDialog.type === "activate",
        });
      } else if (confirmDialog.type === "role" && confirmDialog.newRole) {
        result = await changeUserRole({
          userId: confirmDialog.user!.id,
          newRole: confirmDialog.newRole,
        });
      }

      if (result && !result.success) {
        setError(result.error);
      }

      setConfirmDialog({ open: false, type: "deactivate", user: null });
      fetchUsers();
    });
  };

  // Password reset execution
  const executePasswordReset = async (newPassword: string) => {
    if (!passwordResetDialog.user) return;

    startActionTransition(async () => {
      const result = await resetUserPassword({
        userId: passwordResetDialog.user!.id,
        newPassword,
      });

      if (!result.success) {
        setError(result.error);
      }

      setPasswordResetDialog({ open: false, user: null });
    });
  };

  // Handle edit user
  const handleEditUser = (user: UserWithoutPassword) => {
    setEditingUser(user);
    setUserFormOpen(true);
  };

  // Handle create user
  const handleCreateUser = () => {
    setEditingUser(null);
    setUserFormOpen(true);
  };

  // Close form and refresh
  const handleFormClose = (success?: boolean) => {
    setUserFormOpen(false);
    setEditingUser(null);
    if (success) {
      fetchUsers();
    }
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">User Management</h2>
          <p className="text-muted-foreground">
            Create, edit, and manage user accounts
          </p>
        </div>
        <Button onClick={handleCreateUser}>
          <UserPlus className="mr-2 h-4 w-4" />
          Add User
        </Button>
      </div>

      {/* Error Alert */}
      {error && (
        <Alert variant="destructive">
          <AlertTriangle className="h-4 w-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {/* Filters */}
      <div className="flex flex-col gap-4 sm:flex-row">
        <div className="relative flex-1">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search by name or email..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-8"
          />
        </div>
        <Select value={roleFilter} onValueChange={setRoleFilter}>
          <SelectTrigger className="w-full sm:w-[150px]">
            <SelectValue placeholder="All Roles" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All Roles</SelectItem>
            {userRoles.map((role) => (
              <SelectItem key={role} value={role}>
                {roleDisplayNames[role]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-full sm:w-[150px]">
            <SelectValue placeholder="All Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All Status</SelectItem>
            <SelectItem value="ACTIVE">Active</SelectItem>
            <SelectItem value="INACTIVE">Inactive</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Table */}
      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Email</TableHead>
              <TableHead>Role</TableHead>
              <TableHead>Student Status</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Created</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isPending ? (
              <TableRow>
                <TableCell colSpan={7} className="h-24 text-center">
                  <Loader2 className="mx-auto h-6 w-6 animate-spin" />
                </TableCell>
              </TableRow>
            ) : data?.users.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className="h-24 text-center">
                  No users found.
                </TableCell>
              </TableRow>
            ) : (
              data?.users.map((user) => (
                <TableRow key={user.id}>
                  <TableCell className="font-medium">
                    {user.name || "—"}
                  </TableCell>
                  <TableCell>{user.email}</TableCell>
                  <TableCell>
                    <Badge variant={roleBadgeVariants[user.role]}>
                      {roleDisplayNames[user.role]}
                    </Badge>
                  </TableCell>
                  {/* T135: Student status column */}
                  <TableCell>
                    {user.role === "STUDENT" && user.student ? (
                      <Badge
                        variant={
                          studentStatusBadgeVariants[user.student.status] ??
                          "outline"
                        }
                      >
                        {studentStatusDisplayNames[user.student.status] ??
                          user.student.status}
                      </Badge>
                    ) : (
                      <span className="text-muted-foreground">—</span>
                    )}
                  </TableCell>
                  <TableCell>
                    <Badge variant={user.isActive ? "default" : "secondary"}>
                      {user.isActive ? "Active" : "Inactive"}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    {new Date(user.createdAt).toLocaleDateString()}
                  </TableCell>
                  <TableCell className="text-right">
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon">
                          <MoreHorizontal className="h-4 w-4" />
                          <span className="sr-only">Open menu</span>
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuLabel>Actions</DropdownMenuLabel>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem onClick={() => handleEditUser(user)}>
                          <UserCog className="mr-2 h-4 w-4" />
                          Edit User
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          onClick={() => handlePasswordReset(user)}
                        >
                          <KeyRound className="mr-2 h-4 w-4" />
                          Reset Password
                        </DropdownMenuItem>
                        {/* T136: Change Status for STUDENT users */}
                        {user.role === "STUDENT" && user.student && (
                          <DropdownMenuItem
                            onClick={() => handleStudentStatus(user)}
                          >
                            <GraduationCap className="mr-2 h-4 w-4" />
                            Change Status
                          </DropdownMenuItem>
                        )}
                        <DropdownMenuSeparator />
                        {/* Role change submenu */}
                        <DropdownMenuLabel className="text-xs text-muted-foreground">
                          Change Role
                        </DropdownMenuLabel>
                        {userRoles.map((role) => (
                          <DropdownMenuItem
                            key={role}
                            disabled={
                              user.role === role ||
                              (user.id === currentUserId && role !== "ADMIN")
                            }
                            onClick={() => handleRoleChange(user, role)}
                          >
                            {roleDisplayNames[role]}
                            {user.role === role && " (current)"}
                          </DropdownMenuItem>
                        ))}
                        <DropdownMenuSeparator />
                        <DropdownMenuItem
                          onClick={() => handleStatusToggle(user)}
                          disabled={user.id === currentUserId && user.isActive}
                          className={
                            user.isActive
                              ? "text-destructive focus:text-destructive"
                              : ""
                          }
                        >
                          {user.isActive ? (
                            <>
                              <Ban className="mr-2 h-4 w-4" />
                              Deactivate
                            </>
                          ) : (
                            <>
                              <CheckCircle className="mr-2 h-4 w-4" />
                              Activate
                            </>
                          )}
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {/* Pagination */}
      {data && data.totalPages > 1 && (
        <div className="flex items-center justify-between">
          <p className="text-sm text-muted-foreground">
            Showing {(page - 1) * limit + 1} to{" "}
            {Math.min(page * limit, data.total)} of {data.total} users
          </p>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage((p) => p - 1)}
              disabled={page === 1 || isPending}
            >
              <ChevronLeft className="h-4 w-4" />
              Previous
            </Button>
            <span className="text-sm">
              Page {page} of {data.totalPages}
            </span>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage((p) => p + 1)}
              disabled={page === data.totalPages || isPending}
            >
              Next
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}

      {/* T065: Confirmation Dialog */}
      <Dialog
        open={confirmDialog.open}
        onOpenChange={(open) =>
          !open && setConfirmDialog({ open: false, type: "deactivate", user: null })
        }
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {confirmDialog.type === "deactivate"
                ? "Deactivate User"
                : confirmDialog.type === "activate"
                  ? "Activate User"
                  : "Change User Role"}
            </DialogTitle>
            <DialogDescription>
              {confirmDialog.type === "deactivate" ? (
                <>
                  Are you sure you want to deactivate{" "}
                  <strong>{confirmDialog.user?.name || confirmDialog.user?.email}</strong>?
                  They will not be able to sign in until reactivated.
                </>
              ) : confirmDialog.type === "activate" ? (
                <>
                  Are you sure you want to activate{" "}
                  <strong>{confirmDialog.user?.name || confirmDialog.user?.email}</strong>?
                  They will be able to sign in again.
                </>
              ) : (
                <>
                  Are you sure you want to change{" "}
                  <strong>{confirmDialog.user?.name || confirmDialog.user?.email}</strong>
                  &apos;s role from{" "}
                  <strong>
                    {confirmDialog.user && roleDisplayNames[confirmDialog.user.role]}
                  </strong>{" "}
                  to{" "}
                  <strong>
                    {confirmDialog.newRole && roleDisplayNames[confirmDialog.newRole]}
                  </strong>
                  ?
                </>
              )}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() =>
                setConfirmDialog({ open: false, type: "deactivate", user: null })
              }
              disabled={isActionPending}
            >
              Cancel
            </Button>
            <Button
              variant={confirmDialog.type === "deactivate" ? "destructive" : "default"}
              onClick={executeConfirmedAction}
              disabled={isActionPending}
            >
              {isActionPending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Processing...
                </>
              ) : (
                "Confirm"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Password Reset Dialog */}
      <PasswordResetDialog
        open={passwordResetDialog.open}
        user={passwordResetDialog.user}
        onClose={() => setPasswordResetDialog({ open: false, user: null })}
        onSubmit={executePasswordReset}
        isLoading={isActionPending}
      />

      {/* User Form Dialog */}
      <UserFormDialog
        open={userFormOpen}
        user={editingUser}
        onClose={handleFormClose}
      />

      {/* T136: Student Status Dialog */}
      <StudentStatusDialog
        open={studentStatusDialog.open}
        user={studentStatusDialog.user}
        onClose={handleStudentStatusClose}
      />
    </div>
  );
}
