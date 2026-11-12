// ============================================
// T019: Program CRUD Server Actions
// US1: Admin Manages Lookup Data
// ============================================

"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  createProgramSchema,
  updateProgramSchema,
  toggleProgramActiveSchema,
  type CreateProgramInput,
  type UpdateProgramInput,
  type ToggleProgramActiveInput,
} from "@/lib/validations/academic";

// ============================================
// Types
// ============================================

export type ActionResult<T = void> =
  | { success: true; data: T }
  | { success: false; error: string };

export type ProgramWithLevels = {
  id: number;
  name: string;
  code: string;
  academicType: string;
  durationYears: number;
  totalLevels: number;
  maxApplicationsPerStudent: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
  _count: { levels: number; disciplines: number; courses: number };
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
// Roman numeral helper for ProgramLevel labels
// ============================================

function toRoman(num: number): string {
  const romanNumerals: [number, string][] = [
    [10, "X"],
    [9, "IX"],
    [5, "V"],
    [4, "IV"],
    [1, "I"],
  ];
  let result = "";
  let remaining = num;
  for (const [value, symbol] of romanNumerals) {
    while (remaining >= value) {
      result += symbol;
      remaining -= value;
    }
  }
  return result;
}

// ============================================
// T019: Create Program (with auto ProgramLevel generation)
// ============================================

export async function createProgram(
  input: CreateProgramInput
): Promise<ActionResult<{ id: number; levelsCreated: number }>> {
  const adminCheck = await verifyAdminAccess();
  if (typeof adminCheck === "object") {
    return { success: false, error: adminCheck.error };
  }

  const validation = createProgramSchema.safeParse(input);
  if (!validation.success) {
    return { success: false, error: validation.error.errors[0].message };
  }

  const { name, code, academicType, durationYears, totalLevels, maxApplicationsPerStudent } =
    validation.data;

  try {
    // Check for unique name
    const existingName = await prisma.program.findUnique({ where: { name } });
    if (existingName) {
      return { success: false, error: "A program with this name already exists" };
    }

    // Check for unique code
    const existingCode = await prisma.program.findUnique({ where: { code } });
    if (existingCode) {
      return { success: false, error: "A program with this code already exists" };
    }

    // Create Program + auto-generate ProgramLevels in transaction
    const result = await prisma.$transaction(async (tx) => {
      const program = await tx.program.create({
        data: {
          name,
          code,
          academicType,
          durationYears,
          totalLevels,
          maxApplicationsPerStudent,
        },
      });

      // Auto-generate ProgramLevel records (I, II, III, ...)
      const levelData = Array.from({ length: totalLevels }, (_, i) => ({
        programId: program.id,
        levelNumber: i + 1,
        label: toRoman(i + 1),
        isRepeater: false,
      }));

      await tx.programLevel.createMany({ data: levelData });

      return { id: program.id, levelsCreated: totalLevels };
    });

    revalidatePath("/dashboard/admin/academic/programs");
    return { success: true, data: result };
  } catch (error) {
    console.error("Error creating program:", error);
    return { success: false, error: "Failed to create program" };
  }
}

// ============================================
// T019: Update Program
// ============================================

export async function updateProgram(
  input: UpdateProgramInput
): Promise<ActionResult<{ id: number }>> {
  const adminCheck = await verifyAdminAccess();
  if (typeof adminCheck === "object") {
    return { success: false, error: adminCheck.error };
  }

  const validation = updateProgramSchema.safeParse(input);
  if (!validation.success) {
    return { success: false, error: validation.error.errors[0].message };
  }

  const { id, name, code, isActive, maxApplicationsPerStudent } = validation.data;

  try {
    const existing = await prisma.program.findUnique({ where: { id } });
    if (!existing) {
      return { success: false, error: "Program not found" };
    }

    // Check uniqueness for name/code if changed
    if (name && name !== existing.name) {
      const conflict = await prisma.program.findUnique({ where: { name } });
      if (conflict) {
        return { success: false, error: "A program with this name already exists" };
      }
    }

    if (code && code !== existing.code) {
      const conflict = await prisma.program.findUnique({ where: { code } });
      if (conflict) {
        return { success: false, error: "A program with this code already exists" };
      }
    }

    await prisma.program.update({
      where: { id },
      data: {
        ...(name !== undefined && { name }),
        ...(code !== undefined && { code }),
        ...(isActive !== undefined && { isActive }),
        ...(maxApplicationsPerStudent !== undefined && { maxApplicationsPerStudent }),
      },
    });

    revalidatePath("/dashboard/admin/academic/programs");
    return { success: true, data: { id } };
  } catch (error) {
    console.error("Error updating program:", error);
    return { success: false, error: "Failed to update program" };
  }
}

// ============================================
// T019: Toggle Program Active Status
// ============================================

export async function toggleProgramActive(
  input: ToggleProgramActiveInput
): Promise<ActionResult<{ id: number; isActive: boolean }>> {
  const adminCheck = await verifyAdminAccess();
  if (typeof adminCheck === "object") {
    return { success: false, error: adminCheck.error };
  }

  const validation = toggleProgramActiveSchema.safeParse(input);
  if (!validation.success) {
    return { success: false, error: validation.error.errors[0].message };
  }

  const { id } = validation.data;

  try {
    const existing = await prisma.program.findUnique({ where: { id } });
    if (!existing) {
      return { success: false, error: "Program not found" };
    }

    const updated = await prisma.program.update({
      where: { id },
      data: { isActive: !existing.isActive },
      select: { id: true, isActive: true },
    });

    revalidatePath("/dashboard/admin/academic/programs");
    return { success: true, data: updated };
  } catch (error) {
    console.error("Error toggling program status:", error);
    return { success: false, error: "Failed to update program status" };
  }
}

// ============================================
// T019: List Programs
// ============================================

export async function listPrograms(): Promise<ActionResult<ProgramWithLevels[]>> {
  const adminCheck = await verifyAdminAccess();
  if (typeof adminCheck === "object") {
    return { success: false, error: adminCheck.error };
  }

  try {
    const programs = await prisma.program.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        _count: {
          select: { levels: true, disciplines: true, courses: true },
        },
      },
    });

    return { success: true, data: programs };
  } catch (error) {
    console.error("Error listing programs:", error);
    return { success: false, error: "Failed to fetch programs" };
  }
}

// ============================================
// T019: Get Single Program
// ============================================

export async function getProgram(
  id: number
): Promise<ActionResult<ProgramWithLevels>> {
  const adminCheck = await verifyAdminAccess();
  if (typeof adminCheck === "object") {
    return { success: false, error: adminCheck.error };
  }

  try {
    const program = await prisma.program.findUnique({
      where: { id },
      include: {
        _count: {
          select: { levels: true, disciplines: true, courses: true },
        },
      },
    });

    if (!program) {
      return { success: false, error: "Program not found" };
    }

    return { success: true, data: program };
  } catch (error) {
    console.error("Error fetching program:", error);
    return { success: false, error: "Failed to fetch program" };
  }
}
