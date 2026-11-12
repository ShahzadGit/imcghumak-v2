// ============================================
// T027: Course CRUD Server Actions (with CourseDiscipline management)
// US1: Admin Manages Lookup Data
// ============================================

"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  createCourseSchema,
  updateCourseSchema,
  toggleCourseActiveSchema,
  manageCourseDisciplinesSchema,
  type CreateCourseInput,
  type UpdateCourseInput,
  type ToggleCourseActiveInput,
  type ManageCourseDisciplinesInput,
} from "@/lib/validations/academic";

// ============================================
// Types
// ============================================

export type ActionResult<T = void> =
  | { success: true; data: T }
  | { success: false; error: string };

export type CourseWithRelations = {
  id: number;
  name: string;
  code: string;
  programId: number;
  programLevelId: number;
  creditHours: number | null;
  isCompulsory: boolean;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
  program: { id: number; name: string; code: string };
  programLevel: { id: number; levelNumber: number; label: string };
  courseDisciplines: {
    id: number;
    discipline: { id: number; name: string; code: string };
  }[];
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
// T027: Create Course (with CourseDiscipline links)
// ============================================

export async function createCourse(
  input: CreateCourseInput
): Promise<ActionResult<{ id: number; disciplineLinks: number }>> {
  const adminCheck = await verifyAdminAccess();
  if (typeof adminCheck === "object") {
    return { success: false, error: adminCheck.error };
  }

  const validation = createCourseSchema.safeParse(input);
  if (!validation.success) {
    return { success: false, error: validation.error.errors[0].message };
  }

  const { name, code, programId, programLevelId, creditHours, isCompulsory, disciplineIds } =
    validation.data;

  try {
    // Check unique code
    const existingCode = await prisma.course.findUnique({ where: { code } });
    if (existingCode) {
      return { success: false, error: "A course with this code already exists" };
    }

    // Verify program exists
    const program = await prisma.program.findUnique({ where: { id: programId } });
    if (!program) {
      return { success: false, error: "Program not found" };
    }

    // Verify program level exists and belongs to program
    const level = await prisma.programLevel.findUnique({ where: { id: programLevelId } });
    if (!level || level.programId !== programId) {
      return { success: false, error: "Invalid program level for this program" };
    }

    // Create course + CourseDiscipline links in transaction
    const result = await prisma.$transaction(async (tx) => {
      const course = await tx.course.create({
        data: {
          name,
          code,
          programId,
          programLevelId,
          creditHours: creditHours ?? null,
          isCompulsory,
        },
      });

      // Create CourseDiscipline links
      await tx.courseDiscipline.createMany({
        data: disciplineIds.map((disciplineId) => ({
          courseId: course.id,
          disciplineId,
        })),
      });

      return { id: course.id, disciplineLinks: disciplineIds.length };
    });

    revalidatePath("/dashboard/admin/academic/courses");
    return { success: true, data: result };
  } catch (error) {
    console.error("Error creating course:", error);
    return { success: false, error: "Failed to create course" };
  }
}

// ============================================
// T027: Update Course
// ============================================

export async function updateCourse(
  input: UpdateCourseInput
): Promise<ActionResult<{ id: number }>> {
  const adminCheck = await verifyAdminAccess();
  if (typeof adminCheck === "object") {
    return { success: false, error: adminCheck.error };
  }

  const validation = updateCourseSchema.safeParse(input);
  if (!validation.success) {
    return { success: false, error: validation.error.errors[0].message };
  }

  const { id, name, code, creditHours, isCompulsory, isActive } = validation.data;

  try {
    const existing = await prisma.course.findUnique({ where: { id } });
    if (!existing) {
      return { success: false, error: "Course not found" };
    }

    if (code && code !== existing.code) {
      const conflict = await prisma.course.findUnique({ where: { code } });
      if (conflict) {
        return { success: false, error: "A course with this code already exists" };
      }
    }

    await prisma.course.update({
      where: { id },
      data: {
        ...(name !== undefined && { name }),
        ...(code !== undefined && { code }),
        ...(creditHours !== undefined && { creditHours }),
        ...(isCompulsory !== undefined && { isCompulsory }),
        ...(isActive !== undefined && { isActive }),
      },
    });

    revalidatePath("/dashboard/admin/academic/courses");
    return { success: true, data: { id } };
  } catch (error) {
    console.error("Error updating course:", error);
    return { success: false, error: "Failed to update course" };
  }
}

// ============================================
// T027: Toggle Course Active
// ============================================

export async function toggleCourseActive(
  input: ToggleCourseActiveInput
): Promise<ActionResult<{ id: number; isActive: boolean }>> {
  const adminCheck = await verifyAdminAccess();
  if (typeof adminCheck === "object") {
    return { success: false, error: adminCheck.error };
  }

  const validation = toggleCourseActiveSchema.safeParse(input);
  if (!validation.success) {
    return { success: false, error: validation.error.errors[0].message };
  }

  const { id } = validation.data;

  try {
    const existing = await prisma.course.findUnique({ where: { id } });
    if (!existing) {
      return { success: false, error: "Course not found" };
    }

    const updated = await prisma.course.update({
      where: { id },
      data: { isActive: !existing.isActive },
      select: { id: true, isActive: true },
    });

    revalidatePath("/dashboard/admin/academic/courses");
    return { success: true, data: updated };
  } catch (error) {
    console.error("Error toggling course status:", error);
    return { success: false, error: "Failed to update course status" };
  }
}

// ============================================
// T027: Manage CourseDisciplines (full replacement)
// ============================================

export async function manageCourseDisciplines(
  input: ManageCourseDisciplinesInput
): Promise<ActionResult<{ disciplineLinks: number }>> {
  const adminCheck = await verifyAdminAccess();
  if (typeof adminCheck === "object") {
    return { success: false, error: adminCheck.error };
  }

  const validation = manageCourseDisciplinesSchema.safeParse(input);
  if (!validation.success) {
    return { success: false, error: validation.error.errors[0].message };
  }

  const { courseId, disciplineIds } = validation.data;

  try {
    const existing = await prisma.course.findUnique({ where: { id: courseId } });
    if (!existing) {
      return { success: false, error: "Course not found" };
    }

    // Full replacement in transaction: delete all, then create new
    await prisma.$transaction(async (tx) => {
      await tx.courseDiscipline.deleteMany({ where: { courseId } });
      await tx.courseDiscipline.createMany({
        data: disciplineIds.map((disciplineId) => ({
          courseId,
          disciplineId,
        })),
      });
    });

    revalidatePath("/dashboard/admin/academic/courses");
    return { success: true, data: { disciplineLinks: disciplineIds.length } };
  } catch (error) {
    console.error("Error managing course disciplines:", error);
    return { success: false, error: "Failed to update course disciplines" };
  }
}

// ============================================
// T027: List Courses (with discipline filter)
// ============================================

export async function listCourses(
  disciplineId?: number
): Promise<ActionResult<CourseWithRelations[]>> {
  const adminCheck = await verifyAdminAccess();
  if (typeof adminCheck === "object") {
    return { success: false, error: adminCheck.error };
  }

  try {
    const courses = await prisma.course.findMany({
      where: disciplineId
        ? { courseDisciplines: { some: { disciplineId } } }
        : undefined,
      orderBy: { createdAt: "desc" },
      include: {
        program: { select: { id: true, name: true, code: true } },
        programLevel: { select: { id: true, levelNumber: true, label: true } },
        courseDisciplines: {
          include: {
            discipline: { select: { id: true, name: true, code: true } },
          },
        },
      },
    });

    return { success: true, data: courses };
  } catch (error) {
    console.error("Error listing courses:", error);
    return { success: false, error: "Failed to fetch courses" };
  }
}

// ============================================
// Helper: List Program Levels (for CourseForm dropdowns)
// ============================================

export async function listProgramLevels(
  programId: number
): Promise<ActionResult<{ id: number; levelNumber: number; label: string }[]>> {
  const adminCheck = await verifyAdminAccess();
  if (typeof adminCheck === "object") {
    return { success: false, error: adminCheck.error };
  }

  try {
    const levels = await prisma.programLevel.findMany({
      where: { programId },
      select: { id: true, levelNumber: true, label: true },
      orderBy: { levelNumber: "asc" },
    });

    return { success: true, data: levels };
  } catch (error) {
    console.error("Error listing program levels:", error);
    return { success: false, error: "Failed to fetch program levels" };
  }
}
