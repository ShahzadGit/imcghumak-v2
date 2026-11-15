/**
 * Contract: Lookup Data Management (US1)
 * Server Actions for Program, Discipline, Course, Section, Session CRUD
 * Location: app/(dashboard)/dashboard/admin/academic/[entity]/actions.ts
 */

// ============================================
// Programs
// ============================================

/** POST: Create a new Program */
type CreateProgramInput = {
  name: string;           // unique, required
  code: string;           // unique, required
  academicType: "ANNUAL" | "SEMESTER";
  durationYears: number;  // positive integer
  totalLevels: number;    // positive integer
  maxApplicationsPerStudent?: number; // default: 3
};
type CreateProgramResult = ActionResult<{ id: number; levelsCreated: number }>;
// Side effects: Auto-generates ProgramLevel records (I, II, III...)
// Auth: Admin only
// Revalidates: /dashboard/admin/academic/programs

/** PATCH: Update a Program */
type UpdateProgramInput = {
  id: number;
  name?: string;
  code?: string;
  isActive?: boolean;
  maxApplicationsPerStudent?: number;
};
// Note: Cannot change totalLevels if ProgramLevels have enrollments

/** DELETE: Deactivate a Program (soft delete via isActive) */
type DeactivateProgramInput = { id: number };
// Fails if: active admission windows or enrollments exist (Restrict)

// ============================================
// Disciplines
// ============================================

/** POST: Create a Discipline */
type CreateDisciplineInput = {
  name: string;   // unique
  code: string;   // unique
};

/** POST: Link Discipline to Program */
type LinkDisciplineInput = {
  programId: number;
  disciplineId: number;
  minElectives: number;  // >= 0
  maxElectives: number;  // >= minElectives
};
// Creates ProgramDiscipline record
// Fails if: combination already exists

/** PATCH: Update ProgramDiscipline elective limits */
type UpdateProgramDisciplineInput = {
  id: number;
  minElectives?: number;
  maxElectives?: number;
};

// ============================================
// Courses
// ============================================

/** POST: Create a Course */
type CreateCourseInput = {
  name: string;
  code: string;            // unique
  programId: number;
  programLevelId: number;
  creditHours?: number;
  isCompulsory: boolean;
  disciplineIds: number[]; // linked via CourseDiscipline (at least one required)
};
type CreateCourseResult = ActionResult<{ id: number; disciplineLinks: number }>;
// Side effects: Creates CourseDiscipline records for each disciplineId

/** PATCH: Update a Course */
type UpdateCourseInput = {
  id: number;
  name?: string;
  code?: string;
  creditHours?: number;
  isCompulsory?: boolean;
  isActive?: boolean;
};

/** POST: Link/Unlink Course to Discipline */
type ManageCourseDisciplineInput = {
  courseId: number;
  disciplineIds: number[]; // full replacement — removes unselected, adds new
};

// ============================================
// Sections
// ============================================

/** POST: Create a Section */
type CreateSectionInput = {
  programLevelId: number;
  disciplineId: number;
  name: string;          // "A", "B", "C"
};
// Fails if: same programLevelId + disciplineId + name already exists

// ============================================
// Academic Sessions
// ============================================

/** POST: Create a Session */
type CreateSessionInput = {
  name: string;           // unique, e.g. "2026-2027"
  startDate: Date;
  endDate: Date;          // must be after startDate
  isActive?: boolean;     // default: false
};

/** PATCH: Toggle session active status */
type ToggleSessionInput = { id: number; isActive: boolean };

// ============================================
// Shared Types
// ============================================

type ActionResult<T = void> =
  | { success: true; data: T }
  | { success: false; error: string };
