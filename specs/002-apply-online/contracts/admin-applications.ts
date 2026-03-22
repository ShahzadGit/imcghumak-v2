/**
 * Contract: Admin Application Management (US5, US6)
 * Server Actions for dashboard, filtering, and processing
 * Location: app/(dashboard)/dashboard/admin/admissions/applications/actions.ts
 */

// ============================================
// Dashboard Stats (US5, FR-030)
// ============================================

/** GET: Aggregated dashboard stats */
type DashboardStatsQuery = {
  sessionId?: number;    // filter by session
};

type DashboardStats = {
  totalApplications: number;
  pending: number;
  approved: number;
  rejected: number;
  byProgram: ProgramStats[];
};

type ProgramStats = {
  program: { id: number; name: string; code: string };
  total: number;
  pending: number;
  approved: number;
  rejected: number;
  disciplines: DisciplineStats[];
};

type DisciplineStats = {
  discipline: { id: number; name: string; code: string };
  total: number;
  pending: number;
  approved: number;
  rejected: number;
  courseCombinations: CourseCombinationStats[];
};

type CourseCombinationStats = {
  electiveNames: string[];   // sorted elective course names
  electiveKey: string;       // joined string for grouping key
  total: number;
  pending: number;
  approved: number;
  rejected: number;
};

// ============================================
// Application List (US5, FR-031)
// ============================================

/** GET: Filterable, sortable application list */
type ListApplicationsQuery = {
  windowId?: number;
  programId?: number;
  disciplineId?: number;
  status?: "PENDING" | "APPROVED" | "REJECTED";
  source?: "ONLINE" | "MANUAL";
  search?: string;             // student name or CNIC
  courseCombinationKey?: string; // filter by elective set
  dateFrom?: Date;
  dateTo?: Date;
  sortBy?: "applicationDate" | "marksObtained" | "fullName";
  sortOrder?: "asc" | "desc";
  page?: number;               // default: 1
  pageSize?: number;           // default: 50
};

type ApplicationListItem = {
  id: string;
  student: {
    id: string;
    fullName: string;
    cnic: string | null;
  };
  program: { name: string; code: string };
  discipline: { name: string; code: string };
  preferenceOrder: number;
  status: "PENDING" | "APPROVED" | "REJECTED";
  source: "ONLINE" | "MANUAL";
  applicationDate: Date;
  decisionDate: Date | null;
  marksObtained: number | null;  // from highest AcademicRecord
  courseSelections: { name: string; isCompulsory: boolean }[];
};

type ApplicationListResult = {
  items: ApplicationListItem[];
  total: number;
  page: number;
  pageSize: number;
};

// ============================================
// Application Detail (US5 scenario 9)
// ============================================

/** GET: Full application detail */
type ApplicationDetail = ApplicationListItem & {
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
    changedBy: { name: string } | null;  // null for system actions
    remarks: string | null;
    createdAt: Date;
  }[];
  allApplicationsByStudent: {
    id: string;
    windowProgram: string;
    windowDiscipline: string;
    preferenceOrder: number;
    status: string;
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
// Process Applications (US6, FR-032-036)
// ============================================

/** PATCH: Approve single application */
type ApproveApplicationInput = {
  applicationId: string;
  remarks?: string;
};
// Side effects: status → APPROVED, decisionDate = now()
// Warning if: exceeds maxSeats (returns warning, requires confirmation)

type ApproveResult = ActionResult<{
  status: "APPROVED";
  warning?: string; // "This will exceed the seat limit by N."
}>;

/** PATCH: Reject single application */
type RejectApplicationInput = {
  applicationId: string;
  remarks: string;          // required for rejection
};

/** PATCH: Bulk approve */
type BulkApproveInput = {
  applicationIds: string[];
  remarks?: string;
};
// Atomic transaction — all succeed or all fail
// Returns: count of approved applications

type BulkResult = ActionResult<{ count: number; warning?: string }>;

/** PATCH: Bulk reject */
type BulkRejectInput = {
  applicationIds: string[];
  remarks: string;
};

/** PATCH: Re-process (change already-processed status) */
type ReprocessInput = {
  applicationId: string;
  newStatus: "APPROVED" | "REJECTED";
  remarks?: string;
};
// Only allowed with confirmation (client handles dialog)
// Updates decisionDate to now()
