// ============================================
// T058-T063, T066: Server Actions for Admin User Management
// Following /nextjs-api-generator patterns
// Admin User Management Feature (US6)
// ============================================

"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { hashPassword } from "@/lib/auth-utils";
import type { Prisma } from "@prisma/client";
import {
  createUserSchema,
  updateUserSchema,
  changeRoleSchema,
  toggleStatusSchema,
  resetPasswordSchema,
  searchUsersSchema,
  statusTransitionSchema,
  validStatusTransitions,
  type CreateUserInput,
  type UpdateUserInput,
  type ChangeRoleInput,
  type ToggleStatusInput,
  type ResetPasswordInput,
  type SearchUsersInput,
  type StudentStatusType,
} from "@/lib/validations/user";

// ============================================
// Types
// ============================================

export type ActionResult<T = void> =
  | { success: true; data: T }
  | { success: false; error: string };

export type UserWithoutPassword = {
  id: string;
  name: string | null;
  email: string;
  role: "ADMIN" | "FACULTY" | "STUDENT" | "STAFF" | "PARENT";
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
  image: string | null;
  emailVerified: Date | null;
  student?: { id: string; status: string } | null;
};

export type PaginatedUsers = {
  users: UserWithoutPassword[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
};

// ============================================
// Helper: Verify Admin Access
// ============================================

async function verifyAdminAccess(): Promise<string | { error: string }> {
  const session = await auth();

  if (!session?.user) {
    return { error: "Unauthorized: Please sign in" };
  }

  if (session.user.role !== "ADMIN") {
    return { error: "Forbidden: Admin access required" };
  }

  return session.user.id;
}

// ============================================
// T058: Fetch All Users
// ============================================

export async function getUsers(
  input: SearchUsersInput
): Promise<ActionResult<PaginatedUsers>> {
  const adminCheck = await verifyAdminAccess();
  if (typeof adminCheck === "object") {
    return { success: false, error: adminCheck.error };
  }

  const validation = searchUsersSchema.safeParse(input);
  if (!validation.success) {
    return { success: false, error: validation.error.errors[0].message };
  }

  const { search, role, status, page, limit } = validation.data;

  try {
    // Build where clause with proper Prisma type
    const where: Prisma.UserWhereInput = {};

    if (search) {
      where.OR = [
        { name: { contains: search, mode: "insensitive" } },
        { email: { contains: search, mode: "insensitive" } },
      ];
    }

    if (role && role !== "ALL") {
      where.role = role;
    }

    if (status && status !== "ALL") {
      where.isActive = status === "ACTIVE";
    }

    // Get total count
    const total = await prisma.user.count({ where });

    // Get paginated users (T135: include student relation for status display)
    const users = await prisma.user.findMany({
      where,
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        isActive: true,
        createdAt: true,
        updatedAt: true,
        image: true,
        emailVerified: true,
        student: {
          select: { id: true, status: true },
        },
      },
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * limit,
      take: limit,
    });

    return {
      success: true,
      data: {
        users,
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  } catch (error) {
    console.error("Error fetching users:", error);
    return { success: false, error: "Failed to fetch users" };
  }
}

// ============================================
// T059: Create New User
// ============================================

export async function createUser(
  input: CreateUserInput
): Promise<ActionResult<UserWithoutPassword>> {
  const adminCheck = await verifyAdminAccess();
  if (typeof adminCheck === "object") {
    return { success: false, error: adminCheck.error };
  }

  const validation = createUserSchema.safeParse(input);
  if (!validation.success) {
    return { success: false, error: validation.error.errors[0].message };
  }

  const { name, email, password, role } = validation.data;

  try {
    // Check if email already exists
    const existingUser = await prisma.user.findUnique({
      where: { email },
    });

    if (existingUser) {
      return { success: false, error: "A user with this email already exists" };
    }

    // Hash password
    const hashedPassword = await hashPassword(password);

    // T129: Create user + Student record (if STUDENT role) in a transaction
    // Admin-created students start as ADMITTED (skipping APPLICANT)
    const user = await prisma.$transaction(async (tx) => {
      const newUser = await tx.user.create({
        data: {
          name,
          email,
          password: hashedPassword,
          role,
          isActive: true,
        },
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          isActive: true,
          createdAt: true,
          updatedAt: true,
          image: true,
          emailVerified: true,
        },
      });

      if (role === "STUDENT") {
        await tx.student.create({
          data: {
            userId: newUser.id,
            fullName: newUser.name ?? newUser.email,
            status: "ADMITTED",
            admissionDate: new Date(),
          },
        });
      }

      return newUser;
    });

    revalidatePath("/dashboard/admin/users");
    return { success: true, data: user };
  } catch (error) {
    console.error("Error creating user:", error);
    return { success: false, error: "Failed to create user" };
  }
}

// ============================================
// T060: Update User Details
// ============================================

export async function updateUser(
  input: UpdateUserInput
): Promise<ActionResult<UserWithoutPassword>> {
  const adminCheck = await verifyAdminAccess();
  if (typeof adminCheck === "object") {
    return { success: false, error: adminCheck.error };
  }

  const validation = updateUserSchema.safeParse(input);
  if (!validation.success) {
    return { success: false, error: validation.error.errors[0].message };
  }

  const { id, name, email } = validation.data;

  try {
    // Check if user exists
    const existingUser = await prisma.user.findUnique({
      where: { id },
    });

    if (!existingUser) {
      return { success: false, error: "User not found" };
    }

    // If email is being changed, check for conflicts
    if (email && email !== existingUser.email) {
      const emailConflict = await prisma.user.findUnique({
        where: { email },
      });

      if (emailConflict) {
        return { success: false, error: "A user with this email already exists" };
      }
    }

    // Update user
    const user = await prisma.user.update({
      where: { id },
      data: {
        ...(name !== undefined && { name }),
        ...(email !== undefined && { email }),
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        isActive: true,
        createdAt: true,
        updatedAt: true,
        image: true,
        emailVerified: true,
      },
    });

    revalidatePath("/dashboard/admin/users");
    return { success: true, data: user };
  } catch (error) {
    console.error("Error updating user:", error);
    return { success: false, error: "Failed to update user" };
  }
}

// ============================================
// T061: Toggle User Status (Activate/Deactivate)
// T066: Prevent admin from deactivating their own account
// ============================================

export async function toggleUserStatus(
  input: ToggleStatusInput
): Promise<ActionResult<UserWithoutPassword>> {
  const adminCheck = await verifyAdminAccess();
  if (typeof adminCheck === "object") {
    return { success: false, error: adminCheck.error };
  }

  // T066: Get current admin's ID
  const currentAdminId = adminCheck;

  const validation = toggleStatusSchema.safeParse(input);
  if (!validation.success) {
    return { success: false, error: validation.error.errors[0].message };
  }

  const { userId, isActive } = validation.data;

  // T066: Prevent self-deactivation
  if (userId === currentAdminId && !isActive) {
    return { success: false, error: "You cannot deactivate your own account" };
  }

  try {
    // Check if user exists
    const existingUser = await prisma.user.findUnique({
      where: { id: userId },
    });

    if (!existingUser) {
      return { success: false, error: "User not found" };
    }

    // Update status
    const user = await prisma.user.update({
      where: { id: userId },
      data: { isActive },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        isActive: true,
        createdAt: true,
        updatedAt: true,
        image: true,
        emailVerified: true,
      },
    });

    revalidatePath("/dashboard/admin/users");
    return { success: true, data: user };
  } catch (error) {
    console.error("Error toggling user status:", error);
    return { success: false, error: "Failed to update user status" };
  }
}

// ============================================
// T062: Change User Role
// T066: Prevent admin from demoting their own account
// ============================================

export async function changeUserRole(
  input: ChangeRoleInput
): Promise<ActionResult<UserWithoutPassword>> {
  const adminCheck = await verifyAdminAccess();
  if (typeof adminCheck === "object") {
    return { success: false, error: adminCheck.error };
  }

  // T066: Get current admin's ID
  const currentAdminId = adminCheck;

  const validation = changeRoleSchema.safeParse(input);
  if (!validation.success) {
    return { success: false, error: validation.error.errors[0].message };
  }

  const { userId, newRole } = validation.data;

  // T066: Prevent self-demotion from admin
  if (userId === currentAdminId && newRole !== "ADMIN") {
    return { success: false, error: "You cannot change your own admin role" };
  }

  try {
    // Check if user exists
    const existingUser = await prisma.user.findUnique({
      where: { id: userId },
      include: { student: true },
    });

    if (!existingUser) {
      return { success: false, error: "User not found" };
    }

    // T130: Update role + manage Student record in a transaction
    // When changing TO STUDENT: create Student record if none exists
    // When changing FROM STUDENT: keep Student record (FR-031 data preservation)
    const user = await prisma.$transaction(async (tx) => {
      const updatedUser = await tx.user.update({
        where: { id: userId },
        data: { role: newRole },
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          isActive: true,
          createdAt: true,
          updatedAt: true,
          image: true,
          emailVerified: true,
        },
      });

      // Create Student record if changing to STUDENT and none exists
      if (newRole === "STUDENT" && !existingUser.student) {
        await tx.student.create({
          data: {
            userId: userId,
            fullName: updatedUser.name ?? updatedUser.email,
            status: "ADMITTED",
            admissionDate: new Date(),
          },
        });
      }
      // FR-031: When changing FROM STUDENT, Student record is preserved (no deletion)

      return updatedUser;
    });

    revalidatePath("/dashboard/admin/users");
    return { success: true, data: user };
  } catch (error) {
    console.error("Error changing user role:", error);
    return { success: false, error: "Failed to change user role" };
  }
}

// ============================================
// T063: Reset User Password (Admin)
// ============================================

export async function resetUserPassword(
  input: ResetPasswordInput
): Promise<ActionResult<void>> {
  const adminCheck = await verifyAdminAccess();
  if (typeof adminCheck === "object") {
    return { success: false, error: adminCheck.error };
  }

  const validation = resetPasswordSchema.safeParse(input);
  if (!validation.success) {
    return { success: false, error: validation.error.errors[0].message };
  }

  const { userId, newPassword } = validation.data;

  try {
    // Check if user exists
    const existingUser = await prisma.user.findUnique({
      where: { id: userId },
    });

    if (!existingUser) {
      return { success: false, error: "User not found" };
    }

    // Hash new password
    const hashedPassword = await hashPassword(newPassword);

    // Update password
    await prisma.user.update({
      where: { id: userId },
      data: { password: hashedPassword },
    });

    revalidatePath("/dashboard/admin/users");
    return { success: true, data: undefined };
  } catch (error) {
    console.error("Error resetting password:", error);
    return { success: false, error: "Failed to reset password" };
  }
}

// ============================================
// Get Single User (for edit form)
// ============================================

export async function getUserById(
  userId: string
): Promise<ActionResult<UserWithoutPassword>> {
  const adminCheck = await verifyAdminAccess();
  if (typeof adminCheck === "object") {
    return { success: false, error: adminCheck.error };
  }

  if (!userId) {
    return { success: false, error: "User ID is required" };
  }

  try {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        isActive: true,
        createdAt: true,
        updatedAt: true,
        image: true,
        emailVerified: true,
      },
    });

    if (!user) {
      return { success: false, error: "User not found" };
    }

    return { success: true, data: user };
  } catch (error) {
    console.error("Error fetching user:", error);
    return { success: false, error: "Failed to fetch user" };
  }
}

// ============================================
// Get User Statistics (for dashboard overview)
// ============================================

export async function getUserStats(): Promise<
  ActionResult<{
    total: number;
    byRole: Record<string, number>;
    active: number;
    inactive: number;
  }>
> {
  const adminCheck = await verifyAdminAccess();
  if (typeof adminCheck === "object") {
    return { success: false, error: adminCheck.error };
  }

  try {
    const [total, active, roleStats] = await Promise.all([
      prisma.user.count(),
      prisma.user.count({ where: { isActive: true } }),
      prisma.user.groupBy({
        by: ["role"],
        _count: true,
      }),
    ]);

    const byRole = roleStats.reduce(
      (acc, stat) => {
        acc[stat.role] = stat._count;
        return acc;
      },
      {} as Record<string, number>
    );

    return {
      success: true,
      data: {
        total,
        byRole,
        active,
        inactive: total - active,
      },
    };
  } catch (error) {
    console.error("Error fetching user stats:", error);
    return { success: false, error: "Failed to fetch user statistics" };
  }
}

// ============================================
// T132: Change Student Status (Admin)
// ============================================

export type ChangeStudentStatusResult = {
  isUnusualTransition: boolean;
};

export async function changeStudentStatus(input: {
  studentId: string;
  newStatus: string;
  forceOverride?: boolean;
}): Promise<ActionResult<ChangeStudentStatusResult>> {
  const adminCheck = await verifyAdminAccess();
  if (typeof adminCheck === "object") {
    return { success: false, error: adminCheck.error };
  }

  const validation = statusTransitionSchema.safeParse(input);
  if (!validation.success) {
    return { success: false, error: validation.error.errors[0].message };
  }

  const { studentId, newStatus, forceOverride } = validation.data;

  try {
    const student = await prisma.student.findUnique({
      where: { id: studentId },
    });

    if (!student) {
      return { success: false, error: "Student not found" };
    }

    const currentStatus = student.status as StudentStatusType;
    const allowedTransitions = validStatusTransitions[currentStatus];
    const isAllowed = allowedTransitions.includes(newStatus as StudentStatusType);

    // If not a standard transition, it's unusual
    if (!isAllowed && !forceOverride) {
      return {
        success: true,
        data: { isUnusualTransition: true },
      };
    }

    // Build date updates based on target status
    const dateUpdates: Record<string, Date> = {};
    if (newStatus === "ADMITTED" && !student.admissionDate) {
      dateUpdates.admissionDate = new Date();
    }
    if (newStatus === "GRADUATED") {
      dateUpdates.graduationDate = new Date();
    }

    await prisma.student.update({
      where: { id: studentId },
      data: {
        status: newStatus as StudentStatusType,
        ...dateUpdates,
      },
    });

    revalidatePath("/dashboard/admin/users");
    return {
      success: true,
      data: { isUnusualTransition: false },
    };
  } catch (error) {
    console.error("Error changing student status:", error);
    return { success: false, error: "Failed to change student status" };
  }
}

// ============================================
// Get Student by User ID (for status display)
// ============================================

export type StudentInfo = {
  id: string;
  status: string;
};

export async function getStudentByUserId(
  userId: string
): Promise<ActionResult<StudentInfo | null>> {
  const adminCheck = await verifyAdminAccess();
  if (typeof adminCheck === "object") {
    return { success: false, error: adminCheck.error };
  }

  try {
    const student = await prisma.student.findUnique({
      where: { userId },
      select: { id: true, status: true },
    });

    return { success: true, data: student };
  } catch (error) {
    console.error("Error fetching student:", error);
    return { success: false, error: "Failed to fetch student data" };
  }
}
