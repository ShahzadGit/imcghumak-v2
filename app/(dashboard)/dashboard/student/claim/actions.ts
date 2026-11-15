// ============================================
// Student Profile Claim Actions
// Student searches by CNIC and claims a manual profile
// ============================================

"use server";

import { z } from "zod";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

// ============================================
// Types
// ============================================

type ActionResult<T = void> =
  | { success: true; data: T }
  | { success: false; error: string };

export type ClaimSearchResult = {
  studentId: string;
  fullName: string;
  cnic: string;
  contact: string | null;
  guardianName: string | null;
  applicationCount: number;
};

export type ClaimStatus = {
  hasPendingClaim: boolean;
  claim?: {
    id: string;
    targetStudentName: string;
    targetStudentCnic: string | null;
    status: string;
    requestedAt: Date;
  };
  hasStudentRecord: boolean;
};

// ============================================
// Helper: Verify Student Access
// ============================================

async function verifyStudentAccess(): Promise<string | { error: string }> {
  const session = await auth();
  if (!session?.user) {
    return { error: "Unauthorized: Please sign in" };
  }
  if (session.user.role !== "STUDENT" && session.user.role !== "ADMIN") {
    return { error: "Forbidden: Student access required" };
  }
  return session.user.id;
}

// ============================================
// Get Claim Status — check if student has existing claim or record
// ============================================

export async function getClaimStatus(): Promise<ActionResult<ClaimStatus>> {
  const userId = await verifyStudentAccess();
  if (typeof userId !== "string") return { success: false, error: userId.error };

  try {
    // Check if user already has a student record
    const existingStudent = await prisma.student.findUnique({
      where: { userId },
      select: { id: true },
    });

    // Check for any pending claim
    const pendingClaim = await prisma.profileClaimRequest.findFirst({
      where: { claimantUserId: userId, status: "PENDING" },
      select: {
        id: true,
        status: true,
        requestedAt: true,
        targetStudent: {
          select: { fullName: true, cnic: true },
        },
      },
    });

    return {
      success: true,
      data: {
        hasPendingClaim: !!pendingClaim,
        claim: pendingClaim
          ? {
              id: pendingClaim.id,
              targetStudentName: pendingClaim.targetStudent.fullName,
              targetStudentCnic: pendingClaim.targetStudent.cnic,
              status: pendingClaim.status,
              requestedAt: pendingClaim.requestedAt,
            }
          : undefined,
        hasStudentRecord: !!existingStudent,
      },
    };
  } catch (error) {
    console.error("Error getting claim status:", error);
    return { success: false, error: "Failed to check claim status" };
  }
}

// ============================================
// Search by CNIC — find manual students matching CNIC
// ============================================

export async function searchByCnic(
  cnic: string
): Promise<ActionResult<ClaimSearchResult | null>> {
  const userId = await verifyStudentAccess();
  if (typeof userId !== "string") return { success: false, error: userId.error };

  if (!cnic || !/^\d{13}$/.test(cnic.trim())) {
    return { success: false, error: "CNIC must be exactly 13 digits" };
  }

  try {
    // Only find manual students (userId = null) not yet linked
    const student = await prisma.student.findFirst({
      where: {
        cnic: cnic.trim(),
        userId: null,
      },
      select: {
        id: true,
        fullName: true,
        cnic: true,
        contact: true,
        guardianName: true,
        _count: { select: { admissionApplications: true } },
      },
    });

    if (!student) {
      return { success: true, data: null };
    }

    return {
      success: true,
      data: {
        studentId: student.id,
        fullName: student.fullName,
        cnic: student.cnic!,
        contact: student.contact,
        guardianName: student.guardianName,
        applicationCount: student._count.admissionApplications,
      },
    };
  } catch (error) {
    console.error("Error searching CNIC:", error);
    return { success: false, error: "Failed to search CNIC" };
  }
}

// ============================================
// Submit Claim Request
// ============================================

export async function submitClaimRequest(
  targetStudentId: string
): Promise<ActionResult<{ claimId: string }>> {
  const userId = await verifyStudentAccess();
  if (typeof userId !== "string") return { success: false, error: userId.error };

  // T088: Zod validation for target student ID (Student.id is a cuid)
  if (!z.string().cuid().safeParse(targetStudentId).success) {
    return { success: false, error: "A valid student ID is required" };
  }

  try {
    // Check for existing pending claim
    const existingClaim = await prisma.profileClaimRequest.findFirst({
      where: { claimantUserId: userId, status: "PENDING" },
      select: { id: true },
    });

    if (existingClaim) {
      return { success: false, error: "You already have a pending claim request. Please wait for admin review." };
    }

    // Verify target student is a manual entry (userId = null)
    const targetStudent = await prisma.student.findUnique({
      where: { id: targetStudentId },
      select: { id: true, userId: true, fullName: true },
    });

    if (!targetStudent) {
      return { success: false, error: "Student profile not found" };
    }

    if (targetStudent.userId !== null) {
      return { success: false, error: "This profile is already linked to another account" };
    }

    // Create claim request
    const claim = await prisma.profileClaimRequest.create({
      data: {
        claimantUserId: userId,
        targetStudentId: targetStudentId,
        status: "PENDING",
      },
    });

    return { success: true, data: { claimId: claim.id } };
  } catch (error) {
    console.error("Error submitting claim:", error);
    return { success: false, error: "Failed to submit claim request" };
  }
}
