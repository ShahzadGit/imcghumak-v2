// ============================================
// T071: Manual Entry Server Actions (US5A)
// Admin creates manual Student + Application in one flow
// ============================================

"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { z } from "zod";

// ============================================
// Types
// ============================================

export type ActionResult<T = void> =
  | { success: true; data: T }
  | { success: false; error: string };

export type ManualEntryResult = {
  studentId: string;
  applications: { applicationId: string; windowLabel: string; preferenceOrder: number }[];
  warning?: string;
};

export type CnicCheckResult = {
  exists: boolean;
  student?: {
    id: string;
    fullName: string;
    userId: string | null;
    cnic: string | null;
    applicationCount: number;
  };
};

export type WindowOption = {
  id: number;
  program: { id: number; name: string; code: string; maxApplicationsPerStudent: number };
  discipline: { id: number; name: string; code: string };
  session: { id: number; name: string };
  maxSeats: number | null;
  status: string;
};

export type CourseOption = {
  id: number;
  name: string;
  code: string;
  creditHours: number | null;
  isCompulsory: boolean;
};

export type ElectiveLimits = { min: number; max: number };

export type ManualEntryListItem = {
  id: string;
  fullName: string;
  cnic: string | null;
  contact: string | null;
  gender: string | null;
  status: string;
  createdAt: Date;
  applicationCount: number;
  applications: {
    id: string;
    preferenceOrder: number;
    status: string;
    window: {
      program: string;
      discipline: string;
      session: string;
    };
  }[];
};

export type ManualEntryDetail = {
  id: string;
  fullName: string;
  dob: Date | null;
  gender: string | null;
  cnic: string | null;
  contact: string | null;
  contactWtp: string | null;
  presentAddress: string | null;
  boardOrUniReg: string | null;
  guardianName: string | null;
  guardianContact: string | null;
  guardianCNIC: string | null;
  guardianOccupation: string | null;
  guardianAddress: string | null;
  // Matches AcademicRecord model (Int id, nullable columns)
  academicRecords: {
    id: number;
    degreeName: string | null;
    boardName: string | null;
    passingYear: number | null;
    boardRollNo: string | null;
    totalMarks: number | null;
    marksObtained: number | null;
    grade: string | null;
  }[];
  admissionApplications: {
    id: string;
    preferenceOrder: number;
    status: string;
    source: string;
    admissionWindowId: number;
    courseSelections: { courseId: number; isCompulsory: boolean }[];
    admissionWindow: {
      id: number;
      program: { name: string };
      discipline: { name: string };
      session: { name: string };
    };
  }[];
};

// ============================================
// Validation Schemas
// ============================================

const choiceSchema = z.object({
  admissionWindowId: z.number().int().positive("Select an admission window"),
  preferenceOrder: z.coerce.number().int().positive().max(10),
  selectedElectiveCourseIds: z.array(z.number().int().positive()).default([]),
});

const manualEntrySchema = z.object({
  // Personal info
  fullName: z.string().min(2).max(200),
  dob: z.coerce.date(),
  gender: z.enum(["MALE", "FEMALE", "OTHER"]),
  cnic: z.string().regex(/^\d{13}$/, "CNIC must be exactly 13 digits"),
  // Contact
  contact: z.string().min(7).max(20),
  contactWtp: z.string().max(20).optional().or(z.literal("")),
  presentAddress: z.string().max(500).optional().or(z.literal("")),
  boardOrUniReg: z.string().max(50).optional().or(z.literal("")),
  // Guardian
  guardianName: z.string().min(2).max(200),
  guardianContact: z.string().min(7).max(20),
  guardianCNIC: z.string().optional().or(z.literal("")),
  guardianOccupation: z.string().max(100).optional().or(z.literal("")),
  guardianAddress: z.string().max(500).optional().or(z.literal("")),
  // Academic records (at least one)
  academicRecords: z
    .array(
      z.object({
        degreeName: z.string().min(1).max(200),
        boardName: z.string().min(1).max(200),
        passingYear: z.coerce.number().int().min(1950).max(new Date().getFullYear() + 1),
        boardRollNo: z.string().max(50).optional().or(z.literal("")),
        totalMarks: z.coerce.number().positive().max(10000),
        marksObtained: z.coerce.number().min(0).max(10000),
        grade: z.string().max(10).optional().or(z.literal("")),
      })
    )
    .min(1, "At least one academic record is required"),
  // Application choices (1 to 3)
  choices: z.array(choiceSchema).min(1, "At least one application choice is required").max(3),
});

type ManualEntryInput = z.infer<typeof manualEntrySchema>;

const manualApplicationSchema = z.object({
  studentId: z.string().min(1),
  choices: z.array(choiceSchema).min(1).max(3),
});

type ManualApplicationInput = z.infer<typeof manualApplicationSchema>;

const updateManualEntrySchema = z.object({
  studentId: z.string().min(1),
  fullName: z.string().min(2).max(200),
  dob: z.coerce.date(),
  gender: z.enum(["MALE", "FEMALE", "OTHER"]),
  cnic: z.string().regex(/^\d{13}$/, "CNIC must be exactly 13 digits"),
  contact: z.string().min(7).max(20),
  contactWtp: z.string().max(20).optional().or(z.literal("")),
  presentAddress: z.string().max(500).optional().or(z.literal("")),
  boardOrUniReg: z.string().max(50).optional().or(z.literal("")),
  guardianName: z.string().min(2).max(200),
  guardianContact: z.string().min(7).max(20),
  guardianCNIC: z.string().optional().or(z.literal("")),
  guardianOccupation: z.string().max(100).optional().or(z.literal("")),
  guardianAddress: z.string().max(500).optional().or(z.literal("")),
  academicRecords: z
    .array(
      z.object({
        id: z.string().optional(), // existing record id
        degreeName: z.string().min(1).max(200),
        boardName: z.string().min(1).max(200),
        passingYear: z.coerce.number().int().min(1950).max(new Date().getFullYear() + 1),
        boardRollNo: z.string().max(50).optional().or(z.literal("")),
        totalMarks: z.coerce.number().positive().max(10000),
        marksObtained: z.coerce.number().min(0).max(10000),
        grade: z.string().max(10).optional().or(z.literal("")),
      })
    )
    .min(1, "At least one academic record is required"),
});

type UpdateManualEntryInput = z.infer<typeof updateManualEntrySchema>;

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

const REVALIDATE_PATH = "/dashboard/admin/admissions/manual-entry";

// ============================================
// Helper: Validate a single choice against its window
// ============================================

async function validateChoice(
  choice: z.infer<typeof choiceSchema>,
  studentId: string | null,
  choiceIndex: number
): Promise<
  | {
      window: { id: number; programId: number; disciplineId: number; sessionId: number; maxSeats: number | null; maxApps: number };
      compulsoryCourseIds: number[];
    }
  | { error: string }
> {
  const window = await prisma.admissionWindow.findUnique({
    where: { id: choice.admissionWindowId },
    select: {
      id: true,
      status: true,
      programId: true,
      disciplineId: true,
      sessionId: true,
      maxSeats: true,
      program: { select: { maxApplicationsPerStudent: true } },
      applications: { where: { status: "APPROVED" }, select: { id: true } },
    },
  });

  if (!window) {
    return { error: `Choice ${choiceIndex + 1}: Admission window not found` };
  }

  if (window.status !== "OPEN" && window.status !== "DRAFT") {
    return { error: `Choice ${choiceIndex + 1}: Window is not open for applications` };
  }

  if (window.maxSeats !== null && window.applications.length >= window.maxSeats) {
    return { error: `Choice ${choiceIndex + 1}: No seats available` };
  }

  // Check existing applications count for this student in same program+session
  if (studentId) {
    const existingCount = await prisma.admissionApplication.count({
      where: {
        studentId,
        admissionWindow: { programId: window.programId, sessionId: window.sessionId },
      },
    });
    if (existingCount >= window.program.maxApplicationsPerStudent) {
      return { error: `Choice ${choiceIndex + 1}: Max applications reached for this program` };
    }

    // Check preference uniqueness
    const existingPref = await prisma.admissionApplication.findFirst({
      where: {
        studentId,
        preferenceOrder: choice.preferenceOrder,
        admissionWindow: { programId: window.programId, sessionId: window.sessionId },
      },
      select: { id: true },
    });
    if (existingPref) {
      return { error: `Choice ${choiceIndex + 1}: Preference order ${choice.preferenceOrder} already used` };
    }
  }

  // Validate electives
  const pd = await prisma.programDiscipline.findFirst({
    where: { programId: window.programId, disciplineId: window.disciplineId },
    select: { minElectives: true, maxElectives: true },
  });

  const minElectives = pd?.minElectives ?? 0;
  const maxElectives = pd?.maxElectives ?? 0;

  if (choice.selectedElectiveCourseIds.length < minElectives) {
    return { error: `Choice ${choiceIndex + 1}: Select at least ${minElectives} elective(s)` };
  }
  if (choice.selectedElectiveCourseIds.length > maxElectives) {
    return { error: `Choice ${choiceIndex + 1}: Select at most ${maxElectives} elective(s)` };
  }

  // Validate electives belong to discipline
  if (choice.selectedElectiveCourseIds.length > 0) {
    const validElectives = await prisma.courseDiscipline.findMany({
      where: {
        disciplineId: window.disciplineId,
        course: {
          programId: window.programId,
          isActive: true,
          isCompulsory: false,
          id: { in: choice.selectedElectiveCourseIds },
        },
      },
      select: { courseId: true },
    });
    const validIds = new Set(validElectives.map((v) => v.courseId));
    if (choice.selectedElectiveCourseIds.some((id) => !validIds.has(id))) {
      return { error: `Choice ${choiceIndex + 1}: Some courses not valid for this discipline` };
    }
  }

  // Get compulsory courses
  const compulsoryCourses = await prisma.courseDiscipline.findMany({
    where: {
      disciplineId: window.disciplineId,
      course: { programId: window.programId, isActive: true, isCompulsory: true },
    },
    select: { courseId: true },
  });

  return {
    window: {
      id: window.id,
      programId: window.programId,
      disciplineId: window.disciplineId,
      sessionId: window.sessionId,
      maxSeats: window.maxSeats,
      maxApps: window.program.maxApplicationsPerStudent,
    },
    compulsoryCourseIds: compulsoryCourses.map((c) => c.courseId),
  };
}

// ============================================
// T071: Check CNIC Exists
// ============================================

export async function checkCnicExists(
  cnic: string
): Promise<ActionResult<CnicCheckResult>> {
  const userId = await verifyAdminAccess();
  if (typeof userId !== "string") return { success: false, error: userId.error };

  if (!cnic || !/^\d{13}$/.test(cnic)) {
    return { success: false, error: "CNIC must be exactly 13 digits" };
  }

  try {
    const student = await prisma.student.findUnique({
      where: { cnic },
      select: {
        id: true,
        fullName: true,
        userId: true,
        cnic: true,
        _count: { select: { admissionApplications: true } },
      },
    });

    if (!student) {
      return { success: true, data: { exists: false } };
    }

    return {
      success: true,
      data: {
        exists: true,
        student: {
          id: student.id,
          fullName: student.fullName,
          userId: student.userId,
          cnic: student.cnic,
          applicationCount: student._count.admissionApplications,
        },
      },
    };
  } catch (error) {
    console.error("Error checking CNIC:", error);
    return { success: false, error: "Failed to check CNIC" };
  }
}

// ============================================
// T071: Create Manual Entry (new student + multiple applications)
// ============================================

export async function createManualEntry(
  input: ManualEntryInput
): Promise<ActionResult<ManualEntryResult>> {
  const userId = await verifyAdminAccess();
  if (typeof userId !== "string") return { success: false, error: userId.error };

  const validation = manualEntrySchema.safeParse(input);
  if (!validation.success) {
    return { success: false, error: validation.error.errors[0].message };
  }

  const data = validation.data;

  try {
    // Check for duplicate preferences within the batch
    const prefKeys = data.choices.map((c) => `${c.admissionWindowId}-${c.preferenceOrder}`);
    if (new Set(prefKeys).size !== prefKeys.length) {
      return { success: false, error: "Duplicate window + preference combination in choices" };
    }

    // Validate all choices
    const validatedChoices: { choice: z.infer<typeof choiceSchema>; compulsoryCourseIds: number[]; windowLabel: string }[] = [];
    for (let i = 0; i < data.choices.length; i++) {
      const result = await validateChoice(data.choices[i], null, i);
      if ("error" in result) {
        return { success: false, error: result.error };
      }
      // Build a label for the window
      const win = await prisma.admissionWindow.findUnique({
        where: { id: data.choices[i].admissionWindowId },
        select: {
          program: { select: { name: true } },
          discipline: { select: { name: true } },
          session: { select: { name: true } },
        },
      });
      validatedChoices.push({
        choice: data.choices[i],
        compulsoryCourseIds: result.compulsoryCourseIds,
        windowLabel: win ? `${win.program.name} — ${win.discipline.name} (${win.session.name})` : `Window ${data.choices[i].admissionWindowId}`,
      });
    }

    // Validate academic records marks
    for (const rec of data.academicRecords) {
      if (rec.marksObtained > rec.totalMarks) {
        return { success: false, error: `Marks obtained (${rec.marksObtained}) cannot exceed total marks (${rec.totalMarks})` };
      }
    }

    // Create Student + AcademicRecords + multiple Applications in one transaction
    const result = await prisma.$transaction(async (tx) => {
      const student = await tx.student.create({
        data: {
          userId: null,
          fullName: data.fullName,
          status: "APPLICANT",
          dob: data.dob,
          gender: data.gender,
          cnic: data.cnic,
          contact: data.contact,
          contactWtp: data.contactWtp || null,
          presentAddress: data.presentAddress || null,
          boardOrUniReg: data.boardOrUniReg || null,
          guardianName: data.guardianName,
          guardianContact: data.guardianContact,
          guardianCNIC: data.guardianCNIC || null,
          guardianOccupation: data.guardianOccupation || null,
          guardianAddress: data.guardianAddress || null,
        },
      });

      // Create academic records
      await tx.academicRecord.createMany({
        data: data.academicRecords.map((rec) => ({
          studentId: student.id,
          degreeName: rec.degreeName,
          boardName: rec.boardName,
          passingYear: rec.passingYear,
          boardRollNo: rec.boardRollNo || null,
          totalMarks: rec.totalMarks,
          marksObtained: rec.marksObtained,
          grade: rec.grade || null,
        })),
      });

      // Create applications for each choice
      const applications: { applicationId: string; windowLabel: string; preferenceOrder: number }[] = [];

      for (const vc of validatedChoices) {
        const application = await tx.admissionApplication.create({
          data: {
            studentId: student.id,
            admissionWindowId: vc.choice.admissionWindowId,
            preferenceOrder: vc.choice.preferenceOrder,
            status: "PENDING",
            source: "MANUAL",
            applicationDate: new Date(),
          },
        });

        // Create course selections
        const courseSelectionData = [
          ...vc.compulsoryCourseIds.map((courseId) => ({
            applicationId: application.id,
            courseId,
            isCompulsory: true,
          })),
          ...vc.choice.selectedElectiveCourseIds.map((courseId) => ({
            applicationId: application.id,
            courseId,
            isCompulsory: false,
          })),
        ];

        if (courseSelectionData.length > 0) {
          await tx.applicationCourseSelection.createMany({ data: courseSelectionData });
        }

        await tx.applicationStatusHistory.create({
          data: {
            applicationId: application.id,
            fromStatus: null,
            toStatus: "PENDING",
            changedById: userId,
            remarks: "Manual entry by admin",
          },
        });

        applications.push({
          applicationId: application.id,
          windowLabel: vc.windowLabel,
          preferenceOrder: vc.choice.preferenceOrder,
        });
      }

      return { studentId: student.id, applications };
    });

    revalidatePath(REVALIDATE_PATH);
    revalidatePath("/dashboard/admin/admissions/applications");

    return { success: true, data: result };
  } catch (error: unknown) {
    console.error("Error creating manual entry:", error);
    if (
      error &&
      typeof error === "object" &&
      "code" in error &&
      (error as { code: string }).code === "P2002"
    ) {
      return { success: false, error: "A student with this CNIC already exists. Use 'Add application for existing student' instead." };
    }
    return { success: false, error: "Failed to create manual entry" };
  }
}

// ============================================
// T071: Create Applications for Existing Manual Student
// ============================================

export async function createManualApplicationForExisting(
  input: ManualApplicationInput
): Promise<ActionResult<{ applications: { applicationId: string; preferenceOrder: number }[] }>> {
  const userId = await verifyAdminAccess();
  if (typeof userId !== "string") return { success: false, error: userId.error };

  const validation = manualApplicationSchema.safeParse(input);
  if (!validation.success) {
    return { success: false, error: validation.error.errors[0].message };
  }

  const { studentId, choices } = validation.data;

  try {
    const student = await prisma.student.findUnique({
      where: { id: studentId },
      select: { id: true, userId: true, fullName: true },
    });

    if (!student) {
      return { success: false, error: "Student not found" };
    }

    // Check for duplicate preferences within the batch
    const prefKeys = choices.map((c) => `${c.admissionWindowId}-${c.preferenceOrder}`);
    if (new Set(prefKeys).size !== prefKeys.length) {
      return { success: false, error: "Duplicate window + preference combination in choices" };
    }

    // Validate all choices
    const validatedChoices: { choice: z.infer<typeof choiceSchema>; compulsoryCourseIds: number[] }[] = [];
    for (let i = 0; i < choices.length; i++) {
      const result = await validateChoice(choices[i], studentId, i);
      if ("error" in result) {
        return { success: false, error: result.error };
      }
      validatedChoices.push({ choice: choices[i], compulsoryCourseIds: result.compulsoryCourseIds });
    }

    const result = await prisma.$transaction(async (tx) => {
      const applications: { applicationId: string; preferenceOrder: number }[] = [];

      for (const vc of validatedChoices) {
        const application = await tx.admissionApplication.create({
          data: {
            studentId,
            admissionWindowId: vc.choice.admissionWindowId,
            preferenceOrder: vc.choice.preferenceOrder,
            status: "PENDING",
            source: "MANUAL",
            applicationDate: new Date(),
          },
        });

        const courseSelectionData = [
          ...vc.compulsoryCourseIds.map((courseId) => ({
            applicationId: application.id,
            courseId,
            isCompulsory: true,
          })),
          ...vc.choice.selectedElectiveCourseIds.map((courseId) => ({
            applicationId: application.id,
            courseId,
            isCompulsory: false,
          })),
        ];

        if (courseSelectionData.length > 0) {
          await tx.applicationCourseSelection.createMany({ data: courseSelectionData });
        }

        await tx.applicationStatusHistory.create({
          data: {
            applicationId: application.id,
            fromStatus: null,
            toStatus: "PENDING",
            changedById: userId,
            remarks: "Manual entry by admin (existing student)",
          },
        });

        applications.push({ applicationId: application.id, preferenceOrder: vc.choice.preferenceOrder });
      }

      return { applications };
    });

    revalidatePath(REVALIDATE_PATH);
    revalidatePath("/dashboard/admin/admissions/applications");

    return { success: true, data: result };
  } catch (error) {
    console.error("Error creating manual application:", error);
    return { success: false, error: "Failed to create application" };
  }
}

// ============================================
// List Manual Entries
// ============================================

export async function listManualEntries(): Promise<ActionResult<ManualEntryListItem[]>> {
  const userId = await verifyAdminAccess();
  if (typeof userId !== "string") return { success: false, error: userId.error };

  try {
    const students = await prisma.student.findMany({
      where: { userId: null },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        fullName: true,
        cnic: true,
        contact: true,
        gender: true,
        status: true,
        createdAt: true,
        _count: { select: { admissionApplications: true } },
        admissionApplications: {
          select: {
            id: true,
            preferenceOrder: true,
            status: true,
            admissionWindow: {
              select: {
                program: { select: { name: true } },
                discipline: { select: { name: true } },
                session: { select: { name: true } },
              },
            },
          },
          orderBy: { preferenceOrder: "asc" },
        },
      },
    });

    return {
      success: true,
      data: students.map((s) => ({
        id: s.id,
        fullName: s.fullName,
        cnic: s.cnic,
        contact: s.contact,
        gender: s.gender,
        status: s.status,
        createdAt: s.createdAt,
        applicationCount: s._count.admissionApplications,
        applications: s.admissionApplications.map((a) => ({
          id: a.id,
          preferenceOrder: a.preferenceOrder,
          status: a.status,
          window: {
            program: a.admissionWindow.program.name,
            discipline: a.admissionWindow.discipline.name,
            session: a.admissionWindow.session.name,
          },
        })),
      })),
    };
  } catch (error) {
    console.error("Error listing manual entries:", error);
    return { success: false, error: "Failed to list manual entries" };
  }
}

// ============================================
// Get Manual Entry Detail (for edit)
// ============================================

export async function getManualEntry(
  studentId: string
): Promise<ActionResult<ManualEntryDetail>> {
  const userId = await verifyAdminAccess();
  if (typeof userId !== "string") return { success: false, error: userId.error };

  try {
    const student = await prisma.student.findUnique({
      where: { id: studentId },
      select: {
        id: true,
        userId: true,
        fullName: true,
        dob: true,
        gender: true,
        cnic: true,
        contact: true,
        contactWtp: true,
        presentAddress: true,
        boardOrUniReg: true,
        guardianName: true,
        guardianContact: true,
        guardianCNIC: true,
        guardianOccupation: true,
        guardianAddress: true,
        academicRecords: {
          select: {
            id: true,
            degreeName: true,
            boardName: true,
            passingYear: true,
            boardRollNo: true,
            totalMarks: true,
            marksObtained: true,
            grade: true,
          },
          orderBy: { passingYear: "asc" },
        },
        admissionApplications: {
          select: {
            id: true,
            preferenceOrder: true,
            status: true,
            source: true,
            admissionWindowId: true,
            courseSelections: { select: { courseId: true, isCompulsory: true } },
            admissionWindow: {
              select: {
                id: true,
                program: { select: { name: true } },
                discipline: { select: { name: true } },
                session: { select: { name: true } },
              },
            },
          },
          orderBy: { preferenceOrder: "asc" },
        },
      },
    });

    if (!student) {
      return { success: false, error: "Student not found" };
    }

    if (student.userId !== null) {
      return { success: false, error: "This is not a manual entry — student is linked to a user account" };
    }

    return { success: true, data: student as ManualEntryDetail };
  } catch (error) {
    console.error("Error fetching manual entry:", error);
    return { success: false, error: "Failed to fetch manual entry" };
  }
}

// ============================================
// Update Manual Entry (student profile + academic records)
// ============================================

export async function updateManualEntry(
  input: UpdateManualEntryInput
): Promise<ActionResult<{ studentId: string }>> {
  const userId = await verifyAdminAccess();
  if (typeof userId !== "string") return { success: false, error: userId.error };

  const validation = updateManualEntrySchema.safeParse(input);
  if (!validation.success) {
    return { success: false, error: validation.error.errors[0].message };
  }

  const data = validation.data;

  try {
    // Verify it's a manual entry
    const existing = await prisma.student.findUnique({
      where: { id: data.studentId },
      select: { id: true, userId: true, cnic: true },
    });

    if (!existing) {
      return { success: false, error: "Student not found" };
    }

    if (existing.userId !== null) {
      return { success: false, error: "Cannot edit — student is linked to a user account" };
    }

    // Validate marks
    for (const rec of data.academicRecords) {
      if (rec.marksObtained > rec.totalMarks) {
        return { success: false, error: `Marks obtained (${rec.marksObtained}) cannot exceed total marks (${rec.totalMarks})` };
      }
    }

    // Check CNIC uniqueness if changed
    if (data.cnic !== existing.cnic) {
      const cnicTaken = await prisma.student.findUnique({
        where: { cnic: data.cnic },
        select: { id: true },
      });
      if (cnicTaken && cnicTaken.id !== data.studentId) {
        return { success: false, error: "Another student already has this CNIC" };
      }
    }

    await prisma.$transaction(async (tx) => {
      // Update student profile
      await tx.student.update({
        where: { id: data.studentId },
        data: {
          fullName: data.fullName,
          dob: data.dob,
          gender: data.gender,
          cnic: data.cnic,
          contact: data.contact,
          contactWtp: data.contactWtp || null,
          presentAddress: data.presentAddress || null,
          boardOrUniReg: data.boardOrUniReg || null,
          guardianName: data.guardianName,
          guardianContact: data.guardianContact,
          guardianCNIC: data.guardianCNIC || null,
          guardianOccupation: data.guardianOccupation || null,
          guardianAddress: data.guardianAddress || null,
        },
      });

      // Delete old academic records and re-create (simpler than diffing)
      await tx.academicRecord.deleteMany({ where: { studentId: data.studentId } });
      await tx.academicRecord.createMany({
        data: data.academicRecords.map((rec) => ({
          studentId: data.studentId,
          degreeName: rec.degreeName,
          boardName: rec.boardName,
          passingYear: rec.passingYear,
          boardRollNo: rec.boardRollNo || null,
          totalMarks: rec.totalMarks,
          marksObtained: rec.marksObtained,
          grade: rec.grade || null,
        })),
      });
    });

    revalidatePath(REVALIDATE_PATH);
    revalidatePath("/dashboard/admin/admissions/applications");

    return { success: true, data: { studentId: data.studentId } };
  } catch (error) {
    console.error("Error updating manual entry:", error);
    return { success: false, error: "Failed to update manual entry" };
  }
}

// ============================================
// Helper: Get Open Windows for Manual Entry Form
// ============================================

export async function getOpenWindows(): Promise<ActionResult<WindowOption[]>> {
  const userId = await verifyAdminAccess();
  if (typeof userId !== "string") return { success: false, error: userId.error };

  try {
    const windows = await prisma.admissionWindow.findMany({
      where: { status: { in: ["OPEN", "DRAFT"] } },
      orderBy: [{ status: "asc" }, { createdAt: "desc" }],
      select: {
        id: true,
        maxSeats: true,
        status: true,
        program: {
          select: { id: true, name: true, code: true, maxApplicationsPerStudent: true },
        },
        discipline: { select: { id: true, name: true, code: true } },
        session: { select: { id: true, name: true } },
      },
    });

    return {
      success: true,
      data: windows.map((w) => ({
        id: w.id,
        program: w.program,
        discipline: w.discipline,
        session: w.session,
        maxSeats: w.maxSeats,
        status: w.status,
      })),
    };
  } catch (error) {
    console.error("Error fetching windows:", error);
    return { success: false, error: "Failed to fetch windows" };
  }
}

// ============================================
// Helper: Get Courses for a Window
// ============================================

export async function getCoursesForWindow(
  windowId: number
): Promise<ActionResult<{ compulsory: CourseOption[]; elective: CourseOption[]; electiveLimits: ElectiveLimits }>> {
  const userId = await verifyAdminAccess();
  if (typeof userId !== "string") return { success: false, error: userId.error };

  try {
    const window = await prisma.admissionWindow.findUnique({
      where: { id: windowId },
      select: { programId: true, disciplineId: true },
    });

    if (!window) {
      return { success: false, error: "Window not found" };
    }

    const pd = await prisma.programDiscipline.findFirst({
      where: { programId: window.programId, disciplineId: window.disciplineId },
      select: { minElectives: true, maxElectives: true },
    });

    const courseDisciplines = await prisma.courseDiscipline.findMany({
      where: {
        disciplineId: window.disciplineId,
        course: { programId: window.programId, isActive: true },
      },
      select: {
        course: {
          select: { id: true, name: true, code: true, creditHours: true, isCompulsory: true },
        },
      },
    });

    const compulsory = courseDisciplines
      .filter((cd) => cd.course.isCompulsory)
      .map((cd) => cd.course);
    const elective = courseDisciplines
      .filter((cd) => !cd.course.isCompulsory)
      .map((cd) => cd.course);

    return {
      success: true,
      data: {
        compulsory,
        elective,
        electiveLimits: {
          min: pd?.minElectives ?? 0,
          max: pd?.maxElectives ?? 0,
        },
      },
    };
  } catch (error) {
    console.error("Error fetching courses:", error);
    return { success: false, error: "Failed to fetch courses" };
  }
}
