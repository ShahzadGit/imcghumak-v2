// ============================================
// T025 (004-academic-setup): enrollment confirmation server actions
// US1; FR-010–FR-016, FR-018. Contract: specs/004-academic-setup/contracts/p0-enrollment.ts
// Order in every action: requirePermission → Zod → transaction (+ audit) → revalidatePath
// ============================================

"use server";

import { Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/academic-setup/require-permission";
import { confirmOne, EnrollmentError, reverseOne } from "@/lib/academic-setup/enrollment";
import type { ActionResult, BulkResult } from "@/lib/academic-setup/types";
import {
  confirmEnrollmentSchema,
  listEnrollableSchema,
  reverseEnrollmentSchema,
  type ConfirmEnrollmentInput,
  type ListEnrollableInput,
  type ReverseEnrollmentInput,
} from "@/lib/validations/enrollment";

const ENROLLMENT_PATH = "/dashboard/admin/academic-setup/enrollment";

// ============================================
// Types (contract P0)
// ============================================

export type EnrollableApplication = {
  applicationId: string;
  session: { id: number; name: string };
  program: { id: number; code: string };
  programLevel: { id: number; label: string };
  discipline: { id: number; code: string };
  electives: string[];
  inactiveCourses: string[];
};

export type EnrollableApplicant = {
  studentId: string;
  fullName: string;
  cnic: string | null;
  /** More than one item means the user must pick one (FR-014). */
  approvedApplications: EnrollableApplication[];
};

export type EnrolledStudent = {
  enrollmentId: string;
  studentId: string;
  fullName: string;
  session: string;
  programLevel: string;
  discipline: string;
  canReverse: boolean;
};

export type EnrollmentFilterOptions = {
  sessions: { id: number; name: string; isActive: boolean }[];
  programs: { id: number; code: string }[];
  levels: { id: number; programId: number; label: string }[];
  disciplines: { id: number; code: string; name: string }[];
};

// ============================================
// listEnrollableApplicants — permission: enrollment.list (FR-010, FR-014)
// ============================================

export async function listEnrollableApplicants(
  input: ListEnrollableInput
): Promise<ActionResult<{ items: EnrollableApplicant[]; total: number }>> {
  const grant = await requirePermission("enrollment.list");
  if (!grant.ok) return { success: false, error: grant.error, code: grant.code };

  const parsed = listEnrollableSchema.safeParse(input);
  if (!parsed.success) return { success: false, error: parsed.error.errors[0].message, code: "VALIDATION" };
  const { sessionId, programId, programLevelId, disciplineId, search, page, pageSize } = parsed.data;

  try {
    const apps = await prisma.admissionApplication.findMany({
      where: {
        status: "APPROVED",
        admissionWindow: {
          ...(sessionId && { sessionId }),
          ...(programId && { programId }),
          ...(disciplineId && { disciplineId }),
        },
        ...(search && {
          student: {
            OR: [
              { fullName: { contains: search, mode: "insensitive" as const } },
              { cnic: { contains: search } },
            ],
          },
        }),
      },
      select: {
        id: true,
        preferenceOrder: true,
        student: {
          select: {
            id: true,
            fullName: true,
            cnic: true,
            enrollments: { select: { sessionId: true } },
          },
        },
        admissionWindow: {
          select: {
            session: { select: { id: true, name: true } },
            program: { select: { id: true, code: true } },
            discipline: { select: { id: true, code: true } },
          },
        },
        courseSelections: {
          where: { isApproved: true },
          select: {
            isCompulsory: true,
            course: {
              select: {
                name: true,
                isActive: true,
                programLevel: { select: { id: true, label: true } },
              },
            },
          },
        },
      },
      orderBy: [{ student: { fullName: "asc" } }, { preferenceOrder: "asc" }],
    });

    const byStudent = new Map<string, EnrollableApplicant>();
    for (const app of apps) {
      const session = app.admissionWindow.session;
      // Already enrolled in this application's session → not enrollable (FR-010, FR-013)
      if (app.student.enrollments.some((e) => e.sessionId === session.id)) continue;

      const level = app.courseSelections[0]?.course.programLevel;
      if (!level) continue; // no approved courses — nothing to enroll
      if (programLevelId && level.id !== programLevelId) continue;

      const entry =
        byStudent.get(app.student.id) ??
        ({
          studentId: app.student.id,
          fullName: app.student.fullName,
          cnic: app.student.cnic,
          approvedApplications: [],
        } satisfies EnrollableApplicant);
      entry.approvedApplications.push({
        applicationId: app.id,
        session,
        program: app.admissionWindow.program,
        programLevel: level,
        discipline: app.admissionWindow.discipline,
        electives: app.courseSelections.filter((s) => !s.isCompulsory).map((s) => s.course.name),
        inactiveCourses: app.courseSelections.filter((s) => !s.course.isActive).map((s) => s.course.name),
      });
      byStudent.set(app.student.id, entry);
    }

    const all = [...byStudent.values()];
    const items = all.slice((page - 1) * pageSize, page * pageSize);
    return { success: true, data: { items, total: all.length } };
  } catch (error) {
    console.error("Error listing enrollable applicants:", error);
    return { success: false, error: "Failed to load applicants", code: "INTERNAL" };
  }
}

// ============================================
// confirmEnrollment — permission: enrollment.confirm (FR-011–FR-013, FR-015, FR-018)
// One transaction per student; results collected (partial success allowed)
// ============================================

export async function confirmEnrollment(input: ConfirmEnrollmentInput): Promise<ActionResult<BulkResult<string>>> {
  const grant = await requirePermission("enrollment.confirm");
  if (!grant.ok) return { success: false, error: grant.error, code: grant.code };

  const parsed = confirmEnrollmentSchema.safeParse(input);
  if (!parsed.success) return { success: false, error: parsed.error.errors[0].message, code: "VALIDATION" };
  const { items, skipInactiveCourses } = parsed.data;

  const result: BulkResult<string> = { succeeded: [], failed: [], warnings: [] };

  for (const item of items) {
    try {
      const outcome = await prisma.$transaction((tx) =>
        confirmOne(tx, { ...item, actorId: grant.userId, skipInactiveCourses })
      );
      result.succeeded.push(item.studentId);
      for (const message of outcome.warnings) result.warnings.push({ key: item.studentId, message });
    } catch (error) {
      if (error instanceof EnrollmentError) {
        result.failed.push({ key: item.studentId, error: error.message, code: error.code });
      } else if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        // Another user enrolled the student at the same moment (FR-013)
        result.failed.push({ key: item.studentId, error: "Already enrolled in this session", code: "CONFLICT" });
      } else {
        console.error("Error confirming enrollment:", error);
        result.failed.push({ key: item.studentId, error: "Failed to enroll this student", code: "INTERNAL" });
      }
    }
  }

  if (result.succeeded.length > 0) revalidatePath(ENROLLMENT_PATH);
  return { success: true, data: result };
}

// ============================================
// reverseEnrollment — permission: enrollment.reverse (ADMIN only, FR-016)
// ============================================

export async function reverseEnrollment(
  input: ReverseEnrollmentInput
): Promise<ActionResult<{ studentStatus: "ADMITTED" | "ENROLLED" }>> {
  const grant = await requirePermission("enrollment.reverse");
  if (!grant.ok) return { success: false, error: grant.error, code: grant.code };

  const parsed = reverseEnrollmentSchema.safeParse(input);
  if (!parsed.success) return { success: false, error: parsed.error.errors[0].message, code: "VALIDATION" };

  try {
    const outcome = await prisma.$transaction((tx) =>
      reverseOne(tx, { enrollmentId: parsed.data.enrollmentId, actorId: grant.userId, reason: parsed.data.reason })
    );
    revalidatePath(ENROLLMENT_PATH);
    return { success: true, data: outcome };
  } catch (error) {
    if (error instanceof EnrollmentError) return { success: false, error: error.message, code: error.code };
    console.error("Error reversing enrollment:", error);
    return { success: false, error: "Failed to reverse the enrollment", code: "INTERNAL" };
  }
}

// ============================================
// listRecentEnrollments — permission: enrollment.list
// Unsectioned enrollments of a session (the ones that can still be reversed)
// ============================================

export async function listRecentEnrollments(input: {
  sessionId?: number;
}): Promise<ActionResult<EnrolledStudent[]>> {
  const grant = await requirePermission("enrollment.list");
  if (!grant.ok) return { success: false, error: grant.error, code: grant.code };

  const sessionId = Number(input.sessionId) || undefined;
  try {
    const rows = await prisma.studentEnrollment.findMany({
      where: { sectionId: null, ...(sessionId && { sessionId }) },
      select: {
        id: true,
        studentId: true,
        rollNumber: true,
        student: { select: { fullName: true } },
        session: { select: { name: true } },
        programLevel: { select: { label: true, program: { select: { code: true } } } },
        discipline: { select: { code: true } },
        _count: { select: { monthlyAttendance: true, results: true } },
      },
      orderBy: { enrolledAt: "desc" },
      take: 200,
    });
    return {
      success: true,
      data: rows.map((r) => ({
        enrollmentId: r.id,
        studentId: r.studentId,
        fullName: r.student.fullName,
        session: r.session.name,
        programLevel: `${r.programLevel.program.code}-${r.programLevel.label}`,
        discipline: r.discipline.code,
        canReverse: r.rollNumber === null && r._count.monthlyAttendance === 0 && r._count.results === 0,
      })),
    };
  } catch (error) {
    console.error("Error listing enrollments:", error);
    return { success: false, error: "Failed to load enrollments", code: "INTERNAL" };
  }
}

// ============================================
// getEnrollmentFilterOptions — permission: enrollment.list
// ============================================

export async function getEnrollmentFilterOptions(): Promise<ActionResult<EnrollmentFilterOptions>> {
  const grant = await requirePermission("enrollment.list");
  if (!grant.ok) return { success: false, error: grant.error, code: grant.code };

  try {
    const [sessions, programs, levels, disciplines] = await Promise.all([
      prisma.academicSession.findMany({
        select: { id: true, name: true, isActive: true },
        orderBy: { startDate: "desc" },
      }),
      prisma.program.findMany({ where: { isActive: true }, select: { id: true, code: true }, orderBy: { code: "asc" } }),
      prisma.programLevel.findMany({
        select: { id: true, programId: true, label: true },
        orderBy: [{ programId: "asc" }, { levelNumber: "asc" }],
      }),
      prisma.discipline.findMany({
        where: { isActive: true },
        select: { id: true, code: true, name: true },
        orderBy: { code: "asc" },
      }),
    ]);
    return { success: true, data: { sessions, programs, levels, disciplines } };
  } catch (error) {
    console.error("Error loading enrollment filters:", error);
    return { success: false, error: "Failed to load filters", code: "INTERNAL" };
  }
}
