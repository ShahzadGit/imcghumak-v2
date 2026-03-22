/**
 * Contract: Student Profile Management (US3A)
 * Server Actions for tabbed profile with independent saves
 * Location: app/(dashboard)/dashboard/student/profile/actions.ts
 */

// ============================================
// Read: Get Profile
// ============================================

/** GET: Full profile for current student */
type StudentProfile = {
  id: string;
  fullName: string;
  status: string;
  // Personal
  dob: Date | null;
  gender: "MALE" | "FEMALE" | "OTHER" | null;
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
  isComplete: boolean;       // all required fields + at least 1 academic record
  tabCompletion: {
    personal: boolean;       // fullName, dob, gender, cnic filled
    contact: boolean;        // contact filled
    guardian: boolean;       // guardianName, guardianContact filled
    academicRecords: boolean; // at least 1 record exists
  };
};

type AcademicRecordItem = {
  id: number;
  degreeName: string | null;
  boardName: string | null;
  passingYear: number | null;
  boardRollNo: string | null;
  totalMarks: number | null;
  marksObtained: number | null;
  grade: string | null;
};

// ============================================
// Save: Personal Info Tab
// ============================================

/** PATCH: Save personal information */
type SavePersonalInfoInput = {
  fullName: string;          // required, min 2 chars
  dob: Date;                 // required
  gender: "MALE" | "FEMALE" | "OTHER"; // required
  cnic: string;              // required, 13 digits, unique
  avatar?: string;           // optional URL
  boardOrUniReg?: string;    // optional
};
// Auth: Current student, status must be APPLICANT
// Fails if: CNIC already exists on another student
// Revalidates: /dashboard/student/profile

// ============================================
// Save: Contact Details Tab
// ============================================

/** PATCH: Save contact details */
type SaveContactInput = {
  contact: string;           // required, phone format
  contactWtp?: string;       // optional
  presentAddress?: string;   // optional
};
// Auth: Current student, status must be APPLICANT

// ============================================
// Save: Guardian Info Tab
// ============================================

/** PATCH: Save guardian information */
type SaveGuardianInput = {
  guardianName: string;      // required
  guardianContact: string;   // required, phone format
  guardianCNIC?: string;     // optional, 13 digits
  guardianOccupation?: string; // optional
  guardianAddress?: string;  // optional
};
// Auth: Current student, status must be APPLICANT

// ============================================
// CRUD: Academic Records Tab
// ============================================

/** POST: Add academic record */
type AddAcademicRecordInput = {
  degreeName: string;
  boardName: string;
  passingYear: number;       // 4-digit year
  boardRollNo?: string;
  totalMarks: number;        // positive
  marksObtained: number;     // <= totalMarks
  grade?: string;
};
// Auth: Current student, status must be APPLICANT

/** PATCH: Update academic record */
type UpdateAcademicRecordInput = AddAcademicRecordInput & { id: number };

/** DELETE: Remove academic record */
type DeleteAcademicRecordInput = { id: number };
// Fails if: record is referenced by a submitted application's merit evaluation

// ============================================
// Admin: Edit Student Profile (FR-010H)
// ============================================

/** PATCH: Admin edits any student's profile */
type AdminEditProfileInput = {
  studentId: string;
  // Any combination of fields from all tabs
  fullName?: string;
  dob?: Date;
  gender?: "MALE" | "FEMALE" | "OTHER";
  cnic?: string;
  contact?: string;
  contactWtp?: string;
  presentAddress?: string;
  guardianName?: string;
  guardianContact?: string;
  guardianCNIC?: string;
  guardianOccupation?: string;
  guardianAddress?: string;
};
// Auth: Admin/Staff only — no status restriction
