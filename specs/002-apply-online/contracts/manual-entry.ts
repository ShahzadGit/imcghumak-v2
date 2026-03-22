/**
 * Contract: Manual Entry & Claim Flow (US5A)
 * Server Actions for manual admission and CNIC-based claim
 * Location: app/(dashboard)/dashboard/admin/admissions/manual-entry/actions.ts
 *           app/(dashboard)/dashboard/admin/admissions/claims/actions.ts
 */

// ============================================
// Manual Student + Application (FR-031B-031D)
// ============================================

/** POST: Create manual student profile + application in one transaction */
type CreateManualEntryInput = {
  // Student profile (same required fields as online)
  fullName: string;
  dob: Date;
  gender: "MALE" | "FEMALE" | "OTHER";
  cnic: string;                    // unique — warns if existing
  contact: string;
  guardianName: string;
  guardianContact: string;
  // Optional profile fields
  contactWtp?: string;
  presentAddress?: string;
  guardianCNIC?: string;
  guardianOccupation?: string;
  guardianAddress?: string;
  boardOrUniReg?: string;
  // Academic record (at least one required)
  academicRecords: {
    degreeName: string;
    boardName: string;
    passingYear: number;
    boardRollNo?: string;
    totalMarks: number;
    marksObtained: number;
    grade?: string;
  }[];
  // Application
  admissionWindowId: number;
  preferenceOrder: number;
  selectedElectiveCourseIds: number[];
};
// Auth: Admin/Staff only
// Side effects:
//   1. Creates Student record (userId = null, status = APPLICANT)
//   2. Creates AcademicRecord(s)
//   3. Creates AdmissionApplication (source = MANUAL, status = PENDING)
//   4. Creates ApplicationCourseSelection records
// Validation: Same rules as online (elective min/max, preference uniqueness, CNIC unique)
// CNIC check: If CNIC exists, return warning + existing student info

type CreateManualEntryResult = ActionResult<{
  studentId: string;
  applicationId: string;
  warning?: string; // "A student with this CNIC already exists"
  existingStudent?: { id: string; fullName: string; userId: string | null };
}>;

// ============================================
// Manual Entry with Existing Student
// ============================================

/** POST: Create application for existing manual student */
type CreateManualApplicationInput = {
  studentId: string;               // existing student (userId = null)
  admissionWindowId: number;
  preferenceOrder: number;
  selectedElectiveCourseIds: number[];
};
// For when CNIC matches and Admin chooses to use existing profile

// ============================================
// Claim Flow (FR-031E)
// ============================================

/** GET: List pending claim requests */
type ClaimRequestItem = {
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
  reviewedBy?: { name: string } | null;
  reviewedAt?: Date | null;
};

/** PATCH: Approve claim request */
type ApproveClaimInput = { claimId: string };
// Side effects:
//   1. Set targetStudent.userId = claimant.userId
//   2. Set claim status = APPROVED, reviewedById, reviewedAt
//   3. Link all existing applications/records to the User
// Auth: Admin only

/** PATCH: Reject claim request */
type RejectClaimInput = { claimId: string };
// Side effects:
//   1. Create new Student for claimant (CNIC = null, fullName from User.name)
//   2. Set claim status = REJECTED, reviewedById, reviewedAt
// Auth: Admin only

// ============================================
// CNIC Check During Registration (extends auth signup)
// ============================================

/** Called during signup flow when student enters CNIC */
// If CNIC matches a Student with userId = null:
//   - Show prompt: "We found an existing profile with this CNIC. Request to link?"
//   - If user confirms: Create ProfileClaimRequest (PENDING), do NOT create Student
//   - If user declines: Create Student with null CNIC
// If CNIC doesn't match: Normal registration flow (create Student with CNIC)
