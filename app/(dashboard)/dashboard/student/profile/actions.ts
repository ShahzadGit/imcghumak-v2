// ============================================
// T039, T040: Student Profile Server Actions
// US3A: Student Completes Profile
// ============================================

"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  savePersonalInfoSchema,
  saveContactSchema,
  saveGuardianSchema,
  addAcademicRecordSchema,
  updateAcademicRecordSchema,
  deleteAcademicRecordSchema,
  adminEditProfileSchema,
  type SavePersonalInfoInput,
  type SaveContactInput,
  type SaveGuardianInput,
  type AddAcademicRecordInput,
  type UpdateAcademicRecordInput,
  type DeleteAcademicRecordInput,
  type AdminEditProfileInput,
} from "@/lib/validations/student-profile";

// ============================================
// Types
// ============================================

export type ActionResult<T = void> =
  | { success: true; data: T }
  | { success: false; error: string };

export type AcademicRecordItem = {
  id: number;
  degreeName: string | null;
  boardName: string | null;
  passingYear: number | null;
  boardRollNo: string | null;
  totalMarks: number | null;
  marksObtained: number | null;
  grade: string | null;
};

export type TabCompletion = {
  personal: boolean;
  contact: boolean;
  guardian: boolean;
  academicRecords: boolean;
};

export type ClaimableProfile = {
  studentId: string;
  fullName: string;
  cnic: string;
  contact: string | null;
  guardianName: string | null;
  applicationCount: number;
};

export type StudentProfile = {
  id: string;
  fullName: string;
  status: string;
  profileLocked: boolean;
  // Personal
  dob: Date | null;
  gender: string | null;
  cnic: string | null;
  avatar: string | null;
  boardOrUniReg: string | null;
  // Contact
  contact: string | null;
  contactWtp: string | null;
  presentAddress: string | null;
  // Guardian
  guardianName: string | null;
  guardianContact: string | null;
  guardianCNIC: string | null;
  guardianOccupation: string | null;
  guardianAddress: string | null;
  // Academic Records
  academicRecords: AcademicRecordItem[];
  // Completion
  isComplete: boolean;
  tabCompletion: TabCompletion;
};

// ============================================
// Helpers
// ============================================

function computeTabCompletion(student: {
  fullName: string;
  dob: Date | null;
  gender: string | null;
  cnic: string | null;
  contact: string | null;
  guardianName: string | null;
  guardianContact: string | null;
  _count?: { academicRecords: number };
  academicRecords?: unknown[];
}): TabCompletion {
  const academicCount =
    student._count?.academicRecords ?? student.academicRecords?.length ?? 0;

  return {
    personal: !!(student.fullName && student.dob && student.gender && student.cnic),
    contact: !!student.contact,
    guardian: !!(student.guardianName && student.guardianContact),
    academicRecords: academicCount > 0,
  };
}

function isProfileComplete(tab: TabCompletion): boolean {
  return tab.personal && tab.contact && tab.guardian && tab.academicRecords;
}

async function getStudentForCurrentUser() {
  const session = await auth();
  if (!session?.user?.id) return null;

  const student = await prisma.student.findUnique({
    where: { userId: session.user.id },
    include: {
      academicRecords: {
        orderBy: { passingYear: "desc" },
      },
    },
  });

  return student;
}

type VerifiedStudent = NonNullable<Awaited<ReturnType<typeof getStudentForCurrentUser>>>;

async function verifyStudentApplicant(): Promise<
  { error: string } | { student: VerifiedStudent }
> {
  const student = await getStudentForCurrentUser();
  if (!student) {
    return { error: "Student profile not found" } as const;
  }
  if (student.status !== "APPLICANT") {
    return { error: "Profile is locked. Only APPLICANT status allows editing." } as const;
  }

  // Check if this student was linked via an approved claim (admin-created profile)
  const approvedClaim = await prisma.profileClaimRequest.findFirst({
    where: { targetStudentId: student.id, status: "APPROVED" },
    select: { id: true },
  });
  if (approvedClaim) {
    return { error: "Profile is locked. This profile was created by the administration and cannot be edited." } as const;
  }

  return { student } as const;
}

// ============================================
// T039: getProfile — Full profile with tab completion
// ============================================

export async function getProfile(): Promise<ActionResult<StudentProfile>> {
  const session = await auth();
  if (!session?.user?.id) {
    return { success: false, error: "Unauthorized" };
  }

  const student = await prisma.student.findUnique({
    where: { userId: session.user.id },
    include: {
      academicRecords: {
        orderBy: { passingYear: "desc" },
      },
    },
  });

  if (!student) {
    return { success: false, error: "Student profile not found" };
  }

  // Check if profile was linked via approved claim → locked
  const approvedClaim = await prisma.profileClaimRequest.findFirst({
    where: { targetStudentId: student.id, status: "APPROVED" },
    select: { id: true },
  });

  const tabCompletion = computeTabCompletion(student);

  return {
    success: true,
    data: {
      id: student.id,
      fullName: student.fullName,
      status: student.status,
      profileLocked: !!approvedClaim,
      dob: student.dob,
      gender: student.gender,
      cnic: student.cnic,
      avatar: student.avatar,
      boardOrUniReg: student.boardOrUniReg,
      contact: student.contact,
      contactWtp: student.contactWtp,
      presentAddress: student.presentAddress,
      guardianName: student.guardianName,
      guardianContact: student.guardianContact,
      guardianCNIC: student.guardianCNIC,
      guardianOccupation: student.guardianOccupation,
      guardianAddress: student.guardianAddress,
      academicRecords: student.academicRecords.map((r) => ({
        id: r.id,
        degreeName: r.degreeName,
        boardName: r.boardName,
        passingYear: r.passingYear,
        boardRollNo: r.boardRollNo,
        totalMarks: r.totalMarks,
        marksObtained: r.marksObtained,
        grade: r.grade,
      })),
      isComplete: isProfileComplete(tabCompletion),
      tabCompletion,
    },
  };
}

// ============================================
// T039: savePersonalInfo
// ============================================

export type SavePersonalInfoResult =
  | ActionResult<void>
  | { success: false; error: string; claimable: ClaimableProfile };

export async function savePersonalInfo(
  input: unknown
): Promise<SavePersonalInfoResult> {
  const result = await verifyStudentApplicant();
  if ("error" in result) {
    return { success: false, error: result.error };
  }

  const parsed = savePersonalInfoSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message };
  }

  const { student } = result;
  const data = parsed.data;

  // Check CNIC uniqueness (exclude current student)
  if (data.cnic) {
    const existing = await prisma.student.findUnique({
      where: { cnic: data.cnic },
      select: { id: true, userId: true, fullName: true, contact: true, guardianName: true, _count: { select: { admissionApplications: true } } },
    });
    if (existing && existing.id !== student.id) {
      // If the matching student is a manual entry (no userId), offer to claim it
      if (existing.userId === null) {
        return {
          success: false,
          error: "CLAIM_AVAILABLE",
          claimable: {
            studentId: existing.id,
            fullName: existing.fullName,
            cnic: data.cnic,
            contact: existing.contact,
            guardianName: existing.guardianName,
            applicationCount: existing._count.admissionApplications,
          },
        } as ActionResult<void> & { claimable: ClaimableProfile };
      }
      return { success: false, error: "This CNIC is already registered to another student" };
    }
  }

  // Check boardOrUniReg uniqueness (exclude current student)
  const boardOrUniRegValue = data.boardOrUniReg || null;
  if (boardOrUniRegValue) {
    const existing = await prisma.student.findUnique({
      where: { boardOrUniReg: boardOrUniRegValue },
      select: { id: true },
    });
    if (existing && existing.id !== student.id) {
      return { success: false, error: "This Board/University registration number is already registered to another student" };
    }
  }

  await prisma.student.update({
    where: { id: student.id },
    data: {
      fullName: data.fullName,
      dob: data.dob,
      gender: data.gender,
      cnic: data.cnic,
      avatar: data.avatar || null,
      boardOrUniReg: boardOrUniRegValue,
    },
  });

  revalidatePath("/dashboard/student/profile");
  return { success: true, data: undefined };
}

// ============================================
// T039: saveContact
// ============================================

export async function saveContact(
  input: unknown
): Promise<ActionResult<void>> {
  const result = await verifyStudentApplicant();
  if ("error" in result) {
    return { success: false, error: result.error };
  }

  const parsed = saveContactSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message };
  }

  const { student } = result;
  const data = parsed.data;

  await prisma.student.update({
    where: { id: student.id },
    data: {
      contact: data.contact,
      contactWtp: data.contactWtp || null,
      presentAddress: data.presentAddress || null,
    },
  });

  revalidatePath("/dashboard/student/profile");
  return { success: true, data: undefined };
}

// ============================================
// T039: saveGuardian
// ============================================

export async function saveGuardian(
  input: unknown
): Promise<ActionResult<void>> {
  const result = await verifyStudentApplicant();
  if ("error" in result) {
    return { success: false, error: result.error };
  }

  const parsed = saveGuardianSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message };
  }

  const { student } = result;
  const data = parsed.data;

  await prisma.student.update({
    where: { id: student.id },
    data: {
      guardianName: data.guardianName,
      guardianContact: data.guardianContact,
      guardianCNIC: data.guardianCNIC || null,
      guardianOccupation: data.guardianOccupation || null,
      guardianAddress: data.guardianAddress || null,
    },
  });

  revalidatePath("/dashboard/student/profile");
  return { success: true, data: undefined };
}

// ============================================
// T039: addAcademicRecord
// ============================================

export async function addAcademicRecord(
  input: unknown
): Promise<ActionResult<{ id: number }>> {
  const result = await verifyStudentApplicant();
  if ("error" in result) {
    return { success: false, error: result.error };
  }

  const parsed = addAcademicRecordSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message };
  }

  const { student } = result;
  const data = parsed.data;

  const record = await prisma.academicRecord.create({
    data: {
      studentId: student.id,
      degreeName: data.degreeName,
      boardName: data.boardName,
      passingYear: data.passingYear,
      boardRollNo: data.boardRollNo || null,
      totalMarks: data.totalMarks,
      marksObtained: data.marksObtained,
      grade: data.grade || null,
    },
  });

  revalidatePath("/dashboard/student/profile");
  return { success: true, data: { id: record.id } };
}

// ============================================
// T039: updateAcademicRecord
// ============================================

export async function updateAcademicRecord(
  input: unknown
): Promise<ActionResult<void>> {
  const result = await verifyStudentApplicant();
  if ("error" in result) {
    return { success: false, error: result.error };
  }

  const parsed = updateAcademicRecordSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message };
  }

  const { student } = result;
  const data = parsed.data;

  // Verify the record belongs to this student
  const existing = await prisma.academicRecord.findFirst({
    where: { id: data.id, studentId: student.id },
  });
  if (!existing) {
    return { success: false, error: "Academic record not found" };
  }

  await prisma.academicRecord.update({
    where: { id: data.id },
    data: {
      degreeName: data.degreeName,
      boardName: data.boardName,
      passingYear: data.passingYear,
      boardRollNo: data.boardRollNo || null,
      totalMarks: data.totalMarks,
      marksObtained: data.marksObtained,
      grade: data.grade || null,
    },
  });

  revalidatePath("/dashboard/student/profile");
  return { success: true, data: undefined };
}

// ============================================
// T039: deleteAcademicRecord
// ============================================

export async function deleteAcademicRecord(
  input: unknown
): Promise<ActionResult<void>> {
  const result = await verifyStudentApplicant();
  if ("error" in result) {
    return { success: false, error: result.error };
  }

  const parsed = deleteAcademicRecordSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message };
  }

  const { student } = result;

  // Verify the record belongs to this student
  const existing = await prisma.academicRecord.findFirst({
    where: { id: parsed.data.id, studentId: student.id },
  });
  if (!existing) {
    return { success: false, error: "Academic record not found" };
  }

  await prisma.academicRecord.delete({
    where: { id: parsed.data.id },
  });

  revalidatePath("/dashboard/student/profile");
  return { success: true, data: undefined };
}

// ============================================
// T040: adminEditProfile — No status restriction
// ============================================

export async function adminEditProfile(
  input: unknown
): Promise<ActionResult<void>> {
  const session = await auth();
  if (!session?.user || !["ADMIN", "STAFF"].includes(session.user.role)) {
    return { success: false, error: "Unauthorized" };
  }

  const parsed = adminEditProfileSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message };
  }

  const { studentId, ...fields } = parsed.data;

  const student = await prisma.student.findUnique({
    where: { id: studentId },
    select: { id: true },
  });
  if (!student) {
    return { success: false, error: "Student not found" };
  }

  // Check CNIC uniqueness if provided
  if (fields.cnic) {
    const existing = await prisma.student.findUnique({
      where: { cnic: fields.cnic },
      select: { id: true },
    });
    if (existing && existing.id !== studentId) {
      return { success: false, error: "This CNIC is already registered to another student" };
    }
  }

  // Build update data, only including provided fields
  const updateData: Record<string, unknown> = {};
  if (fields.fullName !== undefined) updateData.fullName = fields.fullName;
  if (fields.dob !== undefined) updateData.dob = fields.dob;
  if (fields.gender !== undefined) updateData.gender = fields.gender;
  if (fields.cnic !== undefined) updateData.cnic = fields.cnic;
  if (fields.contact !== undefined) updateData.contact = fields.contact;
  if (fields.contactWtp !== undefined) updateData.contactWtp = fields.contactWtp || null;
  if (fields.presentAddress !== undefined) updateData.presentAddress = fields.presentAddress || null;
  if (fields.guardianName !== undefined) updateData.guardianName = fields.guardianName;
  if (fields.guardianContact !== undefined) updateData.guardianContact = fields.guardianContact;
  if (fields.guardianCNIC !== undefined) updateData.guardianCNIC = fields.guardianCNIC || null;
  if (fields.guardianOccupation !== undefined) updateData.guardianOccupation = fields.guardianOccupation || null;
  if (fields.guardianAddress !== undefined) updateData.guardianAddress = fields.guardianAddress || null;

  if (Object.keys(updateData).length === 0) {
    return { success: false, error: "No fields to update" };
  }

  await prisma.student.update({
    where: { id: studentId },
    data: updateData,
  });

  revalidatePath("/dashboard/student/profile");
  return { success: true, data: undefined };
}
