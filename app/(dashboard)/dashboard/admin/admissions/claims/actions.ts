// ============================================
// T074: Claim Flow Server Actions (US5A)
// Admin manages profile claim requests
// ============================================

"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

// T088: Zod validation for claim ID (ProfileClaimRequest.id is a cuid)
const claimIdSchema = z.string().cuid("Invalid claim ID");

// ============================================
// Types
// ============================================

export type ActionResult<T = void> =
  | { success: true; data: T }
  | { success: false; error: string };

export type ClaimRequestItem = {
  id: string;
  claimant: { id: string; name: string; email: string };
  targetStudent: {
    id: string;
    fullName: string;
    cnic: string | null;
    applicationCount: number;
  };
  status: "PENDING" | "APPROVED" | "REJECTED";
  requestedAt: Date;
  reviewedBy: { name: string } | null;
  reviewedAt: Date | null;
};

// ============================================
// Helper: Verify Admin Access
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

const REVALIDATE_PATH = "/dashboard/admin/admissions/claims";

// ============================================
// T074: List Claim Requests
// ============================================

export async function listClaimRequests(
  statusFilter?: "PENDING" | "APPROVED" | "REJECTED" | "ALL"
): Promise<ActionResult<ClaimRequestItem[]>> {
  const userId = await verifyAdminAccess();
  if (typeof userId !== "string") return { success: false, error: userId.error };

  try {
    const where = statusFilter && statusFilter !== "ALL" ? { status: statusFilter } : {};

    const claims = await prisma.profileClaimRequest.findMany({
      where,
      orderBy: [{ status: "asc" }, { requestedAt: "desc" }],
      select: {
        id: true,
        status: true,
        requestedAt: true,
        reviewedAt: true,
        claimant: {
          select: { id: true, name: true, email: true },
        },
        targetStudent: {
          select: {
            id: true,
            fullName: true,
            cnic: true,
            _count: { select: { admissionApplications: true } },
          },
        },
        reviewedBy: {
          select: { name: true },
        },
      },
    });

    return {
      success: true,
      data: claims.map((c) => ({
        id: c.id,
        claimant: {
          id: c.claimant.id,
          name: c.claimant.name || "Unknown",
          email: c.claimant.email,
        },
        targetStudent: {
          id: c.targetStudent.id,
          fullName: c.targetStudent.fullName,
          cnic: c.targetStudent.cnic,
          applicationCount: c.targetStudent._count.admissionApplications,
        },
        status: c.status as ClaimRequestItem["status"],
        requestedAt: c.requestedAt,
        reviewedBy: c.reviewedBy ? { name: c.reviewedBy.name || "Unknown" } : null,
        reviewedAt: c.reviewedAt,
      })),
    };
  } catch (error) {
    console.error("Error listing claim requests:", error);
    return { success: false, error: "Failed to fetch claim requests" };
  }
}

// ============================================
// T074: Approve Claim Request
// Links targetStudent to claimant's user account
// ============================================

export async function approveClaim(
  claimId: string
): Promise<ActionResult<{ studentId: string }>> {
  const userId = await verifyAdminAccess();
  if (typeof userId !== "string") return { success: false, error: userId.error };

  if (!claimIdSchema.safeParse(claimId).success) {
    return { success: false, error: "A valid claim ID is required" };
  }

  try {
    const claim = await prisma.profileClaimRequest.findUnique({
      where: { id: claimId },
      select: {
        id: true,
        status: true,
        claimantUserId: true,
        targetStudentId: true,
        targetStudent: {
          select: { userId: true },
        },
      },
    });

    if (!claim) {
      return { success: false, error: "Claim request not found" };
    }

    if (claim.status !== "PENDING") {
      return { success: false, error: `Claim is already ${claim.status.toLowerCase()}` };
    }

    // Ensure target student isn't already linked to a user
    if (claim.targetStudent.userId) {
      return {
        success: false,
        error: "This student profile is already linked to a user account",
      };
    }

    // Approve: delete auto-created student (from signup), link manual student to user
    await prisma.$transaction(async (tx) => {
      // If claimant already has an auto-created Student (from signup), delete it
      // so the manual (admin-created) profile can be linked instead
      const existingStudentForUser = await tx.student.findUnique({
        where: { userId: claim.claimantUserId },
        select: { id: true },
      });

      if (existingStudentForUser) {
        // Delete academic records tied to the auto-created student first
        await tx.academicRecord.deleteMany({
          where: { studentId: existingStudentForUser.id },
        });
        // Delete the auto-created student
        await tx.student.delete({
          where: { id: existingStudentForUser.id },
        });
      }

      // Link manual student to the claimant's user account
      await tx.student.update({
        where: { id: claim.targetStudentId },
        data: { userId: claim.claimantUserId },
      });

      // Update claim status
      await tx.profileClaimRequest.update({
        where: { id: claimId },
        data: {
          status: "APPROVED",
          reviewedById: userId,
          reviewedAt: new Date(),
        },
      });

      // Reject any other pending claims for the same student
      await tx.profileClaimRequest.updateMany({
        where: {
          targetStudentId: claim.targetStudentId,
          status: "PENDING",
          id: { not: claimId },
        },
        data: {
          status: "REJECTED",
          reviewedById: userId,
          reviewedAt: new Date(),
        },
      });
    });

    revalidatePath(REVALIDATE_PATH);

    return { success: true, data: { studentId: claim.targetStudentId } };
  } catch (error) {
    console.error("Error approving claim:", error);
    return { success: false, error: "Failed to approve claim" };
  }
}

// ============================================
// T074: Reject Claim Request
// Creates a new Student for the claimant
// ============================================

export async function rejectClaim(
  claimId: string
): Promise<ActionResult<{ newStudentId: string }>> {
  const userId = await verifyAdminAccess();
  if (typeof userId !== "string") return { success: false, error: userId.error };

  if (!claimIdSchema.safeParse(claimId).success) {
    return { success: false, error: "A valid claim ID is required" };
  }

  try {
    const claim = await prisma.profileClaimRequest.findUnique({
      where: { id: claimId },
      select: {
        id: true,
        status: true,
        claimantUserId: true,
        claimant: { select: { name: true } },
      },
    });

    if (!claim) {
      return { success: false, error: "Claim request not found" };
    }

    if (claim.status !== "PENDING") {
      return { success: false, error: `Claim is already ${claim.status.toLowerCase()}` };
    }

    // Check if claimant already has a student profile (created elsewhere)
    const existingStudent = await prisma.student.findUnique({
      where: { userId: claim.claimantUserId },
      select: { id: true },
    });

    const result = await prisma.$transaction(async (tx) => {
      let newStudentId = existingStudent?.id;

      // Only create new student if claimant doesn't have one
      if (!existingStudent) {
        const newStudent = await tx.student.create({
          data: {
            userId: claim.claimantUserId,
            fullName: claim.claimant.name || "Unknown",
            status: "APPLICANT",
            cnic: null, // No CNIC — they failed to claim the manual profile
          },
        });
        newStudentId = newStudent.id;
      }

      // Update claim status
      await tx.profileClaimRequest.update({
        where: { id: claimId },
        data: {
          status: "REJECTED",
          reviewedById: userId,
          reviewedAt: new Date(),
        },
      });

      return { newStudentId: newStudentId! };
    });

    revalidatePath(REVALIDATE_PATH);

    return { success: true, data: result };
  } catch (error) {
    console.error("Error rejecting claim:", error);
    return { success: false, error: "Failed to reject claim" };
  }
}
