// ============================================
// T047: Admission Window Server Actions
// US2: Admin Opens Admission Window
// ============================================

"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  createWindowSchema,
  updateWindowStatusSchema,
  updateWindowSchema,
  listWindowsSchema,
  validWindowTransitions,
  type CreateWindowInput,
  type UpdateWindowStatusInput,
  type UpdateWindowInput,
  type ListWindowsInput,
} from "@/lib/validations/admission-window";

// ============================================
// Types
// ============================================

export type ActionResult<T = void> =
  | { success: true; data: T }
  | { success: false; error: string };

export type WindowListItem = {
  id: number;
  program: { id: number; name: string; code: string };
  discipline: { id: number; name: string; code: string };
  session: { id: number; name: string };
  openedBy: { id: string; name: string | null };
  maxSeats: number | null;
  startDate: Date;
  endDate: Date;
  status: string;
  createdAt: Date;
  applicationCount: number;
  approvedCount: number;
};

export type WindowDetail = WindowListItem & {
  pendingCount: number;
  rejectedCount: number;
  availableSeats: number | null;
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

const REVALIDATE_PATH = "/dashboard/admin/admissions/windows";

// ============================================
// Get Disciplines for a Program
// Uses ProgramDiscipline join table
// ============================================

export type DisciplineOption = { id: number; name: string; code: string };

export async function getDisciplinesForProgram(
  programId: number
): Promise<ActionResult<DisciplineOption[]>> {
  const adminCheck = await verifyAdminAccess();
  if (typeof adminCheck === "object") {
    return { success: false, error: adminCheck.error };
  }

  if (!programId || programId <= 0) {
    return { success: false, error: "Invalid program ID" };
  }

  try {
    const programDisciplines = await prisma.programDiscipline.findMany({
      where: { programId },
      select: {
        discipline: {
          select: { id: true, name: true, code: true, isActive: true },
        },
      },
      orderBy: { discipline: { name: "asc" } },
    });

    const data = programDisciplines
      .filter((pd) => pd.discipline.isActive)
      .map((pd) => ({
        id: pd.discipline.id,
        name: pd.discipline.name,
        code: pd.discipline.code,
      }));

    return { success: true, data };
  } catch (error) {
    console.error("Error fetching disciplines for program:", error);
    return { success: false, error: "Failed to fetch disciplines" };
  }
}

// ============================================
// T047: Create Window
// ============================================

export async function createWindow(
  input: CreateWindowInput
): Promise<ActionResult<{ id: number; status: string }>> {
  const adminCheck = await verifyAdminAccess();
  if (typeof adminCheck === "object") {
    return { success: false, error: adminCheck.error };
  }

  const validation = createWindowSchema.safeParse(input);
  if (!validation.success) {
    return { success: false, error: validation.error.errors[0].message };
  }

  const { programId, disciplineId, sessionId, maxSeats, startDate, endDate } =
    validation.data;

  try {
    // Verify referenced entities exist and are active
    const [program, discipline, session] = await Promise.all([
      prisma.program.findUnique({ where: { id: programId }, select: { id: true, isActive: true } }),
      prisma.discipline.findUnique({ where: { id: disciplineId }, select: { id: true, isActive: true } }),
      prisma.academicSession.findUnique({ where: { id: sessionId }, select: { id: true, isActive: true } }),
    ]);

    if (!program) return { success: false, error: "Program not found" };
    if (!program.isActive) return { success: false, error: "Program is inactive" };
    if (!discipline) return { success: false, error: "Discipline not found" };
    if (!discipline.isActive) return { success: false, error: "Discipline is inactive" };
    if (!session) return { success: false, error: "Academic session not found" };

    // Check uniqueness: one window per program+discipline+session
    const existing = await prisma.admissionWindow.findUnique({
      where: {
        programId_disciplineId_sessionId: {
          programId,
          disciplineId,
          sessionId,
        },
      },
    });

    if (existing) {
      return {
        success: false,
        error: "An admission window already exists for this Program, Discipline, and Session combination",
      };
    }

    const window = await prisma.admissionWindow.create({
      data: {
        programId,
        disciplineId,
        sessionId,
        openedById: adminCheck,
        maxSeats: maxSeats ?? null,
        startDate,
        endDate,
        status: "DRAFT",
      },
      select: { id: true, status: true },
    });

    revalidatePath(REVALIDATE_PATH);
    return { success: true, data: { id: window.id, status: window.status } };
  } catch (error) {
    console.error("Error creating admission window:", error);
    return { success: false, error: "Failed to create admission window" };
  }
}

// ============================================
// T047: Update Window Status (Lifecycle)
// DRAFT→OPEN, DRAFT→CANCELLED, OPEN→CLOSED, OPEN→CANCELLED
// CANCEL auto-rejects PENDING applications
// ============================================

export async function updateWindowStatus(
  input: UpdateWindowStatusInput
): Promise<
  ActionResult<{
    previousStatus: string;
    newStatus: string;
    applicationsRejected?: number;
    warning?: string;
  }>
> {
  const adminCheck = await verifyAdminAccess();
  if (typeof adminCheck === "object") {
    return { success: false, error: adminCheck.error };
  }

  const validation = updateWindowStatusSchema.safeParse(input);
  if (!validation.success) {
    return { success: false, error: validation.error.errors[0].message };
  }

  const { id, status: newStatus } = validation.data;

  try {
    const window = await prisma.admissionWindow.findUnique({
      where: { id },
      select: {
        id: true,
        status: true,
        _count: {
          select: {
            applications: true,
          },
        },
      },
    });

    if (!window) {
      return { success: false, error: "Admission window not found" };
    }

    const currentStatus = window.status;

    // Validate transition
    const allowed = validWindowTransitions[currentStatus];
    if (!allowed || !allowed.includes(newStatus)) {
      return {
        success: false,
        error: `Cannot transition from ${currentStatus} to ${newStatus}`,
      };
    }

    // Handle CANCELLED: auto-reject PENDING applications
    if (newStatus === "CANCELLED") {
      const result = await prisma.$transaction(async (tx) => {
        // Count approved apps for warning
        const approvedCount = await tx.admissionApplication.count({
          where: { admissionWindowId: id, status: "APPROVED" },
        });

        // Find all PENDING applications
        const pendingApps = await tx.admissionApplication.findMany({
          where: { admissionWindowId: id, status: "PENDING" },
          select: { id: true },
        });

        // Reject all PENDING applications
        if (pendingApps.length > 0) {
          await tx.admissionApplication.updateMany({
            where: { admissionWindowId: id, status: "PENDING" },
            data: {
              status: "REJECTED",
              decisionDate: new Date(),
              remarks: "Admission window cancelled.",
            },
          });

          // Create ApplicationStatusHistory for each auto-rejected app
          await tx.applicationStatusHistory.createMany({
            data: pendingApps.map((app) => ({
              applicationId: app.id,
              fromStatus: "PENDING",
              toStatus: "REJECTED",
              changedById: null, // system action
              remarks: "Admission window cancelled.",
            })),
          });
        }

        // Update window status
        await tx.admissionWindow.update({
          where: { id },
          data: { status: newStatus },
        });

        return {
          applicationsRejected: pendingApps.length,
          warning:
            approvedCount > 0
              ? `This window has ${approvedCount} approved application(s).`
              : undefined,
        };
      });

      revalidatePath(REVALIDATE_PATH);
      return {
        success: true,
        data: {
          previousStatus: currentStatus,
          newStatus,
          applicationsRejected: result.applicationsRejected,
          warning: result.warning,
        },
      };
    }

    // Simple status transition (DRAFT→OPEN, OPEN→CLOSED)
    await prisma.admissionWindow.update({
      where: { id },
      data: { status: newStatus },
    });

    revalidatePath(REVALIDATE_PATH);
    return {
      success: true,
      data: { previousStatus: currentStatus, newStatus },
    };
  } catch (error) {
    console.error("Error updating window status:", error);
    return { success: false, error: "Failed to update window status" };
  }
}

// ============================================
// T047: Update Window Details (DRAFT only)
// ============================================

export async function updateWindowDetails(
  input: UpdateWindowInput
): Promise<ActionResult<{ id: number }>> {
  const adminCheck = await verifyAdminAccess();
  if (typeof adminCheck === "object") {
    return { success: false, error: adminCheck.error };
  }

  const validation = updateWindowSchema.safeParse(input);
  if (!validation.success) {
    return { success: false, error: validation.error.errors[0].message };
  }

  const { id, maxSeats, startDate, endDate } = validation.data;

  try {
    const window = await prisma.admissionWindow.findUnique({
      where: { id },
      select: { id: true, status: true, startDate: true, endDate: true },
    });

    if (!window) {
      return { success: false, error: "Admission window not found" };
    }

    if (window.status !== "DRAFT") {
      return {
        success: false,
        error: "Only DRAFT windows can be edited",
      };
    }

    // If only one date is provided, validate against existing
    const effectiveStart = startDate ?? window.startDate;
    const effectiveEnd = endDate ?? window.endDate;
    if (effectiveEnd <= effectiveStart) {
      return { success: false, error: "End date must be after start date" };
    }

    await prisma.admissionWindow.update({
      where: { id },
      data: {
        ...(maxSeats !== undefined && { maxSeats: maxSeats ?? null }),
        ...(startDate !== undefined && { startDate }),
        ...(endDate !== undefined && { endDate }),
      },
    });

    revalidatePath(REVALIDATE_PATH);
    return { success: true, data: { id } };
  } catch (error) {
    console.error("Error updating window details:", error);
    return { success: false, error: "Failed to update window details" };
  }
}

// ============================================
// T047: List Windows (with stats)
// ============================================

export async function listWindows(
  input?: ListWindowsInput
): Promise<ActionResult<WindowListItem[]>> {
  const adminCheck = await verifyAdminAccess();
  if (typeof adminCheck === "object") {
    return { success: false, error: adminCheck.error };
  }

  const filters = input ? listWindowsSchema.safeParse(input) : null;
  if (filters && !filters.success) {
    return { success: false, error: filters.error.errors[0].message };
  }

  const where: Record<string, unknown> = {};
  if (filters?.data) {
    if (filters.data.programId) where.programId = filters.data.programId;
    if (filters.data.disciplineId) where.disciplineId = filters.data.disciplineId;
    if (filters.data.sessionId) where.sessionId = filters.data.sessionId;
    if (filters.data.status) where.status = filters.data.status;
  }

  try {
    const windows = await prisma.admissionWindow.findMany({
      where,
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        maxSeats: true,
        startDate: true,
        endDate: true,
        status: true,
        createdAt: true,
        program: { select: { id: true, name: true, code: true } },
        discipline: { select: { id: true, name: true, code: true } },
        session: { select: { id: true, name: true } },
        openedBy: { select: { id: true, name: true } },
        _count: { select: { applications: true } },
        applications: {
          where: { status: "APPROVED" },
          select: { id: true },
        },
      },
    });

    const data: WindowListItem[] = windows.map((w) => ({
      id: w.id,
      program: w.program,
      discipline: w.discipline,
      session: w.session,
      openedBy: w.openedBy,
      maxSeats: w.maxSeats,
      startDate: w.startDate,
      endDate: w.endDate,
      status: w.status,
      createdAt: w.createdAt,
      applicationCount: w._count.applications,
      approvedCount: w.applications.length,
    }));

    return { success: true, data };
  } catch (error) {
    console.error("Error listing windows:", error);
    return { success: false, error: "Failed to fetch admission windows" };
  }
}

// ============================================
// T047: Get Window Detail (with full stats)
// ============================================

export async function getWindowDetail(
  id: number
): Promise<ActionResult<WindowDetail>> {
  const adminCheck = await verifyAdminAccess();
  if (typeof adminCheck === "object") {
    return { success: false, error: adminCheck.error };
  }

  if (!id || id <= 0) {
    return { success: false, error: "Invalid window ID" };
  }

  try {
    const window = await prisma.admissionWindow.findUnique({
      where: { id },
      select: {
        id: true,
        maxSeats: true,
        startDate: true,
        endDate: true,
        status: true,
        createdAt: true,
        program: { select: { id: true, name: true, code: true } },
        discipline: { select: { id: true, name: true, code: true } },
        session: { select: { id: true, name: true } },
        openedBy: { select: { id: true, name: true } },
        _count: { select: { applications: true } },
      },
    });

    if (!window) {
      return { success: false, error: "Admission window not found" };
    }

    // Get application counts by status
    const [approvedCount, pendingCount, rejectedCount] = await Promise.all([
      prisma.admissionApplication.count({
        where: { admissionWindowId: id, status: "APPROVED" },
      }),
      prisma.admissionApplication.count({
        where: { admissionWindowId: id, status: "PENDING" },
      }),
      prisma.admissionApplication.count({
        where: { admissionWindowId: id, status: "REJECTED" },
      }),
    ]);

    const availableSeats =
      window.maxSeats !== null ? window.maxSeats - approvedCount : null;

    const data: WindowDetail = {
      id: window.id,
      program: window.program,
      discipline: window.discipline,
      session: window.session,
      openedBy: window.openedBy,
      maxSeats: window.maxSeats,
      startDate: window.startDate,
      endDate: window.endDate,
      status: window.status,
      createdAt: window.createdAt,
      applicationCount: window._count.applications,
      approvedCount,
      pendingCount,
      rejectedCount,
      availableSeats,
    };

    return { success: true, data };
  } catch (error) {
    console.error("Error fetching window detail:", error);
    return { success: false, error: "Failed to fetch window details" };
  }
}
