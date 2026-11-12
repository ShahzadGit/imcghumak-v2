// ============================================
// T023+T024: Discipline & ProgramDiscipline CRUD Server Actions
// US1: Admin Manages Lookup Data
// ============================================

"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  createDisciplineSchema,
  updateDisciplineSchema,
  toggleDisciplineActiveSchema,
  linkDisciplineSchema,
  updateProgramDisciplineSchema,
  unlinkDisciplineSchema,
  type CreateDisciplineInput,
  type UpdateDisciplineInput,
  type ToggleDisciplineActiveInput,
  type LinkDisciplineInput,
  type UpdateProgramDisciplineInput,
  type UnlinkDisciplineInput,
} from "@/lib/validations/academic";

// ============================================
// Types
// ============================================

export type ActionResult<T = void> =
  | { success: true; data: T }
  | { success: false; error: string };

export type DisciplineWithPrograms = {
  id: number;
  name: string;
  code: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
  programs: {
    id: number;
    minElectives: number;
    maxElectives: number;
    program: { id: number; name: string; code: string };
  }[];
};

export type ProgramDisciplineItem = {
  id: number;
  programId: number;
  disciplineId: number;
  minElectives: number;
  maxElectives: number;
  program: { id: number; name: string; code: string };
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

// ============================================
// T023: Create Discipline
// ============================================

export async function createDiscipline(
  input: CreateDisciplineInput
): Promise<ActionResult<{ id: number }>> {
  const adminCheck = await verifyAdminAccess();
  if (typeof adminCheck === "object") {
    return { success: false, error: adminCheck.error };
  }

  const validation = createDisciplineSchema.safeParse(input);
  if (!validation.success) {
    return { success: false, error: validation.error.errors[0].message };
  }

  const { name, code } = validation.data;

  try {
    const existingName = await prisma.discipline.findUnique({ where: { name } });
    if (existingName) {
      return { success: false, error: "A discipline with this name already exists" };
    }

    const existingCode = await prisma.discipline.findUnique({ where: { code } });
    if (existingCode) {
      return { success: false, error: "A discipline with this code already exists" };
    }

    const discipline = await prisma.discipline.create({
      data: { name, code },
    });

    revalidatePath("/dashboard/admin/academic/disciplines");
    return { success: true, data: { id: discipline.id } };
  } catch (error) {
    console.error("Error creating discipline:", error);
    return { success: false, error: "Failed to create discipline" };
  }
}

// ============================================
// T023: Update Discipline
// ============================================

export async function updateDiscipline(
  input: UpdateDisciplineInput
): Promise<ActionResult<{ id: number }>> {
  const adminCheck = await verifyAdminAccess();
  if (typeof adminCheck === "object") {
    return { success: false, error: adminCheck.error };
  }

  const validation = updateDisciplineSchema.safeParse(input);
  if (!validation.success) {
    return { success: false, error: validation.error.errors[0].message };
  }

  const { id, name, code, isActive } = validation.data;

  try {
    const existing = await prisma.discipline.findUnique({ where: { id } });
    if (!existing) {
      return { success: false, error: "Discipline not found" };
    }

    if (name && name !== existing.name) {
      const conflict = await prisma.discipline.findUnique({ where: { name } });
      if (conflict) {
        return { success: false, error: "A discipline with this name already exists" };
      }
    }

    if (code && code !== existing.code) {
      const conflict = await prisma.discipline.findUnique({ where: { code } });
      if (conflict) {
        return { success: false, error: "A discipline with this code already exists" };
      }
    }

    await prisma.discipline.update({
      where: { id },
      data: {
        ...(name !== undefined && { name }),
        ...(code !== undefined && { code }),
        ...(isActive !== undefined && { isActive }),
      },
    });

    revalidatePath("/dashboard/admin/academic/disciplines");
    return { success: true, data: { id } };
  } catch (error) {
    console.error("Error updating discipline:", error);
    return { success: false, error: "Failed to update discipline" };
  }
}

// ============================================
// T023: Toggle Discipline Active
// ============================================

export async function toggleDisciplineActive(
  input: ToggleDisciplineActiveInput
): Promise<ActionResult<{ id: number; isActive: boolean }>> {
  const adminCheck = await verifyAdminAccess();
  if (typeof adminCheck === "object") {
    return { success: false, error: adminCheck.error };
  }

  const validation = toggleDisciplineActiveSchema.safeParse(input);
  if (!validation.success) {
    return { success: false, error: validation.error.errors[0].message };
  }

  const { id } = validation.data;

  try {
    const existing = await prisma.discipline.findUnique({ where: { id } });
    if (!existing) {
      return { success: false, error: "Discipline not found" };
    }

    const updated = await prisma.discipline.update({
      where: { id },
      data: { isActive: !existing.isActive },
      select: { id: true, isActive: true },
    });

    revalidatePath("/dashboard/admin/academic/disciplines");
    return { success: true, data: updated };
  } catch (error) {
    console.error("Error toggling discipline status:", error);
    return { success: false, error: "Failed to update discipline status" };
  }
}

// ============================================
// T023: List Disciplines
// ============================================

export async function listDisciplines(): Promise<ActionResult<DisciplineWithPrograms[]>> {
  const adminCheck = await verifyAdminAccess();
  if (typeof adminCheck === "object") {
    return { success: false, error: adminCheck.error };
  }

  try {
    const disciplines = await prisma.discipline.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        programs: {
          include: {
            program: { select: { id: true, name: true, code: true } },
          },
        },
      },
    });

    return { success: true, data: disciplines };
  } catch (error) {
    console.error("Error listing disciplines:", error);
    return { success: false, error: "Failed to fetch disciplines" };
  }
}

// ============================================
// T024: Link Discipline to Program (ProgramDiscipline)
// ============================================

export async function linkDiscipline(
  input: LinkDisciplineInput
): Promise<ActionResult<{ id: number }>> {
  const adminCheck = await verifyAdminAccess();
  if (typeof adminCheck === "object") {
    return { success: false, error: adminCheck.error };
  }

  const validation = linkDisciplineSchema.safeParse(input);
  if (!validation.success) {
    return { success: false, error: validation.error.errors[0].message };
  }

  const { programId, disciplineId, minElectives, maxElectives } = validation.data;

  try {
    // Verify program exists
    const program = await prisma.program.findUnique({ where: { id: programId } });
    if (!program) {
      return { success: false, error: "Program not found" };
    }

    // Verify discipline exists
    const discipline = await prisma.discipline.findUnique({ where: { id: disciplineId } });
    if (!discipline) {
      return { success: false, error: "Discipline not found" };
    }

    // Check for existing link
    const existing = await prisma.programDiscipline.findUnique({
      where: { programId_disciplineId: { programId, disciplineId } },
    });
    if (existing) {
      return { success: false, error: "This discipline is already linked to this program" };
    }

    const pd = await prisma.programDiscipline.create({
      data: { programId, disciplineId, minElectives, maxElectives },
    });

    revalidatePath("/dashboard/admin/academic/disciplines");
    return { success: true, data: { id: pd.id } };
  } catch (error) {
    console.error("Error linking discipline:", error);
    return { success: false, error: "Failed to link discipline to program" };
  }
}

// ============================================
// T024: Unlink Discipline from Program
// ============================================

export async function unlinkDiscipline(
  input: UnlinkDisciplineInput
): Promise<ActionResult<void>> {
  const adminCheck = await verifyAdminAccess();
  if (typeof adminCheck === "object") {
    return { success: false, error: adminCheck.error };
  }

  const validation = unlinkDisciplineSchema.safeParse(input);
  if (!validation.success) {
    return { success: false, error: validation.error.errors[0].message };
  }

  const { id } = validation.data;

  try {
    const existing = await prisma.programDiscipline.findUnique({ where: { id } });
    if (!existing) {
      return { success: false, error: "Program-Discipline link not found" };
    }

    await prisma.programDiscipline.delete({ where: { id } });

    revalidatePath("/dashboard/admin/academic/disciplines");
    return { success: true, data: undefined };
  } catch (error) {
    console.error("Error unlinking discipline:", error);
    return { success: false, error: "Failed to unlink discipline from program" };
  }
}

// ============================================
// T024: Update ProgramDiscipline Elective Limits
// ============================================

export async function updateElectiveLimits(
  input: UpdateProgramDisciplineInput
): Promise<ActionResult<{ id: number }>> {
  const adminCheck = await verifyAdminAccess();
  if (typeof adminCheck === "object") {
    return { success: false, error: adminCheck.error };
  }

  const validation = updateProgramDisciplineSchema.safeParse(input);
  if (!validation.success) {
    return { success: false, error: validation.error.errors[0].message };
  }

  const { id, minElectives, maxElectives } = validation.data;

  try {
    const existing = await prisma.programDiscipline.findUnique({ where: { id } });
    if (!existing) {
      return { success: false, error: "Program-Discipline link not found" };
    }

    // Cross-validate with existing values if only one is provided
    const newMin = minElectives ?? existing.minElectives;
    const newMax = maxElectives ?? existing.maxElectives;
    if (newMax < newMin) {
      return { success: false, error: "Maximum electives must be >= minimum electives" };
    }

    await prisma.programDiscipline.update({
      where: { id },
      data: {
        ...(minElectives !== undefined && { minElectives }),
        ...(maxElectives !== undefined && { maxElectives }),
      },
    });

    revalidatePath("/dashboard/admin/academic/disciplines");
    return { success: true, data: { id } };
  } catch (error) {
    console.error("Error updating elective limits:", error);
    return { success: false, error: "Failed to update elective limits" };
  }
}

// ============================================
// T024: List ProgramDisciplines (for a specific program)
// ============================================

export async function listProgramDisciplines(
  programId?: number
): Promise<ActionResult<ProgramDisciplineItem[]>> {
  const adminCheck = await verifyAdminAccess();
  if (typeof adminCheck === "object") {
    return { success: false, error: adminCheck.error };
  }

  try {
    const programDisciplines = await prisma.programDiscipline.findMany({
      where: programId ? { programId } : undefined,
      include: {
        program: { select: { id: true, name: true, code: true } },
        discipline: { select: { id: true, name: true, code: true } },
      },
      orderBy: { createdAt: "desc" },
    });

    return { success: true, data: programDisciplines };
  } catch (error) {
    console.error("Error listing program disciplines:", error);
    return { success: false, error: "Failed to fetch program disciplines" };
  }
}
