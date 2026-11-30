// ============================================
// T032: Section CRUD Server Actions
// US1: Admin Manages Lookup Data
// ============================================

"use server";

import { Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  createSectionSchema,
  updateSectionSchema,
  toggleSectionActiveSchema,
  type CreateSectionInput,
  type UpdateSectionInput,
  type ToggleSectionActiveInput,
} from "@/lib/validations/academic";

// ============================================
// Types
// ============================================

export type ActionResult<T = void> =
  | { success: true; data: T }
  | { success: false; error: string };

export type SectionWithRelations = {
  id: number;
  name: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
  programLevel: {
    id: number;
    levelNumber: number;
    label: string;
    program: { id: number; name: string; code: string };
  };
  discipline: { id: number; name: string; code: string };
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

const SECTION_NAME_TAKEN = "A section with this name already exists (section names are unique across the institution)";

// ============================================
// T032: Create Section
// ============================================

export async function createSection(
  input: CreateSectionInput
): Promise<ActionResult<{ id: number }>> {
  const adminCheck = await verifyAdminAccess();
  if (typeof adminCheck === "object") {
    return { success: false, error: adminCheck.error };
  }

  const validation = createSectionSchema.safeParse(input);
  if (!validation.success) {
    return { success: false, error: validation.error.errors[0].message };
  }

  const { programLevelId, disciplineId, name } = validation.data;

  try {
    // Verify program level exists
    const level = await prisma.programLevel.findUnique({ where: { id: programLevelId } });
    if (!level) {
      return { success: false, error: "Program level not found" };
    }

    // Verify discipline exists
    const discipline = await prisma.discipline.findUnique({ where: { id: disciplineId } });
    if (!discipline) {
      return { success: false, error: "Discipline not found" };
    }

    // Section names are unique across the institution (004 FR-020)
    const existing = await prisma.section.findUnique({ where: { name } });
    if (existing) {
      return { success: false, error: SECTION_NAME_TAKEN };
    }

    const section = await prisma.section.create({
      data: { programLevelId, disciplineId, name },
    });

    revalidatePath("/dashboard/admin/academic/sections");
    return { success: true, data: { id: section.id } };
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return { success: false, error: SECTION_NAME_TAKEN };
    }
    console.error("Error creating section:", error);
    return { success: false, error: "Failed to create section" };
  }
}

// ============================================
// T032: Update Section
// ============================================

export async function updateSection(
  input: UpdateSectionInput
): Promise<ActionResult<{ id: number }>> {
  const adminCheck = await verifyAdminAccess();
  if (typeof adminCheck === "object") {
    return { success: false, error: adminCheck.error };
  }

  const validation = updateSectionSchema.safeParse(input);
  if (!validation.success) {
    return { success: false, error: validation.error.errors[0].message };
  }

  const { id, name, isActive } = validation.data;

  try {
    const existing = await prisma.section.findUnique({ where: { id } });
    if (!existing) {
      return { success: false, error: "Section not found" };
    }

    // Check name uniqueness if changing
    if (name && name !== existing.name) {
      const conflict = await prisma.section.findUnique({ where: { name } });
      if (conflict) {
        return { success: false, error: SECTION_NAME_TAKEN };
      }
    }

    await prisma.section.update({
      where: { id },
      data: {
        ...(name !== undefined && { name }),
        ...(isActive !== undefined && { isActive }),
      },
    });

    revalidatePath("/dashboard/admin/academic/sections");
    return { success: true, data: { id } };
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return { success: false, error: SECTION_NAME_TAKEN };
    }
    console.error("Error updating section:", error);
    return { success: false, error: "Failed to update section" };
  }
}

// ============================================
// T032: Toggle Section Active
// ============================================

export async function toggleSectionActive(
  input: ToggleSectionActiveInput
): Promise<ActionResult<{ id: number; isActive: boolean }>> {
  const adminCheck = await verifyAdminAccess();
  if (typeof adminCheck === "object") {
    return { success: false, error: adminCheck.error };
  }

  const validation = toggleSectionActiveSchema.safeParse(input);
  if (!validation.success) {
    return { success: false, error: validation.error.errors[0].message };
  }

  const { id } = validation.data;

  try {
    const existing = await prisma.section.findUnique({ where: { id } });
    if (!existing) {
      return { success: false, error: "Section not found" };
    }

    const updated = await prisma.section.update({
      where: { id },
      data: { isActive: !existing.isActive },
      select: { id: true, isActive: true },
    });

    revalidatePath("/dashboard/admin/academic/sections");
    return { success: true, data: updated };
  } catch (error) {
    console.error("Error toggling section status:", error);
    return { success: false, error: "Failed to update section status" };
  }
}

// ============================================
// T032: List Sections
// ============================================

export async function listSections(): Promise<ActionResult<SectionWithRelations[]>> {
  const adminCheck = await verifyAdminAccess();
  if (typeof adminCheck === "object") {
    return { success: false, error: adminCheck.error };
  }

  try {
    const sections = await prisma.section.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        programLevel: {
          select: {
            id: true,
            levelNumber: true,
            label: true,
            program: { select: { id: true, name: true, code: true } },
          },
        },
        discipline: { select: { id: true, name: true, code: true } },
      },
    });

    return { success: true, data: sections };
  } catch (error) {
    console.error("Error listing sections:", error);
    return { success: false, error: "Failed to fetch sections" };
  }
}
