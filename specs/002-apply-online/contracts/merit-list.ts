/**
 * Contract: Merit List Generation (US7)
 * Server Actions for merit list generation and bulk approval
 * Location: app/(dashboard)/dashboard/admin/admissions/merit/actions.ts
 */

// ============================================
// Generate Merit List (FR-037, FR-038)
// ============================================

/** POST: Generate merit list for a closed window */
type GenerateMeritListInput = {
  admissionWindowId: number;
};
// Preconditions: Window status must be CLOSED
// Ranking: AcademicRecord.marksObtained DESC (highest record per student)
// Tie-breaking: applicationDate ASC (earlier application first)
// Only PENDING applications are ranked

type MeritListItem = {
  rank: number;
  applicationId: string;
  student: {
    id: string;
    fullName: string;
    cnic: string | null;
  };
  marksObtained: number | null;  // best AcademicRecord
  totalMarks: number | null;
  percentage: number | null;      // (marksObtained / totalMarks) * 100
  preferenceOrder: number;
  applicationDate: Date;
  status: "PENDING" | "APPROVED" | "REJECTED";
  source: "ONLINE" | "MANUAL";
};

type MeritListResult = ActionResult<{
  windowId: number;
  maxSeats: number | null;
  items: MeritListItem[];
  totalPending: number;
  totalApproved: number;
}>;

// ============================================
// Approve Top N (FR-039)
// ============================================

/** POST: Approve top N applications from merit list */
type ApproveTopNInput = {
  admissionWindowId: number;
  count: number;              // defaults to maxSeats
};
// Atomic transaction
// Only approves PENDING applications in merit order
// Returns: actual count approved (may be less if fewer PENDING than N)

type ApproveTopNResult = ActionResult<{
  approved: number;
  remaining: number;
  warning?: string; // if count > maxSeats
}>;

// ============================================
// Manual Override (FR-040)
// ============================================

/** PATCH: Override individual merit list entry */
type MeritOverrideInput = {
  applicationId: string;
  action: "APPROVE" | "REJECT";
  remarks?: string;
};
// Same as regular approve/reject but from merit list context
// No rank restriction — Admin can approve any rank
