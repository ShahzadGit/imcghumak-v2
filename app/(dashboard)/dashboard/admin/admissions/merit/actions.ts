// ============================================
// T078: Merit List Server Actions
// US7: Generate merit list, approve top N, manual overrides
// ============================================

"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  generateMeritListSchema,
  approveTopNSchema,
  meritOverrideSchema,
  type GenerateMeritListInput,
  type ApproveTopNInput,
  type MeritOverrideInput,
} from "@/lib/validations/admin-applications";

// ============================================
// Types
// ============================================

export type ActionResult<T = void> =
  | { success: true; data: T }
  | { success: false; error: string };

export type MeritListEntry = {
  rank: number;
  applicationId: string;
  studentId: string;
  fullName: string;
  cnic: string | null;
  preferenceOrder: number;
  applicationDate: Date;
  decisionDate: Date | null;
  status: string;
  source: string;
  marksObtained: number | null;
  totalMarks: number | null;
  percentage: number | null;
  degreeName: string | null;
};

export type MeritListResult = {
  entries: MeritListEntry[];
  windowId: number;
  windowLabel: string;
  maxSeats: number | null;
  totalPending: number;
  totalApproved: number;
  totalRejected: number;
};

export type ClosedWindowOption = {
  id: number;
  label: string;
  maxSeats: number | null;
};

// ============================================
// Helper: Verify Admin/Staff Access
// ============================================

async function verifyAdminAccess(): Promise<string | { error: string }> {
  const session = await auth();
  if (!session?.user) {
    return { error: "Unauthorized: Please sign in" };
  }
  if (session.user.role !== "ADMIN" && session.user.role !== "STAFF") {
    return { error: "Forbidden: Admin/Staff access required" };
  }
  return session.user.id;
}

const REVALIDATE_PATH = "/dashboard/admin/admissions/merit";

// ============================================
// Get Closed Windows (for selector)
// ============================================

export async function getClosedWindows(): Promise<ActionResult<ClosedWindowOption[]>> {
  const userId = await verifyAdminAccess();
  if (typeof userId !== "string") return { success: false, error: userId.error };

  try {
    const windows = await prisma.admissionWindow.findMany({
      where: { status: "CLOSED" },
      select: {
        id: true,
        maxSeats: true,
        program: { select: { name: true, code: true } },
        discipline: { select: { name: true, code: true } },
        session: { select: { name: true } },
      },
      orderBy: { createdAt: "desc" },
    });

    return {
      success: true,
      data: windows.map((w) => ({
        id: w.id,
        label: `${w.program.code} - ${w.discipline.code} (${w.session.name})`,
        maxSeats: w.maxSeats,
      })),
    };
  } catch (error) {
    console.error("Error fetching closed windows:", error);
    return { success: false, error: "Failed to fetch closed windows" };
  }
}

// ============================================
// T078: Generate Merit List (US7)
// Ranks PENDING applications by best AcademicRecord percentage
// Tie-breaking by applicationDate (earlier first)
// Students with no records appear at bottom with N/A
// ============================================

export async function generateMeritList(
  input: GenerateMeritListInput
): Promise<ActionResult<MeritListResult>> {
  const userId = await verifyAdminAccess();
  if (typeof userId !== "string") return { success: false, error: userId.error };

  const parsed = generateMeritListSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.errors[0].message };
  }

  const { windowId } = parsed.data;

  try {
    // Verify window exists and is CLOSED
    const window = await prisma.admissionWindow.findUnique({
      where: { id: windowId },
      select: {
        id: true,
        status: true,
        maxSeats: true,
        program: { select: { name: true, code: true } },
        discipline: { select: { name: true, code: true } },
        session: { select: { name: true } },
      },
    });

    if (!window) {
      return { success: false, error: "Window not found" };
    }

    if (window.status !== "CLOSED") {
      return {
        success: false,
        error: "Merit list can only be generated for CLOSED windows",
      };
    }

    // Fetch all applications for this window with student academic records
    const applications = await prisma.admissionApplication.findMany({
      where: { admissionWindowId: windowId },
      select: {
        id: true,
        studentId: true,
        preferenceOrder: true,
        applicationDate: true,
        decisionDate: true,
        status: true,
        source: true,
        student: {
          select: {
            id: true,
            fullName: true,
            cnic: true,
            academicRecords: {
              select: {
                degreeName: true,
                totalMarks: true,
                marksObtained: true,
              },
            },
          },
        },
      },
    });

    // Compute merit percentage for each application
    const entriesWithMerit = applications.map((app) => {
      // Find best academic record by percentage
      let bestRecord: {
        degreeName: string | null;
        totalMarks: number | null;
        marksObtained: number | null;
        percentage: number | null;
      } | null = null;

      for (const record of app.student.academicRecords) {
        if (
          record.totalMarks != null &&
          record.marksObtained != null &&
          record.totalMarks > 0
        ) {
          const pct = (record.marksObtained / record.totalMarks) * 100;
          if (!bestRecord || (bestRecord.percentage !== null && pct > bestRecord.percentage)) {
            bestRecord = {
              degreeName: record.degreeName,
              totalMarks: record.totalMarks,
              marksObtained: record.marksObtained,
              percentage: pct,
            };
          }
        }
      }

      return {
        applicationId: app.id,
        studentId: app.studentId,
        fullName: app.student.fullName,
        cnic: app.student.cnic,
        preferenceOrder: app.preferenceOrder,
        applicationDate: app.applicationDate,
        decisionDate: app.decisionDate,
        status: app.status,
        source: app.source,
        marksObtained: bestRecord?.marksObtained ?? null,
        totalMarks: bestRecord?.totalMarks ?? null,
        percentage: bestRecord?.percentage ?? null,
        degreeName: bestRecord?.degreeName ?? null,
      };
    });

    // Sort: by percentage DESC (nulls last), then applicationDate ASC (tie-breaking)
    entriesWithMerit.sort((a, b) => {
      // Both null → sort by date
      if (a.percentage === null && b.percentage === null) {
        return a.applicationDate.getTime() - b.applicationDate.getTime();
      }
      // Nulls go to bottom
      if (a.percentage === null) return 1;
      if (b.percentage === null) return -1;
      // Higher percentage first
      if (b.percentage !== a.percentage) {
        return b.percentage - a.percentage;
      }
      // Tie-breaking: earlier application date first (FR-038)
      return a.applicationDate.getTime() - b.applicationDate.getTime();
    });

    // Assign ranks (shared rank for tied percentages)
    let currentRank = 1;
    const entries: MeritListEntry[] = entriesWithMerit.map((entry, index) => {
      if (index > 0) {
        const prev = entriesWithMerit[index - 1];
        // Same percentage = shared rank
        if (
          entry.percentage !== null &&
          prev.percentage !== null &&
          Math.abs(entry.percentage - prev.percentage) < 0.001
        ) {
          // Keep currentRank the same
        } else {
          currentRank = index + 1;
        }
      }
      return { rank: currentRank, ...entry };
    });

    // Count stats
    const totalPending = entries.filter((e) => e.status === "PENDING").length;
    const totalApproved = entries.filter((e) => e.status === "APPROVED").length;
    const totalRejected = entries.filter((e) => e.status === "REJECTED").length;

    const windowLabel = `${window.program.code} - ${window.discipline.code} (${window.session.name})`;

    return {
      success: true,
      data: {
        entries,
        windowId,
        windowLabel,
        maxSeats: window.maxSeats,
        totalPending,
        totalApproved,
        totalRejected,
      },
    };
  } catch (error) {
    console.error("Error generating merit list:", error);
    return { success: false, error: "Failed to generate merit list" };
  }
}

// ============================================
// T078: Approve Top N (US7 — FR-039)
// Atomically approves the top N PENDING applications by merit rank
// Only PENDING applications are approved; already-processed are skipped
// ============================================

export async function approveTopN(
  input: ApproveTopNInput
): Promise<ActionResult<{ processed: number; skipped: number; warning?: string }>> {
  const userId = await verifyAdminAccess();
  if (typeof userId !== "string") return { success: false, error: userId.error };

  const parsed = approveTopNSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.errors[0].message };
  }

  const { windowId, count, remarks } = parsed.data;

  try {
    // Verify window is CLOSED
    const window = await prisma.admissionWindow.findUnique({
      where: { id: windowId },
      select: { id: true, status: true, maxSeats: true },
    });

    if (!window) {
      return { success: false, error: "Window not found" };
    }

    if (window.status !== "CLOSED") {
      return { success: false, error: "Can only approve from CLOSED window merit list" };
    }

    // Generate the merit-ranked list to determine top N
    const applications = await prisma.admissionApplication.findMany({
      where: { admissionWindowId: windowId },
      select: {
        id: true,
        status: true,
        applicationDate: true,
        student: {
          select: {
            academicRecords: {
              select: { totalMarks: true, marksObtained: true },
            },
          },
        },
      },
    });

    // Compute merit and sort (same logic as generateMeritList)
    const withMerit = applications.map((app) => {
      let bestPct: number | null = null;
      for (const record of app.student.academicRecords) {
        if (record.totalMarks != null && record.marksObtained != null && record.totalMarks > 0) {
          const pct = (record.marksObtained / record.totalMarks) * 100;
          if (bestPct === null || pct > bestPct) bestPct = pct;
        }
      }
      return { ...app, percentage: bestPct };
    });

    withMerit.sort((a, b) => {
      if (a.percentage === null && b.percentage === null) {
        return a.applicationDate.getTime() - b.applicationDate.getTime();
      }
      if (a.percentage === null) return 1;
      if (b.percentage === null) return -1;
      if (b.percentage !== a.percentage) return b.percentage - a.percentage;
      return a.applicationDate.getTime() - b.applicationDate.getTime();
    });

    // Take top N, but only PENDING ones count
    const topN: string[] = [];
    let considered = 0;
    for (const app of withMerit) {
      if (topN.length >= count) break;
      considered++;
      if (app.status === "PENDING") {
        topN.push(app.id);
      }
    }

    if (topN.length === 0) {
      return {
        success: true,
        data: {
          processed: 0,
          skipped: considered,
          warning: "No PENDING applications found in the top ranks.",
        },
      };
    }

    // Check seat limit warning
    let warning: string | undefined;
    if (window.maxSeats !== null) {
      const currentApproved = await prisma.admissionApplication.count({
        where: { admissionWindowId: windowId, status: "APPROVED" },
      });
      const totalAfter = currentApproved + topN.length;
      if (totalAfter > window.maxSeats) {
        warning = `This will result in ${totalAfter} approvals, exceeding the seat limit of ${window.maxSeats}.`;
      }
    }

    // Atomic transaction: update all + create status history
    const now = new Date();
    await prisma.$transaction([
      ...topN.map((id) =>
        prisma.admissionApplication.update({
          where: { id },
          data: {
            status: "APPROVED",
            decisionDate: now,
            remarks: remarks || undefined,
          },
        })
      ),
      ...topN.map((id) =>
        prisma.applicationStatusHistory.create({
          data: {
            applicationId: id,
            fromStatus: "PENDING",
            toStatus: "APPROVED",
            changedById: userId,
            remarks: remarks ? `[Merit Top ${count}] ${remarks}` : `[Merit Top ${count}]`,
          },
        })
      ),
    ]);

    const skipped = considered - topN.length;

    revalidatePath(REVALIDATE_PATH);
    revalidatePath("/dashboard/admin/admissions/applications");

    return {
      success: true,
      data: { processed: topN.length, skipped, warning },
    };
  } catch (error) {
    console.error("Error approving top N:", error);
    return { success: false, error: "Failed to approve top N applications" };
  }
}

// ============================================
// T078: Merit Override — Individual Approve/Reject (US7 — FR-040)
// Admin can approve or reject any individual from the merit list context
// ============================================

export async function meritOverride(
  input: MeritOverrideInput
): Promise<ActionResult<{ status: string; warning?: string }>> {
  const userId = await verifyAdminAccess();
  if (typeof userId !== "string") return { success: false, error: userId.error };

  const parsed = meritOverrideSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.errors[0].message };
  }

  const { applicationId, action, remarks } = parsed.data;

  try {
    const app = await prisma.admissionApplication.findUnique({
      where: { id: applicationId },
      select: {
        id: true,
        status: true,
        admissionWindowId: true,
        admissionWindow: {
          select: {
            status: true,
            maxSeats: true,
            applications: {
              where: { status: "APPROVED" },
              select: { id: true },
            },
          },
        },
      },
    });

    if (!app) {
      return { success: false, error: "Application not found" };
    }

    if (app.admissionWindow.status !== "CLOSED") {
      return { success: false, error: "Merit overrides only allowed on CLOSED windows" };
    }

    // Seat limit warning for approvals
    let warning: string | undefined;
    if (action === "APPROVED" && app.admissionWindow.maxSeats !== null) {
      const approvedCount = app.admissionWindow.applications.length;
      if (approvedCount >= app.admissionWindow.maxSeats) {
        const excess = approvedCount - app.admissionWindow.maxSeats + 1;
        warning = `This will exceed the seat limit by ${excess}.`;
      }
    }

    const previousStatus = app.status;

    await prisma.$transaction([
      prisma.admissionApplication.update({
        where: { id: applicationId },
        data: {
          status: action,
          decisionDate: new Date(),
          remarks: remarks || undefined,
        },
      }),
      prisma.applicationStatusHistory.create({
        data: {
          applicationId,
          fromStatus: previousStatus,
          toStatus: action,
          changedById: userId,
          remarks: remarks ? `[Merit Override] ${remarks}` : "[Merit Override]",
        },
      }),
    ]);

    revalidatePath(REVALIDATE_PATH);
    revalidatePath("/dashboard/admin/admissions/applications");

    return {
      success: true,
      data: { status: action, warning },
    };
  } catch (error) {
    console.error("Error processing merit override:", error);
    return { success: false, error: "Failed to process merit override" };
  }
}
