// ============================================
// T035: Session CRUD Server Actions
// US1: Admin Manages Lookup Data
// ============================================

"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  createSessionSchema,
  updateSessionSchema,
  toggleSessionActiveSchema,
  type CreateSessionInput,
  type UpdateSessionInput,
  type ToggleSessionActiveInput,
} from "@/lib/validations/academic";

// ============================================
// Types
// ============================================

export type ActionResult<T = void> =
  | { success: true; data: T }
  | { success: false; error: string };

export type SessionItem = {
  id: number;
  name: string;
  startDate: Date;
  endDate: Date;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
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
// T035: Create Session
// ============================================

export async function createSession(
  input: CreateSessionInput
): Promise<ActionResult<{ id: number }>> {
  const adminCheck = await verifyAdminAccess();
  if (typeof adminCheck === "object") {
    return { success: false, error: adminCheck.error };
  }

  const validation = createSessionSchema.safeParse(input);
  if (!validation.success) {
    return { success: false, error: validation.error.errors[0].message };
  }

  const { name, startDate, endDate, isActive } = validation.data;

  try {
    const existingName = await prisma.academicSession.findUnique({ where: { name } });
    if (existingName) {
      return { success: false, error: "A session with this name already exists" };
    }

    const academicSession = await prisma.academicSession.create({
      data: { name, startDate, endDate, isActive },
    });

    revalidatePath("/dashboard/admin/academic/sessions");
    return { success: true, data: { id: academicSession.id } };
  } catch (error) {
    console.error("Error creating session:", error);
    return { success: false, error: "Failed to create session" };
  }
}

// ============================================
// T035: Update Session
// ============================================

export async function updateSession(
  input: UpdateSessionInput
): Promise<ActionResult<{ id: number }>> {
  const adminCheck = await verifyAdminAccess();
  if (typeof adminCheck === "object") {
    return { success: false, error: adminCheck.error };
  }

  const validation = updateSessionSchema.safeParse(input);
  if (!validation.success) {
    return { success: false, error: validation.error.errors[0].message };
  }

  const { id, name, startDate, endDate, isActive } = validation.data;

  try {
    const existing = await prisma.academicSession.findUnique({ where: { id } });
    if (!existing) {
      return { success: false, error: "Session not found" };
    }

    if (name && name !== existing.name) {
      const conflict = await prisma.academicSession.findUnique({ where: { name } });
      if (conflict) {
        return { success: false, error: "A session with this name already exists" };
      }
    }

    // Cross-validate dates
    const newStart = startDate ?? existing.startDate;
    const newEnd = endDate ?? existing.endDate;
    if (newEnd <= newStart) {
      return { success: false, error: "End date must be after start date" };
    }

    await prisma.academicSession.update({
      where: { id },
      data: {
        ...(name !== undefined && { name }),
        ...(startDate !== undefined && { startDate }),
        ...(endDate !== undefined && { endDate }),
        ...(isActive !== undefined && { isActive }),
      },
    });

    revalidatePath("/dashboard/admin/academic/sessions");
    return { success: true, data: { id } };
  } catch (error) {
    console.error("Error updating session:", error);
    return { success: false, error: "Failed to update session" };
  }
}

// ============================================
// T035: Toggle Session Active
// ============================================

export async function toggleSessionActive(
  input: ToggleSessionActiveInput
): Promise<ActionResult<{ id: number; isActive: boolean }>> {
  const adminCheck = await verifyAdminAccess();
  if (typeof adminCheck === "object") {
    return { success: false, error: adminCheck.error };
  }

  const validation = toggleSessionActiveSchema.safeParse(input);
  if (!validation.success) {
    return { success: false, error: validation.error.errors[0].message };
  }

  const { id, isActive } = validation.data;

  try {
    const existing = await prisma.academicSession.findUnique({ where: { id } });
    if (!existing) {
      return { success: false, error: "Session not found" };
    }

    const updated = await prisma.academicSession.update({
      where: { id },
      data: { isActive },
      select: { id: true, isActive: true },
    });

    revalidatePath("/dashboard/admin/academic/sessions");
    return { success: true, data: updated };
  } catch (error) {
    console.error("Error toggling session status:", error);
    return { success: false, error: "Failed to update session status" };
  }
}

// ============================================
// T035: List Sessions
// ============================================

export async function listSessions(): Promise<ActionResult<SessionItem[]>> {
  const adminCheck = await verifyAdminAccess();
  if (typeof adminCheck === "object") {
    return { success: false, error: adminCheck.error };
  }

  try {
    const sessions = await prisma.academicSession.findMany({
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        name: true,
        startDate: true,
        endDate: true,
        isActive: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    return { success: true, data: sessions };
  } catch (error) {
    console.error("Error listing sessions:", error);
    return { success: false, error: "Failed to fetch sessions" };
  }
}
