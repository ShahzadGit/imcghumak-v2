/**
 * Contract: Student Application (US3, US4, US8)
 * Server Actions for browsing, applying, and viewing outcomes
 * Location: app/(dashboard)/dashboard/student/admissions/apply/actions.ts
 */

// ============================================
// Read: Open Admissions List (US3)
// ============================================

/** GET: List open admissions for current student */
// Filters: status = OPEN, startDate <= today, endDate >= today
// Shows: program, discipline, session, available seats, deadline, courses, application status
type OpenAdmissionItem = {
  windowId: number;
  program: { id: number; name: string; code: string; maxApplicationsPerStudent: number };
  discipline: { id: number; name: string; code: string };
  session: { id: number; name: string };
  maxSeats: number | null;
  availableSeats: number | null;    // maxSeats - approved count
  endDate: Date;
  // Course info for this discipline at this program level
  compulsoryCourses: CourseItem[];
  electiveCourses: CourseItem[];
  electiveLimits: { min: number; max: number };
  // Student's application status for this window (null if not applied)
  existingApplication: {
    id: string;
    status: "PENDING" | "APPROVED" | "REJECTED";
    preferenceOrder: number;
  } | null;
  // Whether student can apply (not at max apps for this program)
  canApply: boolean;
  canApplyReason?: string; // "Maximum applications reached for this program"
};

type CourseItem = {
  id: number;
  name: string;
  code: string;
  creditHours: number | null;
  isCompulsory: boolean;
};

// ============================================
// Submit: Application (US4)
// ============================================

/** POST: Submit application to an admission window */
type SubmitApplicationInput = {
  admissionWindowId: number;
  preferenceOrder: number;           // 1, 2, 3...
  selectedElectiveCourseIds: number[]; // elective course IDs
};
// Auth: Current student, status APPLICANT or ENROLLED
// Preconditions validated server-side:
//   - Profile complete (fullName, CNIC, contact, dob, gender, guardianName, guardianContact)
//   - At least 1 AcademicRecord exists
//   - Window is OPEN with startDate <= now <= endDate
//   - Student hasn't already applied to this window
//   - Student hasn't exceeded Program.maxApplicationsPerStudent for this program+session
//   - preferenceOrder is unique per student per program+session
//   - Elective count within ProgramDiscipline.minElectives..maxElectives range
//   - All selectedElectiveCourseIds are valid elective courses for this discipline
//   - No pending ProfileClaimRequest for this user
// Side effects:
//   - Creates AdmissionApplication (status: PENDING, source: ONLINE)
//   - Creates ApplicationCourseSelection records (compulsory auto-included + electives)
//   - applicationDate = now()
// Revalidates: /dashboard/student/admissions

type SubmitApplicationResult = ActionResult<{
  applicationId: string;
  referenceId: string;        // human-readable reference
  coursesSelected: number;    // total (compulsory + electives)
}>;

// ============================================
// Read: My Applications (US8)
// ============================================

/** GET: List current student's applications */
type MyApplicationItem = {
  id: string;
  admissionWindow: {
    program: { name: string; code: string };
    discipline: { name: string; code: string };
    session: { name: string };
  };
  preferenceOrder: number;
  applicationDate: Date;
  status: "PENDING" | "APPROVED" | "REJECTED";
  decisionDate: Date | null;
  remarks: string | null;
  source: "ONLINE" | "MANUAL";
  courseSelections: {
    course: { name: string; code: string };
    isCompulsory: boolean;
  }[];
};
