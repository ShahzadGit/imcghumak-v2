// ============================================
// T062, T068: Admin Application Management Server Actions
// US5: Dashboard Stats, Listing, Detail
// US6: Approve, Reject, Bulk Operations, Reprocess
// ============================================

"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/academic-setup/require-permission";
import {
  applyApprovedCombination,
  markRequestedApprovedOps,
  type ApprovedElective,
} from "@/lib/academic-setup/approval";
import { electiveLimits, electiveOptions } from "@/lib/academic-setup/electives";
import { AUDIT_ACTIONS, writeAudit } from "@/lib/audit";
import type { ErrorCode } from "@/lib/academic-setup/types";
import {
  dashboardStatsSchema,
  listApplicationsSchema,
  approveApplicationSchema,
  rejectApplicationSchema,
  bulkApproveSchema,
  bulkRejectSchema,
  reprocessApplicationSchema,
  type DashboardStatsInput,
  type ListApplicationsInput,
  type ApproveApplicationInput,
  type RejectApplicationInput,
  type BulkApproveInput,
  type BulkRejectInput,
  type ReprocessApplicationInput,
} from "@/lib/validations/admin-applications";

// ============================================
// Types
// ============================================

export type ActionResult<T = void> =
  | { success: true; data: T }
  | { success: false; error: string; code?: ErrorCode };

export type ProgramStats = {
  program: { id: number; name: string; code: string };
  total: number;
  pending: number;
  approved: number;
  rejected: number;
  disciplines: DisciplineStats[];
};

export type DisciplineStats = {
  discipline: { id: number; name: string; code: string };
  total: number;
  pending: number;
  approved: number;
  rejected: number;
  courseCombinations: CourseCombinationStats[];
};

export type CourseCombinationStats = {
  electiveNames: string[];
  electiveKey: string;
  total: number;
  pending: number;
  approved: number;
  rejected: number;
};

export type DashboardStats = {
  totalApplications: number;
  pending: number;
  approved: number;
  rejected: number;
  byProgram: ProgramStats[];
};

export type ApplicationListItem = {
  id: string;
  student: {
    id: string;
    fullName: string;
    cnic: string | null;
  };
  program: { name: string; code: string };
  discipline: { name: string; code: string };
  preferenceOrder: number;
  status: string;
  source: string;
  applicationDate: Date;
  decisionDate: Date | null;
  marksObtained: number | null;
  courseSelections: { name: string; isCompulsory: boolean }[];
};

export type ApplicationListResult = {
  items: ApplicationListItem[];
  total: number;
  page: number;
  pageSize: number;
};

// ============================================
// T098: Grouped Applicant Types (Phase 12)
// ============================================

export type GroupedApplicantChoice = {
  id: string;
  preferenceOrder: number;
  status: string;
  source: string;
  applicationDate: Date;
  decisionDate: Date | null;
  remarks: string | null;
  discipline: { name: string; code: string };
  program: { name: string; code: string };
  windowId: number;
  courseSelections: { name: string; isCompulsory: boolean }[];
  isSuperseded: boolean;
};

export type GroupedApplicantItem = {
  studentId: string;
  fullName: string;
  cnic: string | null;
  meritPercentage: number | null;
  derivedStatus: "APPROVED" | "PENDING" | "REJECTED";
  choices: GroupedApplicantChoice[];
  applicationDate: Date; // earliest application date (for tie-breaking)
};

export type GroupedListResult = {
  items: GroupedApplicantItem[];
  total: number;
  page: number;
  pageSize: number;
};

export type ApplicationDetailData = ApplicationListItem & {
  student: {
    id: string;
    fullName: string;
    cnic: string | null;
    contact: string | null;
    dob: Date | null;
    gender: string | null;
    guardianName: string | null;
    guardianContact: string | null;
  };
  remarks: string | null;
  documents: string | null;
  statusHistory: {
    fromStatus: string | null;
    toStatus: string;
    changedBy: { name: string | null } | null;
    remarks: string | null;
    createdAt: Date;
  }[];
  allApplicationsByStudent: {
    id: string;
    windowProgram: string;
    windowDiscipline: string;
    preferenceOrder: number;
    status: string;
    isSuperseded: boolean;
    applicationDate: Date;
    decisionDate: Date | null;
    remarks: string | null;
    source: string;
    courseSelections: { name: string; isCompulsory: boolean }[];
  }[];
  academicRecords: {
    degreeName: string | null;
    boardName: string | null;
    passingYear: number | null;
    totalMarks: number | null;
    marksObtained: number | null;
    grade: string | null;
  }[];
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

const REVALIDATE_PATH = "/dashboard/admin/admissions/applications";

// ============================================
// T062: Get Dashboard Stats (US5)
// ============================================

export async function getDashboardStats(
  input?: DashboardStatsInput
): Promise<ActionResult<DashboardStats>> {
  const userId = await verifyAdminAccess();
  if (typeof userId !== "string") return { success: false, error: userId.error };

  try {
    const parsed = dashboardStatsSchema.safeParse(input ?? {});
    if (!parsed.success) {
      return { success: false, error: parsed.error.errors[0].message };
    }

    const sessionFilter = parsed.data.sessionId
      ? { admissionWindow: { sessionId: parsed.data.sessionId } }
      : {};

    // Get all applications with their window, student, and course selections
    const applications = await prisma.admissionApplication.findMany({
      where: sessionFilter,
      select: {
        id: true,
        status: true,
        studentId: true,
        admissionWindow: {
          select: {
            sessionId: true,
            program: { select: { id: true, name: true, code: true } },
            discipline: { select: { id: true, name: true, code: true } },
          },
        },
        courseSelections: {
          where: { isCompulsory: false },
          select: {
            course: { select: { name: true } },
          },
          orderBy: { course: { name: "asc" } },
        },
      },
    });

    // T100: Count DISTINCT students with derived status
    // Group by studentId to derive per-student status
    const studentApps = new Map<string, { statuses: Set<string>; sessionApprovals: Set<number> }>();
    for (const app of applications) {
      if (!studentApps.has(app.studentId)) {
        studentApps.set(app.studentId, { statuses: new Set(), sessionApprovals: new Set() });
      }
      const entry = studentApps.get(app.studentId)!;
      entry.statuses.add(app.status);
      if (app.status === "APPROVED") {
        entry.sessionApprovals.add(app.admissionWindow.sessionId);
      }
    }

    let totalApplications = 0; // Now counts unique students
    let pending = 0;
    let approved = 0;
    let rejected = 0;

    for (const [, entry] of studentApps) {
      totalApplications++;
      if (entry.statuses.has("APPROVED")) {
        approved++;
      } else if (entry.statuses.has("PENDING")) {
        pending++;
      } else {
        rejected++;
      }
    }

    // Build program → discipline → courseCombination hierarchy
    const programMap = new Map<
      number,
      {
        program: { id: number; name: string; code: string };
        total: number;
        pending: number;
        approved: number;
        rejected: number;
        disciplineMap: Map<
          number,
          {
            discipline: { id: number; name: string; code: string };
            total: number;
            pending: number;
            approved: number;
            rejected: number;
            comboMap: Map<
              string,
              {
                electiveNames: string[];
                total: number;
                pending: number;
                approved: number;
                rejected: number;
              }
            >;
          }
        >;
      }
    >();

    for (const app of applications) {
      const prog = app.admissionWindow.program;
      const disc = app.admissionWindow.discipline;
      const electiveNames = app.courseSelections.map((cs) => cs.course.name);
      const electiveKey = electiveNames.join(", ") || "No electives";

      // Program level
      if (!programMap.has(prog.id)) {
        programMap.set(prog.id, {
          program: prog,
          total: 0,
          pending: 0,
          approved: 0,
          rejected: 0,
          disciplineMap: new Map(),
        });
      }
      const pEntry = programMap.get(prog.id)!;
      pEntry.total++;
      if (app.status === "PENDING") pEntry.pending++;
      else if (app.status === "APPROVED") pEntry.approved++;
      else if (app.status === "REJECTED") pEntry.rejected++;

      // Discipline level
      if (!pEntry.disciplineMap.has(disc.id)) {
        pEntry.disciplineMap.set(disc.id, {
          discipline: disc,
          total: 0,
          pending: 0,
          approved: 0,
          rejected: 0,
          comboMap: new Map(),
        });
      }
      const dEntry = pEntry.disciplineMap.get(disc.id)!;
      dEntry.total++;
      if (app.status === "PENDING") dEntry.pending++;
      else if (app.status === "APPROVED") dEntry.approved++;
      else if (app.status === "REJECTED") dEntry.rejected++;

      // Course combination level
      if (!dEntry.comboMap.has(electiveKey)) {
        dEntry.comboMap.set(electiveKey, {
          electiveNames,
          total: 0,
          pending: 0,
          approved: 0,
          rejected: 0,
        });
      }
      const cEntry = dEntry.comboMap.get(electiveKey)!;
      cEntry.total++;
      if (app.status === "PENDING") cEntry.pending++;
      else if (app.status === "APPROVED") cEntry.approved++;
      else if (app.status === "REJECTED") cEntry.rejected++;
    }

    // Convert maps to arrays
    const byProgram: ProgramStats[] = Array.from(programMap.values()).map(
      (p) => ({
        program: p.program,
        total: p.total,
        pending: p.pending,
        approved: p.approved,
        rejected: p.rejected,
        disciplines: Array.from(p.disciplineMap.values()).map((d) => ({
          discipline: d.discipline,
          total: d.total,
          pending: d.pending,
          approved: d.approved,
          rejected: d.rejected,
          courseCombinations: Array.from(d.comboMap.entries()).map(
            ([key, c]) => ({
              electiveNames: c.electiveNames,
              electiveKey: key,
              total: c.total,
              pending: c.pending,
              approved: c.approved,
              rejected: c.rejected,
            })
          ),
        })),
      })
    );

    return {
      success: true,
      data: { totalApplications, pending, approved, rejected, byProgram },
    };
  } catch (error) {
    console.error("Error fetching dashboard stats:", error);
    return { success: false, error: "Failed to fetch dashboard statistics" };
  }
}

// ============================================
// T062/T098/T102/T103: List Applications — Grouped by Student (US5)
// Returns one row per student with nested choices, merit %, derived status,
// superseded flag, paginated at 25 students/page, merit-sorted.
// ============================================

export async function listApplications(
  input: ListApplicationsInput
): Promise<ActionResult<GroupedListResult>> {
  const userId = await verifyAdminAccess();
  if (typeof userId !== "string") return { success: false, error: userId.error };

  try {
    const parsed = listApplicationsSchema.safeParse(input);
    if (!parsed.success) {
      return { success: false, error: parsed.error.errors[0].message };
    }

    const {
      windowId,
      programId,
      disciplineId,
      status,
      source,
      search,
      dateFrom,
      dateTo,
      sortBy,
      sortOrder,
      page,
      pageSize,
    } = parsed.data;

    // Build application-level where clause
    const appWhere: Record<string, unknown> = {};

    if (windowId) appWhere.admissionWindowId = windowId;
    if (status) appWhere.status = status;
    if (source) appWhere.source = source;

    if (programId || disciplineId) {
      appWhere.admissionWindow = {
        ...(programId ? { programId } : {}),
        ...(disciplineId ? { disciplineId } : {}),
      };
    }

    if (search) {
      appWhere.student = {
        OR: [
          { fullName: { contains: search, mode: "insensitive" } },
          { cnic: { contains: search } },
        ],
      };
    }

    if (dateFrom || dateTo) {
      appWhere.applicationDate = {
        ...(dateFrom ? { gte: dateFrom } : {}),
        ...(dateTo ? { lte: dateTo } : {}),
      };
    }

    // Step 1: Get distinct studentIds matching the filters
    const matchingApps = await prisma.admissionApplication.findMany({
      where: appWhere,
      select: { studentId: true },
      distinct: ["studentId"],
    });

    const allStudentIds = matchingApps.map((a) => a.studentId);
    const totalStudents = allStudentIds.length;

    if (totalStudents === 0) {
      return {
        success: true,
        data: { items: [], total: 0, page, pageSize },
      };
    }

    // Step 2: Fetch all applications for these students + academic records + session info
    // We need the full set to compute merit %, derive status, and detect superseded
    const allApplications = await prisma.admissionApplication.findMany({
      where: {
        studentId: { in: allStudentIds },
        // Include applications from the same session context for superseded detection
      },
      select: {
        id: true,
        studentId: true,
        preferenceOrder: true,
        status: true,
        source: true,
        applicationDate: true,
        decisionDate: true,
        remarks: true,
        admissionWindowId: true,
        admissionWindow: {
          select: {
            id: true,
            sessionId: true,
            program: { select: { name: true, code: true } },
            discipline: { select: { name: true, code: true } },
          },
        },
        courseSelections: {
          select: {
            isCompulsory: true,
            course: { select: { name: true } },
          },
          orderBy: [{ isCompulsory: "desc" }, { course: { name: "asc" } }],
        },
      },
      orderBy: { preferenceOrder: "asc" },
    });

    // Fetch academic records for merit percentage
    const students = await prisma.student.findMany({
      where: { id: { in: allStudentIds } },
      select: {
        id: true,
        fullName: true,
        cnic: true,
        academicRecords: {
          select: { totalMarks: true, marksObtained: true },
        },
      },
    });

    const studentMap = new Map(students.map((s) => [s.id, s]));

    // Step 3: Group applications by student
    const groupedMap = new Map<string, typeof allApplications>();
    for (const app of allApplications) {
      const existing = groupedMap.get(app.studentId) ?? [];
      existing.push(app);
      groupedMap.set(app.studentId, existing);
    }

    // Step 4: Build grouped items with merit %, derived status, superseded flag
    let groupedItems: GroupedApplicantItem[] = allStudentIds
      .map((studentId) => {
        const student = studentMap.get(studentId);
        if (!student) return null;

        const apps = groupedMap.get(studentId) ?? [];

        // Compute merit percentage: MAX(marksObtained / totalMarks * 100)
        let meritPercentage: number | null = null;
        for (const rec of student.academicRecords) {
          if (rec.totalMarks && rec.totalMarks > 0 && rec.marksObtained !== null) {
            const pct = (rec.marksObtained / rec.totalMarks) * 100;
            if (meritPercentage === null || pct > meritPercentage) {
              meritPercentage = pct;
            }
          }
        }
        if (meritPercentage !== null) {
          meritPercentage = Math.round(meritPercentage * 100) / 100;
        }

        // Derive student-level status: APPROVED > PENDING > REJECTED
        const hasApproved = apps.some((a) => a.status === "APPROVED");
        const hasPending = apps.some((a) => a.status === "PENDING");
        const derivedStatus: "APPROVED" | "PENDING" | "REJECTED" = hasApproved
          ? "APPROVED"
          : hasPending
            ? "PENDING"
            : "REJECTED";

        // Detect superseded per session: if student has APPROVED in a session,
        // other PENDING apps in same session are superseded
        const approvedSessionIds = new Set(
          apps
            .filter((a) => a.status === "APPROVED")
            .map((a) => a.admissionWindow.sessionId)
        );

        // Build choices (only those matching original filter if windowId is set)
        const filteredApps = windowId
          ? apps.filter((a) => a.admissionWindowId === windowId)
          : apps;

        const choices: GroupedApplicantChoice[] = filteredApps.map((a) => ({
          id: a.id,
          preferenceOrder: a.preferenceOrder,
          status: a.status,
          source: a.source,
          applicationDate: a.applicationDate,
          decisionDate: a.decisionDate,
          remarks: a.remarks,
          discipline: a.admissionWindow.discipline,
          program: a.admissionWindow.program,
          windowId: a.admissionWindow.id,
          courseSelections: a.courseSelections.map((cs) => ({
            name: cs.course.name,
            isCompulsory: cs.isCompulsory,
          })),
          isSuperseded:
            a.status === "PENDING" &&
            approvedSessionIds.has(a.admissionWindow.sessionId),
        }));

        // Earliest application date for tie-breaking
        const earliestDate = apps.reduce(
          (min, a) => (a.applicationDate < min ? a.applicationDate : min),
          apps[0]?.applicationDate ?? new Date()
        );

        return {
          studentId: student.id,
          fullName: student.fullName,
          cnic: student.cnic,
          meritPercentage,
          derivedStatus,
          choices,
          applicationDate: earliestDate,
        } satisfies GroupedApplicantItem;
      })
      .filter((item): item is GroupedApplicantItem => item !== null);

    // T103: Superseded filter — when status=PENDING, exclude students whose
    // derivedStatus is APPROVED (all their pending choices are superseded)
    if (status === "PENDING") {
      groupedItems = groupedItems.filter(
        (item) => item.derivedStatus !== "APPROVED"
      );
    }

    // Step 5: Sort
    if (sortBy === "marksObtained") {
      // Merit-based sorting (primary: merit % desc, tie-break: earliest applicationDate asc)
      groupedItems.sort((a, b) => {
        const aMerit = a.meritPercentage ?? -1;
        const bMerit = b.meritPercentage ?? -1;
        if (sortOrder === "desc") {
          if (bMerit !== aMerit) return bMerit - aMerit;
          return a.applicationDate.getTime() - b.applicationDate.getTime();
        }
        if (aMerit !== bMerit) return aMerit - bMerit;
        return a.applicationDate.getTime() - b.applicationDate.getTime();
      });
    } else if (sortBy === "fullName") {
      groupedItems.sort((a, b) =>
        sortOrder === "asc"
          ? a.fullName.localeCompare(b.fullName)
          : b.fullName.localeCompare(a.fullName)
      );
    } else {
      // Default: applicationDate
      groupedItems.sort((a, b) =>
        sortOrder === "desc"
          ? b.applicationDate.getTime() - a.applicationDate.getTime()
          : a.applicationDate.getTime() - b.applicationDate.getTime()
      );
    }

    // Step 6: Paginate on grouped students
    const totalAfterFilter = groupedItems.length;
    const skip = (page - 1) * pageSize;
    const paginatedItems = groupedItems.slice(skip, skip + pageSize);

    return {
      success: true,
      data: {
        items: paginatedItems,
        total: totalAfterFilter,
        page,
        pageSize,
      },
    };
  } catch (error) {
    console.error("Error listing applications:", error);
    return { success: false, error: "Failed to fetch applications" };
  }
}

// ============================================
// T062: Get Application Detail (US5)
// ============================================

export async function getApplicationDetail(
  applicationId: string
): Promise<ActionResult<ApplicationDetailData>> {
  const userId = await verifyAdminAccess();
  if (typeof userId !== "string") return { success: false, error: userId.error };

  if (!applicationId) {
    return { success: false, error: "Application ID is required" };
  }

  try {
    const app = await prisma.admissionApplication.findUnique({
      where: { id: applicationId },
      select: {
        id: true,
        preferenceOrder: true,
        status: true,
        source: true,
        applicationDate: true,
        decisionDate: true,
        remarks: true,
        documents: true,
        studentId: true,
        student: {
          select: {
            id: true,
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
        },
        admissionWindow: {
          select: {
            program: { select: { name: true, code: true } },
            discipline: { select: { name: true, code: true } },
          },
        },
        courseSelections: {
          select: {
            isCompulsory: true,
            course: { select: { name: true } },
          },
          orderBy: [{ isCompulsory: "desc" }, { course: { name: "asc" } }],
        },
        statusHistory: {
          select: {
            fromStatus: true,
            toStatus: true,
            remarks: true,
            createdAt: true,
            changedBy: { select: { name: true } },
          },
          orderBy: { createdAt: "asc" },
        },
      },
    });

    if (!app) {
      return { success: false, error: "Application not found" };
    }

    // Get all applications by the same student (with sessionId for superseded detection)
    const allStudentApps = await prisma.admissionApplication.findMany({
      where: { studentId: app.studentId },
      select: {
        id: true,
        preferenceOrder: true,
        status: true,
        source: true,
        applicationDate: true,
        decisionDate: true,
        remarks: true,
        admissionWindow: {
          select: {
            sessionId: true,
            program: { select: { name: true } },
            discipline: { select: { name: true } },
          },
        },
        courseSelections: {
          select: {
            isCompulsory: true,
            course: { select: { name: true } },
          },
          orderBy: [{ isCompulsory: "desc" }, { course: { name: "asc" } }],
        },
      },
      orderBy: { preferenceOrder: "asc" },
    });

    // T104: Compute isSuperseded — PENDING apps in sessions where student has an APPROVED app
    const approvedSessionIds = new Set(
      allStudentApps
        .filter((a) => a.status === "APPROVED")
        .map((a) => a.admissionWindow.sessionId)
    );

    const highestMarks =
      app.student.academicRecords[0]?.marksObtained ?? null;

    const detail: ApplicationDetailData = {
      id: app.id,
      student: {
        id: app.student.id,
        fullName: app.student.fullName,
        cnic: app.student.cnic,
        contact: app.student.contact,
        dob: app.student.dob,
        gender: app.student.gender,
        guardianName: app.student.guardianName,
        guardianContact: app.student.guardianContact,
      },
      program: app.admissionWindow.program,
      discipline: app.admissionWindow.discipline,
      preferenceOrder: app.preferenceOrder,
      status: app.status,
      source: app.source,
      applicationDate: app.applicationDate,
      decisionDate: app.decisionDate,
      marksObtained: highestMarks,
      courseSelections: app.courseSelections.map((cs) => ({
        name: cs.course.name,
        isCompulsory: cs.isCompulsory,
      })),
      remarks: app.remarks,
      documents: app.documents,
      statusHistory: app.statusHistory.map((h) => ({
        fromStatus: h.fromStatus,
        toStatus: h.toStatus,
        changedBy: h.changedBy,
        remarks: h.remarks,
        createdAt: h.createdAt,
      })),
      allApplicationsByStudent: allStudentApps.map((a) => ({
        id: a.id,
        windowProgram: a.admissionWindow.program.name,
        windowDiscipline: a.admissionWindow.discipline.name,
        preferenceOrder: a.preferenceOrder,
        status: a.status,
        isSuperseded:
          a.status === "PENDING" &&
          approvedSessionIds.has(a.admissionWindow.sessionId),
        applicationDate: a.applicationDate,
        decisionDate: a.decisionDate,
        remarks: a.remarks,
        source: a.source,
        courseSelections: a.courseSelections.map((cs) => ({
          name: cs.course.name,
          isCompulsory: cs.isCompulsory,
        })),
      })),
      academicRecords: app.student.academicRecords,
    };

    return { success: true, data: detail };
  } catch (error) {
    console.error("Error fetching application detail:", error);
    return { success: false, error: "Failed to fetch application details" };
  }
}

// ============================================
// T068: Approve Application (US6)
// ============================================

export async function approveApplication(
  input: ApproveApplicationInput
): Promise<
  ActionResult<{ status: string; warning?: string; approvedElectives?: ApprovedElective[] }>
> {
  // 004-academic-setup T021: permission module (ADMIN, STAFF — unchanged behaviour)
  const grant = await requirePermission("application.approveWithElectives");
  if (!grant.ok) return { success: false, error: grant.error, code: grant.code };
  const userId = grant.userId;

  const parsed = approveApplicationSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.errors[0].message, code: "VALIDATION" };
  }

  const { applicationId, remarks, electiveCourseIds } = parsed.data;

  try {
    const app = await prisma.admissionApplication.findUnique({
      where: { id: applicationId },
      select: {
        id: true,
        status: true,
        admissionWindowId: true,
        admissionWindow: {
          select: {
            sessionId: true,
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
      return { success: false, error: "Application not found", code: "NOT_FOUND" };
    }

    // Check seat limit for warning
    let warning: string | undefined;
    if (app.admissionWindow.maxSeats !== null) {
      const approvedCount = app.admissionWindow.applications.length;
      if (approvedCount >= app.admissionWindow.maxSeats) {
        const excess = approvedCount - app.admissionWindow.maxSeats + 1;
        warning = `This will exceed the seat limit by ${excess}.`;
      }
    }

    const previousStatus = app.status;

    // 004-academic-setup (FR-017): status + history + approved combination + audit, atomically
    const result = await prisma.$transaction(async (tx) => {
      let approvedElectives: ApprovedElective[] | undefined;
      let changed = false;
      if (electiveCourseIds) {
        const combination = await applyApprovedCombination(tx, applicationId, electiveCourseIds);
        if (!combination.ok) return combination;
        approvedElectives = combination.approvedElectives;
        changed = combination.changed;
      } else {
        await tx.applicationCourseSelection.updateMany({
          where: { applicationId, isRequested: true },
          data: { isApproved: true },
        });
        await tx.applicationCourseSelection.updateMany({
          where: { applicationId, isRequested: false },
          data: { isApproved: false },
        });
      }

      await tx.admissionApplication.update({
        where: { id: applicationId },
        data: {
          status: "APPROVED",
          decisionDate: new Date(),
          remarks: remarks || undefined,
        },
      });
      await tx.applicationStatusHistory.create({
        data: {
          applicationId,
          fromStatus: previousStatus,
          toStatus: "APPROVED",
          changedById: userId,
          remarks: remarks || null,
        },
      });
      await writeAudit(tx, {
        actorId: userId,
        action: AUDIT_ACTIONS.APPLICATION_ELECTIVES_APPROVED,
        entityType: "AdmissionApplication",
        entityId: applicationId,
        sessionId: app.admissionWindow.sessionId,
        details: { adjusted: changed, electiveCourseIds: electiveCourseIds ?? null },
        reason: remarks || null,
      });
      return { ok: true as const, approvedElectives };
    });

    if (!result.ok) {
      return { success: false, error: result.error, code: "VALIDATION" };
    }

    revalidatePath(REVALIDATE_PATH);

    return {
      success: true,
      data: {
        status: "APPROVED",
        warning,
        ...(result.approvedElectives ? { approvedElectives: result.approvedElectives } : {}),
      },
    };
  } catch (error) {
    console.error("Error approving application:", error);
    return { success: false, error: "Failed to approve application" };
  }
}

// ============================================
// 004-academic-setup T022: elective options for the approve dialog (FR-017)
// ============================================

export type ApprovalElectiveOptions = {
  minElectives: number;
  maxElectives: number;
  options: { courseId: number; name: string; code: string }[];
  requestedIds: number[];
  approvedIds: number[];
};

export async function getApprovalElectiveOptions(
  applicationId: string
): Promise<ActionResult<ApprovalElectiveOptions>> {
  const grant = await requirePermission("application.approveWithElectives");
  if (!grant.ok) return { success: false, error: grant.error, code: grant.code };
  if (!applicationId) return { success: false, error: "Application ID is required", code: "VALIDATION" };

  try {
    const app = await prisma.admissionApplication.findUnique({
      where: { id: applicationId },
      select: {
        admissionWindow: { select: { programId: true, disciplineId: true } },
        courseSelections: {
          select: {
            courseId: true,
            isCompulsory: true,
            isRequested: true,
            isApproved: true,
            course: { select: { programLevelId: true } },
          },
        },
      },
    });
    if (!app) return { success: false, error: "Application not found", code: "NOT_FOUND" };

    const levels = [...new Set(app.courseSelections.map((sel) => sel.course.programLevelId))];
    const { programId, disciplineId } = app.admissionWindow;
    const limits = await electiveLimits(prisma, programId, disciplineId);
    const options =
      levels.length === 1
        ? await electiveOptions(prisma, { programId, disciplineId, programLevelId: levels[0] })
        : [];
    const electives = app.courseSelections.filter((sel) => !sel.isCompulsory);

    return {
      success: true,
      data: {
        ...limits,
        options: options.map((c) => ({ courseId: c.id, name: c.name, code: c.code })),
        requestedIds: electives.filter((sel) => sel.isRequested).map((sel) => sel.courseId),
        approvedIds: electives.filter((sel) => sel.isApproved).map((sel) => sel.courseId),
      },
    };
  } catch (error) {
    console.error("Error loading elective options:", error);
    return { success: false, error: "Failed to load elective options" };
  }
}

// ============================================
// T068: Reject Application (US6)
// ============================================

export async function rejectApplication(
  input: RejectApplicationInput
): Promise<ActionResult<{ status: string }>> {
  const userId = await verifyAdminAccess();
  if (typeof userId !== "string") return { success: false, error: userId.error };

  const parsed = rejectApplicationSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.errors[0].message };
  }

  const { applicationId, remarks } = parsed.data;

  try {
    const app = await prisma.admissionApplication.findUnique({
      where: { id: applicationId },
      select: { id: true, status: true },
    });

    if (!app) {
      return { success: false, error: "Application not found" };
    }

    const previousStatus = app.status;

    await prisma.$transaction([
      prisma.admissionApplication.update({
        where: { id: applicationId },
        data: {
          status: "REJECTED",
          decisionDate: new Date(),
          remarks,
        },
      }),
      prisma.applicationStatusHistory.create({
        data: {
          applicationId,
          fromStatus: previousStatus,
          toStatus: "REJECTED",
          changedById: userId,
          remarks,
        },
      }),
    ]);

    revalidatePath(REVALIDATE_PATH);

    return { success: true, data: { status: "REJECTED" } };
  } catch (error) {
    console.error("Error rejecting application:", error);
    return { success: false, error: "Failed to reject application" };
  }
}

// ============================================
// T068: Bulk Approve (US6)
// ============================================

export async function bulkApprove(
  input: BulkApproveInput
): Promise<ActionResult<{ processed: number; skipped: number; warning?: string }>> {
  const userId = await verifyAdminAccess();
  if (typeof userId !== "string") return { success: false, error: userId.error };

  const parsed = bulkApproveSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.errors[0].message };
  }

  const { applicationIds, remarks } = parsed.data;

  try {
    // T108: Only process applications still PENDING (concurrent safety)
    const apps = await prisma.admissionApplication.findMany({
      where: { id: { in: applicationIds }, status: "PENDING" },
      select: {
        id: true,
        status: true,
        admissionWindowId: true,
        admissionWindow: {
          select: {
            maxSeats: true,
            applications: {
              where: { status: "APPROVED" },
              select: { id: true },
            },
          },
        },
      },
    });

    const skipped = applicationIds.length - apps.length;

    if (apps.length === 0) {
      return {
        success: true,
        data: { processed: 0, skipped, warning: "All selected applications were already processed." },
      };
    }

    // Check seat limits across windows
    let warning: string | undefined;
    const windowApprovedCounts = new Map<number, { max: number | null; current: number }>();
    for (const app of apps) {
      if (!windowApprovedCounts.has(app.admissionWindowId)) {
        windowApprovedCounts.set(app.admissionWindowId, {
          max: app.admissionWindow.maxSeats,
          current: app.admissionWindow.applications.length,
        });
      }
    }

    const newApprovalsByWindow = new Map<number, number>();
    for (const app of apps) {
      newApprovalsByWindow.set(
        app.admissionWindowId,
        (newApprovalsByWindow.get(app.admissionWindowId) ?? 0) + 1
      );
    }

    for (const [windowId, newCount] of newApprovalsByWindow) {
      const windowInfo = windowApprovedCounts.get(windowId);
      if (windowInfo?.max !== null && windowInfo) {
        const totalAfter = windowInfo.current + newCount;
        if (totalAfter > windowInfo.max) {
          warning = `This bulk approve will exceed seat limits in one or more windows.`;
          break;
        }
      }
    }

    // Execute atomic transaction
    const now = new Date();
    await prisma.$transaction([
      ...apps.map((app) =>
        prisma.admissionApplication.update({
          where: { id: app.id },
          data: { status: "APPROVED", decisionDate: now, remarks: remarks || undefined },
        })
      ),
      // 004-academic-setup (FR-017): bulk approves exactly what was requested
      ...markRequestedApprovedOps(apps.map((app) => app.id)),
      ...apps.map((app) =>
        prisma.applicationStatusHistory.create({
          data: {
            applicationId: app.id,
            fromStatus: app.status,
            toStatus: "APPROVED",
            changedById: userId,
            remarks: remarks || "Bulk approved",
          },
        })
      ),
    ]);

    revalidatePath(REVALIDATE_PATH);

    return {
      success: true,
      data: { processed: apps.length, skipped, warning },
    };
  } catch (error) {
    console.error("Error bulk approving:", error);
    return { success: false, error: "Failed to bulk approve applications" };
  }
}

// ============================================
// T068: Bulk Reject (US6)
// ============================================

export async function bulkReject(
  input: BulkRejectInput
): Promise<ActionResult<{ processed: number; skipped: number }>> {
  const userId = await verifyAdminAccess();
  if (typeof userId !== "string") return { success: false, error: userId.error };

  const parsed = bulkRejectSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.errors[0].message };
  }

  const { applicationIds, remarks } = parsed.data;

  try {
    // T108: Only process applications still PENDING (concurrent safety)
    const apps = await prisma.admissionApplication.findMany({
      where: { id: { in: applicationIds }, status: "PENDING" },
      select: { id: true, status: true },
    });

    const skipped = applicationIds.length - apps.length;

    if (apps.length === 0) {
      return {
        success: true,
        data: { processed: 0, skipped },
      };
    }

    const now = new Date();
    await prisma.$transaction([
      ...apps.map((app) =>
        prisma.admissionApplication.update({
          where: { id: app.id },
          data: { status: "REJECTED", decisionDate: now, remarks },
        })
      ),
      ...apps.map((app) =>
        prisma.applicationStatusHistory.create({
          data: {
            applicationId: app.id,
            fromStatus: app.status,
            toStatus: "REJECTED",
            changedById: userId,
            remarks,
          },
        })
      ),
    ]);

    revalidatePath(REVALIDATE_PATH);

    return { success: true, data: { processed: apps.length, skipped } };
  } catch (error) {
    console.error("Error bulk rejecting:", error);
    return { success: false, error: "Failed to bulk reject applications" };
  }
}

// ============================================
// T068: Reprocess Application (US6)
// ============================================

export async function reprocessApplication(
  input: ReprocessApplicationInput
): Promise<ActionResult<{ status: string }>> {
  const userId = await verifyAdminAccess();
  if (typeof userId !== "string") return { success: false, error: userId.error };

  const parsed = reprocessApplicationSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.errors[0].message };
  }

  const { applicationId, newStatus, remarks } = parsed.data;

  try {
    const app = await prisma.admissionApplication.findUnique({
      where: { id: applicationId },
      select: { id: true, status: true },
    });

    if (!app) {
      return { success: false, error: "Application not found" };
    }

    const previousStatus = app.status;

    await prisma.$transaction([
      prisma.admissionApplication.update({
        where: { id: applicationId },
        data: {
          status: newStatus,
          decisionDate: new Date(),
          remarks: remarks || undefined,
        },
      }),
      // 004-academic-setup (FR-017): re-approval approves the requested courses
      ...(newStatus === "APPROVED" ? markRequestedApprovedOps([applicationId]) : []),
      prisma.applicationStatusHistory.create({
        data: {
          applicationId,
          fromStatus: previousStatus,
          toStatus: newStatus,
          changedById: userId,
          remarks: remarks || `Reprocessed from ${previousStatus} to ${newStatus}`,
        },
      }),
    ]);

    revalidatePath(REVALIDATE_PATH);

    return { success: true, data: { status: newStatus } };
  } catch (error) {
    console.error("Error reprocessing application:", error);
    return { success: false, error: "Failed to reprocess application" };
  }
}

// ============================================
// Helper: Get filter options for dropdowns
// ============================================

export type FilterOptions = {
  windows: { id: number; label: string }[];
  programs: { id: number; name: string; code: string }[];
  disciplines: { id: number; name: string; code: string }[];
};

export async function getFilterOptions(): Promise<ActionResult<FilterOptions>> {
  const userId = await verifyAdminAccess();
  if (typeof userId !== "string") return { success: false, error: userId.error };

  try {
    const [windows, programs, disciplines] = await Promise.all([
      prisma.admissionWindow.findMany({
        select: {
          id: true,
          program: { select: { name: true, code: true } },
          discipline: { select: { name: true, code: true } },
          session: { select: { name: true } },
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.program.findMany({
        where: { isActive: true },
        select: { id: true, name: true, code: true },
        orderBy: { name: "asc" },
      }),
      prisma.discipline.findMany({
        where: { isActive: true },
        select: { id: true, name: true, code: true },
        orderBy: { name: "asc" },
      }),
    ]);

    return {
      success: true,
      data: {
        windows: windows.map((w) => ({
          id: w.id,
          label: `${w.program.name} - ${w.discipline.name} (${w.session.name})`,
        })),
        programs,
        disciplines,
      },
    };
  } catch (error) {
    console.error("Error fetching filter options:", error);
    return { success: false, error: "Failed to fetch filter options" };
  }
}
