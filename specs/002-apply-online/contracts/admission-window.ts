/**
 * Contract: Admission Window Management (US2)
 * Server Actions for window CRUD and lifecycle transitions
 * Location: app/(dashboard)/dashboard/admin/admissions/windows/actions.ts
 */

// ============================================
// Create Window
// ============================================

/** POST: Create an admission window */
type CreateWindowInput = {
  programId: number;
  disciplineId: number;
  sessionId: number;
  maxSeats?: number;       // null = unlimited
  startDate: Date;
  endDate: Date;           // must be after startDate
};
// Auth: Admin/Staff only
// Side effects: Creates with status = DRAFT, openedById = current user
// Fails if: same program+discipline+session combination exists
// Revalidates: /dashboard/admin/admissions/windows

type CreateWindowResult = ActionResult<{ id: number; status: "DRAFT" }>;

// ============================================
// Update Window Status (Lifecycle)
// ============================================

/** PATCH: Transition window status */
type UpdateWindowStatusInput = {
  id: number;
  status: "OPEN" | "CLOSED" | "CANCELLED";
};
// Valid transitions:
//   DRAFT → OPEN
//   DRAFT → CANCELLED
//   OPEN → CLOSED
//   OPEN → CANCELLED
// Side effects on CANCEL:
//   All PENDING applications → REJECTED with remark "Admission window cancelled."
//   APPROVED applications are NOT affected
//   Warning returned if APPROVED apps exist: "This window has N approved applications."

type UpdateWindowStatusResult = ActionResult<{
  previousStatus: string;
  newStatus: string;
  applicationsRejected?: number;
  warning?: string;
}>;

// ============================================
// Update Window Details
// ============================================

/** PATCH: Update window dates/seats */
type UpdateWindowInput = {
  id: number;
  maxSeats?: number | null;
  startDate?: Date;
  endDate?: Date;
};
// Only allowed when status = DRAFT

// ============================================
// Read: List Windows
// ============================================

/** GET: List all windows (Admin view) */
type ListWindowsQuery = {
  programId?: number;
  disciplineId?: number;
  sessionId?: number;
  status?: "DRAFT" | "OPEN" | "CLOSED" | "CANCELLED";
};

type WindowListItem = {
  id: number;
  program: { id: number; name: string; code: string };
  discipline: { id: number; name: string; code: string };
  session: { id: number; name: string };
  openedBy: { id: string; name: string };
  maxSeats: number | null;
  startDate: Date;
  endDate: Date;
  status: string;
  applicationCount: number;
  approvedCount: number;
};

// ============================================
// Read: Window Detail
// ============================================

/** GET: Single window with stats */
type WindowDetail = WindowListItem & {
  pendingCount: number;
  rejectedCount: number;
  availableSeats: number | null; // maxSeats - approvedCount, null if unlimited
};
