// ============================================
// T052, T055, T059: Student Admission Server Actions
// US3: Browse Open Admissions
// US4: Submit Application
// US8: View My Applications
// ============================================

"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  submitApplicationSchema,
  type SubmitApplicationInput,
} from "@/lib/validations/application";

// ============================================
// Types
// ============================================

export type ActionResult<T = void> =
  | { success: true; data: T }
  | { success: false; error: string };

export type CourseItem = {
  id: number;
  name: string;
  code: string;
  creditHours: number | null;
  isCompulsory: boolean;
};

export type OpenAdmissionItem = {
  windowId: number;
  program: { id: number; name: string; code: string; maxApplicationsPerStudent: number };
  discipline: { id: number; name: string; code: string };
  session: { id: number; name: string };
  maxSeats: number | null;
  availableSeats: number | null;
  endDate: Date;
  compulsoryCourses: CourseItem[];
  electiveCourses: CourseItem[];
  electiveLimits: { min: number; max: number };
  existingApplications: {
    id: string;
    status: "PENDING" | "APPROVED" | "REJECTED";
    preferenceOrder: number;
    electives: { name: string; code: string }[];
  }[];
  canApply: boolean;
  canApplyReason?: string;
};

export type MyApplicationItem = {
  id: string;
  admissionWindow: {
    program: { name: string; code: string };
    discipline: { name: string; code: string };
    session: { name: string };
  };
  preferenceOrder: number;
  applicationDate: Date;
  status: string;
  decisionDate: Date | null;
  remarks: string | null;
  source: string;
  isSuperseded: boolean; // T110: PENDING but student has APPROVED in same session
  courseSelections: {
    course: { name: string; code: string };
    isCompulsory: boolean;
  }[];
  // 004-academic-setup (FR-017): the approved combination, present when status is APPROVED
  approvedElectives?: { courseId: number; name: string; code: string }[];
};

// ============================================
// Helper: Verify Student Access & Get Student
// ============================================

async function verifyStudentAccess(): Promise<
  { userId: string; studentId: string } | { error: string }
> {
  const session = await auth();
  if (!session?.user) {
    return { error: "Unauthorized: Please sign in" };
  }
  if (session.user.role !== "STUDENT") {
    return { error: "Forbidden: Student access required" };
  }

  const student = await prisma.student.findUnique({
    where: { userId: session.user.id },
    select: { id: true },
  });

  if (!student) {
    return { error: "Student profile not found" };
  }

  return { userId: session.user.id, studentId: student.id };
}

const REVALIDATE_PATH = "/dashboard/student/admissions";

// ============================================
// T052: List Open Admissions (US3)
// ============================================

export async function listOpenAdmissions(): Promise<
  ActionResult<OpenAdmissionItem[]>
> {
  const access = await verifyStudentAccess();
  if ("error" in access) {
    return { success: false, error: access.error };
  }

  try {
    const now = new Date();

    // Get all OPEN windows within date range
    const windows = await prisma.admissionWindow.findMany({
      where: {
        status: "OPEN",
        startDate: { lte: now },
        endDate: { gte: now },
      },
      orderBy: { endDate: "asc" },
      select: {
        id: true,
        maxSeats: true,
        endDate: true,
        programId: true,
        disciplineId: true,
        sessionId: true,
        program: {
          select: {
            id: true,
            name: true,
            code: true,
            maxApplicationsPerStudent: true,
          },
        },
        discipline: { select: { id: true, name: true, code: true } },
        session: { select: { id: true, name: true } },
        _count: { select: { applications: true } },
        applications: {
          where: { status: "APPROVED" },
          select: { id: true },
        },
      },
    });

    // Get student's existing applications with elective selections
    const studentApps = await prisma.admissionApplication.findMany({
      where: { studentId: access.studentId },
      select: {
        id: true,
        admissionWindowId: true,
        status: true,
        preferenceOrder: true,
        admissionWindow: {
          select: { programId: true, sessionId: true },
        },
        courseSelections: {
          where: { isCompulsory: false, isRequested: true }, // 004: ignore approver-added rows
          select: {
            course: { select: { name: true, code: true } },
          },
        },
      },
    });

    // Check for pending claim requests
    const pendingClaim = await prisma.profileClaimRequest.findFirst({
      where: {
        claimantUserId: access.userId,
        status: "PENDING",
      },
      select: { id: true },
    });

    // Build result with course info and canApply logic
    const items: OpenAdmissionItem[] = await Promise.all(
      windows.map(async (w) => {
        const approvedCount = w.applications.length;
        const availableSeats =
          w.maxSeats !== null ? w.maxSeats - approvedCount : null;

        // Get elective limits from ProgramDiscipline
        const pd = await prisma.programDiscipline.findFirst({
          where: { programId: w.programId, disciplineId: w.disciplineId },
          select: { minElectives: true, maxElectives: true },
        });

        // Get courses for this discipline at this program
        // Compulsory courses: isCompulsory=true AND linked to this discipline
        // Elective courses: isCompulsory=false AND linked to this discipline
        const courseDisciplines = await prisma.courseDiscipline.findMany({
          where: {
            disciplineId: w.disciplineId,
            course: {
              programId: w.programId,
              isActive: true,
            },
          },
          select: {
            course: {
              select: {
                id: true,
                name: true,
                code: true,
                creditHours: true,
                isCompulsory: true,
              },
            },
          },
        });

        const compulsoryCourses = courseDisciplines
          .filter((cd) => cd.course.isCompulsory)
          .map((cd) => ({ ...cd.course }));
        const electiveCourses = courseDisciplines
          .filter((cd) => !cd.course.isCompulsory)
          .map((cd) => ({ ...cd.course }));

        // Find all existing apps for this window
        const existingAppsForWindow = studentApps.filter(
          (a) => a.admissionWindowId === w.id
        );

        // Check max applications per program+session
        const appsForProgramSession = studentApps.filter(
          (a) =>
            a.admissionWindow.programId === w.programId &&
            a.admissionWindow.sessionId === w.sessionId
        );

        let canApply = true;
        let canApplyReason: string | undefined;

        if (pendingClaim) {
          canApply = false;
          canApplyReason =
            "You have a pending profile claim request. Please wait for it to be resolved.";
        } else if (
          appsForProgramSession.length >=
          w.program.maxApplicationsPerStudent
        ) {
          canApply = false;
          canApplyReason = `Maximum applications (${w.program.maxApplicationsPerStudent}) reached for this program`;
        } else if (availableSeats !== null && availableSeats <= 0) {
          canApply = false;
          canApplyReason = "No seats available";
        }

        return {
          windowId: w.id,
          program: w.program,
          discipline: w.discipline,
          session: w.session,
          maxSeats: w.maxSeats,
          availableSeats,
          endDate: w.endDate,
          compulsoryCourses,
          electiveCourses,
          electiveLimits: {
            min: pd?.minElectives ?? 0,
            max: pd?.maxElectives ?? 0,
          },
          existingApplications: existingAppsForWindow.map((app) => ({
            id: app.id,
            status: app.status as "PENDING" | "APPROVED" | "REJECTED",
            preferenceOrder: app.preferenceOrder,
            electives: app.courseSelections.map((cs) => cs.course),
          })),
          canApply,
          canApplyReason,
        };
      })
    );

    return { success: true, data: items };
  } catch (error) {
    console.error("Error listing open admissions:", error);
    return { success: false, error: "Failed to fetch open admissions" };
  }
}

// ============================================
// T052: Get Window Detail for Application Form
// ============================================

export type WindowDetailForApplication = {
  windowId: number;
  program: { id: number; name: string; code: string; maxApplicationsPerStudent: number };
  discipline: { id: number; name: string; code: string };
  session: { id: number; name: string };
  maxSeats: number | null;
  availableSeats: number | null;
  endDate: Date;
  compulsoryCourses: CourseItem[];
  electiveCourses: CourseItem[];
  electiveLimits: { min: number; max: number };
};

export async function getWindowForApplication(
  windowId: number
): Promise<ActionResult<WindowDetailForApplication>> {
  const access = await verifyStudentAccess();
  if ("error" in access) {
    return { success: false, error: access.error };
  }

  if (!windowId || windowId <= 0) {
    return { success: false, error: "Invalid window ID" };
  }

  try {
    const now = new Date();
    const w = await prisma.admissionWindow.findUnique({
      where: { id: windowId },
      select: {
        id: true,
        maxSeats: true,
        startDate: true,
        endDate: true,
        status: true,
        programId: true,
        disciplineId: true,
        program: {
          select: {
            id: true,
            name: true,
            code: true,
            maxApplicationsPerStudent: true,
          },
        },
        discipline: { select: { id: true, name: true, code: true } },
        session: { select: { id: true, name: true } },
        applications: {
          where: { status: "APPROVED" },
          select: { id: true },
        },
      },
    });

    if (!w) {
      return { success: false, error: "Admission window not found" };
    }

    if (w.status !== "OPEN") {
      return { success: false, error: "This admission window is not open" };
    }

    if (w.startDate > now || w.endDate < now) {
      return {
        success: false,
        error: "This admission window is outside its date range",
      };
    }

    const approvedCount = w.applications.length;
    const availableSeats =
      w.maxSeats !== null ? w.maxSeats - approvedCount : null;

    // Get elective limits
    const pd = await prisma.programDiscipline.findFirst({
      where: { programId: w.programId, disciplineId: w.disciplineId },
      select: { minElectives: true, maxElectives: true },
    });

    // Get courses for this discipline
    const courseDisciplines = await prisma.courseDiscipline.findMany({
      where: {
        disciplineId: w.disciplineId,
        course: { programId: w.programId, isActive: true },
      },
      select: {
        course: {
          select: {
            id: true,
            name: true,
            code: true,
            creditHours: true,
            isCompulsory: true,
          },
        },
      },
    });

    const compulsoryCourses = courseDisciplines
      .filter((cd) => cd.course.isCompulsory)
      .map((cd) => ({ ...cd.course }));
    const electiveCourses = courseDisciplines
      .filter((cd) => !cd.course.isCompulsory)
      .map((cd) => ({ ...cd.course }));

    return {
      success: true,
      data: {
        windowId: w.id,
        program: w.program,
        discipline: w.discipline,
        session: w.session,
        maxSeats: w.maxSeats,
        availableSeats,
        endDate: w.endDate,
        compulsoryCourses,
        electiveCourses,
        electiveLimits: {
          min: pd?.minElectives ?? 0,
          max: pd?.maxElectives ?? 0,
        },
      },
    };
  } catch (error) {
    console.error("Error fetching window for application:", error);
    return { success: false, error: "Failed to fetch window details" };
  }
}

// ============================================
// T055: Submit Application (US4)
// ============================================

export async function submitApplication(
  input: SubmitApplicationInput
): Promise<
  ActionResult<{
    applicationId: string;
    referenceId: string;
    coursesSelected: number;
  }>
> {
  const access = await verifyStudentAccess();
  if ("error" in access) {
    return { success: false, error: access.error };
  }

  const validation = submitApplicationSchema.safeParse(input);
  if (!validation.success) {
    return { success: false, error: validation.error.errors[0].message };
  }

  const { admissionWindowId, preferenceOrder, selectedElectiveCourseIds } =
    validation.data;

  try {
    // 1. Get student profile for completeness check
    const student = await prisma.student.findUnique({
      where: { id: access.studentId },
      select: {
        id: true,
        status: true,
        fullName: true,
        cnic: true,
        contact: true,
        dob: true,
        gender: true,
        guardianName: true,
        guardianContact: true,
        _count: { select: { academicRecords: true } },
      },
    });

    if (!student) {
      return { success: false, error: "Student profile not found" };
    }

    // Profile completeness check
    if (
      !student.fullName ||
      !student.cnic ||
      !student.contact ||
      !student.dob ||
      !student.gender ||
      !student.guardianName ||
      !student.guardianContact
    ) {
      return {
        success: false,
        error:
          "Please complete your profile before applying. Required: Full Name, CNIC, Contact, Date of Birth, Gender, Guardian Name, Guardian Contact.",
      };
    }

    if (student._count.academicRecords === 0) {
      return {
        success: false,
        error:
          "Please add at least one academic record before applying.",
      };
    }

    // 2. Check for pending claim
    const pendingClaim = await prisma.profileClaimRequest.findFirst({
      where: { claimantUserId: access.userId, status: "PENDING" },
      select: { id: true },
    });

    if (pendingClaim) {
      return {
        success: false,
        error:
          "You have a pending profile claim request. Please wait for it to be resolved before applying.",
      };
    }

    // 3. Validate window
    const now = new Date();
    const window = await prisma.admissionWindow.findUnique({
      where: { id: admissionWindowId },
      select: {
        id: true,
        status: true,
        startDate: true,
        endDate: true,
        programId: true,
        disciplineId: true,
        sessionId: true,
        maxSeats: true,
        program: {
          select: { maxApplicationsPerStudent: true },
        },
        applications: {
          where: { status: "APPROVED" },
          select: { id: true },
        },
      },
    });

    if (!window) {
      return { success: false, error: "Admission window not found" };
    }

    if (window.status !== "OPEN") {
      return { success: false, error: "This admission window is not open" };
    }

    if (window.startDate > now || window.endDate < now) {
      return {
        success: false,
        error: "This admission window is outside its date range",
      };
    }

    // Check seats
    if (
      window.maxSeats !== null &&
      window.applications.length >= window.maxSeats
    ) {
      return { success: false, error: "No seats available in this window" };
    }

    // 4. Check duplicate elective combination for this window
    const existingAppsForWindow = await prisma.admissionApplication.findMany({
      where: {
        studentId: access.studentId,
        admissionWindowId,
      },
      select: {
        id: true,
        courseSelections: {
          where: { isCompulsory: false, isRequested: true }, // 004: ignore approver-added rows
          select: { courseId: true },
          orderBy: { courseId: "asc" },
        },
      },
    });

    // Build a set of existing elective combo signatures for this window
    const existingComboKeys = new Set(
      existingAppsForWindow.map((app) =>
        app.courseSelections.map((cs) => cs.courseId).join(",")
      )
    );

    // Build the incoming combo signature (sorted for consistent comparison)
    const incomingComboKey = [...selectedElectiveCourseIds].sort((a, b) => a - b).join(",");

    if (existingComboKeys.has(incomingComboKey)) {
      return {
        success: false,
        error: "Already applied for this Combination",
      };
    }

    // 5. Check max applications per program+session
    const appsForProgramSession = await prisma.admissionApplication.count({
      where: {
        studentId: access.studentId,
        admissionWindow: {
          programId: window.programId,
          sessionId: window.sessionId,
        },
      },
    });

    if (appsForProgramSession >= window.program.maxApplicationsPerStudent) {
      return {
        success: false,
        error: `Maximum applications (${window.program.maxApplicationsPerStudent}) reached for this program in this session`,
      };
    }

    // 6. Check preference uniqueness per program+session
    const existingPreference = await prisma.admissionApplication.findFirst({
      where: {
        studentId: access.studentId,
        preferenceOrder,
        admissionWindow: {
          programId: window.programId,
          sessionId: window.sessionId,
        },
      },
      select: { id: true },
    });

    if (existingPreference) {
      return {
        success: false,
        error: `Preference order ${preferenceOrder} is already used for another application in this program`,
      };
    }

    // 7. Validate elective selection
    const pd = await prisma.programDiscipline.findFirst({
      where: {
        programId: window.programId,
        disciplineId: window.disciplineId,
      },
      select: { minElectives: true, maxElectives: true },
    });

    const minElectives = pd?.minElectives ?? 0;
    const maxElectives = pd?.maxElectives ?? 0;

    if (selectedElectiveCourseIds.length < minElectives) {
      return {
        success: false,
        error: `Please select at least ${minElectives} elective course(s)`,
      };
    }

    if (selectedElectiveCourseIds.length > maxElectives) {
      return {
        success: false,
        error: `Please select at most ${maxElectives} elective course(s)`,
      };
    }

    // 8. Validate selected electives are valid for this discipline
    if (selectedElectiveCourseIds.length > 0) {
      const validElectives = await prisma.courseDiscipline.findMany({
        where: {
          disciplineId: window.disciplineId,
          course: {
            programId: window.programId,
            isActive: true,
            isCompulsory: false,
            id: { in: selectedElectiveCourseIds },
          },
        },
        select: { courseId: true },
      });

      const validIds = new Set(validElectives.map((v) => v.courseId));
      const invalidIds = selectedElectiveCourseIds.filter(
        (id) => !validIds.has(id)
      );

      if (invalidIds.length > 0) {
        return {
          success: false,
          error: "Some selected elective courses are not valid for this discipline",
        };
      }
    }

    // 9. Get compulsory courses for auto-inclusion
    const compulsoryCourses = await prisma.courseDiscipline.findMany({
      where: {
        disciplineId: window.disciplineId,
        course: {
          programId: window.programId,
          isActive: true,
          isCompulsory: true,
        },
      },
      select: { courseId: true },
    });

    const compulsoryCourseIds = compulsoryCourses.map((c) => c.courseId);

    // 10. Create application + course selections + status history in transaction
    const result = await prisma.$transaction(async (tx) => {
      const application = await tx.admissionApplication.create({
        data: {
          studentId: access.studentId,
          admissionWindowId,
          preferenceOrder,
          status: "PENDING",
          source: "ONLINE",
          applicationDate: now,
        },
        select: { id: true },
      });

      // Create course selections (compulsory + electives)
      const courseSelectionData = [
        ...compulsoryCourseIds.map((courseId) => ({
          applicationId: application.id,
          courseId,
          isCompulsory: true,
        })),
        ...selectedElectiveCourseIds.map((courseId) => ({
          applicationId: application.id,
          courseId,
          isCompulsory: false,
        })),
      ];

      if (courseSelectionData.length > 0) {
        await tx.applicationCourseSelection.createMany({
          data: courseSelectionData,
        });
      }

      // Create initial status history
      await tx.applicationStatusHistory.create({
        data: {
          applicationId: application.id,
          fromStatus: null,
          toStatus: "PENDING",
          changedById: null,
          remarks: "Application submitted online",
        },
      });

      return {
        applicationId: application.id,
        coursesSelected: courseSelectionData.length,
      };
    });

    // Generate human-readable reference ID
    const referenceId = `APP-${result.applicationId.slice(-8).toUpperCase()}`;

    revalidatePath(REVALIDATE_PATH);

    return {
      success: true,
      data: {
        applicationId: result.applicationId,
        referenceId,
        coursesSelected: result.coursesSelected,
      },
    };
  } catch (error) {
    console.error("Error submitting application:", error);
    return { success: false, error: "Failed to submit application" };
  }
}

// ============================================
// T055: Get Student Profile Summary for Application Form
// ============================================

export type StudentProfileSummary = {
  fullName: string;
  cnic: string | null;
  contact: string | null;
  dob: Date | null;
  gender: string | null;
  guardianName: string | null;
  guardianContact: string | null;
  academicRecords: {
    degreeName: string | null;
    boardName: string | null;
    passingYear: number | null;
    totalMarks: number | null;
    marksObtained: number | null;
    grade: string | null;
  }[];
  isComplete: boolean;
};

export async function getStudentProfileSummary(): Promise<
  ActionResult<StudentProfileSummary>
> {
  const access = await verifyStudentAccess();
  if ("error" in access) {
    return { success: false, error: access.error };
  }

  try {
    const student = await prisma.student.findUnique({
      where: { id: access.studentId },
      select: {
        fullName: true,
        cnic: true,
        contact: true,
        dob: true,
        gender: true,
        guardianName: true,
        guardianContact: true,
        academicRecords: {
          select: {
            degreeName: true,
            boardName: true,
            passingYear: true,
            totalMarks: true,
            marksObtained: true,
            grade: true,
          },
          orderBy: { passingYear: "desc" },
        },
      },
    });

    if (!student) {
      return { success: false, error: "Student profile not found" };
    }

    const isComplete =
      !!student.fullName &&
      !!student.cnic &&
      !!student.contact &&
      !!student.dob &&
      !!student.gender &&
      !!student.guardianName &&
      !!student.guardianContact &&
      student.academicRecords.length > 0;

    return {
      success: true,
      data: { ...student, isComplete },
    };
  } catch (error) {
    console.error("Error fetching student profile summary:", error);
    return { success: false, error: "Failed to fetch profile summary" };
  }
}

// ============================================
// T055: Get Used Preference Orders
// ============================================

export async function getUsedPreferences(
  programId: number,
  sessionId: number
): Promise<ActionResult<number[]>> {
  const access = await verifyStudentAccess();
  if ("error" in access) {
    return { success: false, error: access.error };
  }

  try {
    const apps = await prisma.admissionApplication.findMany({
      where: {
        studentId: access.studentId,
        admissionWindow: { programId, sessionId },
      },
      select: { preferenceOrder: true },
    });

    return {
      success: true,
      data: apps.map((a) => a.preferenceOrder),
    };
  } catch (error) {
    console.error("Error fetching used preferences:", error);
    return { success: false, error: "Failed to fetch preference orders" };
  }
}

// ============================================
// Get Existing Elective Combos for a Window
// ============================================

export async function getExistingElectiveCombos(
  admissionWindowId: number
): Promise<ActionResult<number[][]>> {
  const access = await verifyStudentAccess();
  if ("error" in access) {
    return { success: false, error: access.error };
  }

  try {
    const apps = await prisma.admissionApplication.findMany({
      where: {
        studentId: access.studentId,
        admissionWindowId,
      },
      select: {
        courseSelections: {
          where: { isCompulsory: false, isRequested: true }, // 004: ignore approver-added rows
          select: { courseId: true },
          orderBy: { courseId: "asc" },
        },
      },
    });

    const combos = apps.map((app) =>
      app.courseSelections.map((cs) => cs.courseId)
    );

    return { success: true, data: combos };
  } catch (error) {
    console.error("Error fetching existing elective combos:", error);
    return { success: false, error: "Failed to fetch existing combinations" };
  }
}

// ============================================
// T059: List My Applications (US8)
// ============================================

export async function listMyApplications(): Promise<
  ActionResult<MyApplicationItem[]>
> {
  const access = await verifyStudentAccess();
  if ("error" in access) {
    return { success: false, error: access.error };
  }

  try {
    const applications = await prisma.admissionApplication.findMany({
      where: { studentId: access.studentId },
      orderBy: { applicationDate: "desc" },
      select: {
        id: true,
        preferenceOrder: true,
        applicationDate: true,
        status: true,
        decisionDate: true,
        remarks: true,
        source: true,
        admissionWindow: {
          select: {
            sessionId: true,
            program: { select: { name: true, code: true } },
            discipline: { select: { name: true, code: true } },
            session: { select: { name: true } },
          },
        },
        courseSelections: {
          select: {
            isCompulsory: true,
            isRequested: true,
            isApproved: true,
            course: { select: { id: true, name: true, code: true } },
          },
          orderBy: [{ isCompulsory: "desc" }, { course: { name: "asc" } }],
        },
      },
    });

    // T110: Detect superseded — PENDING apps in sessions where student has APPROVED
    const approvedSessionIds = new Set(
      applications
        .filter((a) => a.status === "APPROVED")
        .map((a) => a.admissionWindow.sessionId)
    );

    const data: MyApplicationItem[] = applications.map((app) => ({
      id: app.id,
      admissionWindow: app.admissionWindow,
      preferenceOrder: app.preferenceOrder,
      applicationDate: app.applicationDate,
      status: app.status,
      decisionDate: app.decisionDate,
      remarks: app.remarks,
      source: app.source,
      isSuperseded:
        app.status === "PENDING" &&
        approvedSessionIds.has(app.admissionWindow.sessionId),
      // Requested courses (rows added by the approver are not part of the request)
      courseSelections: app.courseSelections
        .filter((cs) => cs.isRequested)
        .map((cs) => ({
          course: { name: cs.course.name, code: cs.course.code },
          isCompulsory: cs.isCompulsory,
        })),
      ...(app.status === "APPROVED" && {
        approvedElectives: app.courseSelections
          .filter((cs) => cs.isApproved && !cs.isCompulsory)
          .map((cs) => ({ courseId: cs.course.id, name: cs.course.name, code: cs.course.code })),
      }),
    }));

    return { success: true, data };
  } catch (error) {
    console.error("Error listing my applications:", error);
    return { success: false, error: "Failed to fetch your applications" };
  }
}
