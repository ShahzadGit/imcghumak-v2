// ============================================
// T001: Zod Validation Schemas for Academic Entities
// Program, Discipline, Course, Section, Session, ProgramDiscipline, CourseDiscipline
// ============================================

import { z } from "zod";

/**
 * Academic type enum matching Prisma
 */
export const academicTypes = ["ANNUAL", "SEMESTER"] as const;
export type AcademicType = (typeof academicTypes)[number];

// ============================================
// Programs
// ============================================

/**
 * Create a new Program
 * Side effect: Auto-generates ProgramLevel records
 */
export const createProgramSchema = z.object({
  name: z
    .string()
    .min(2, "Program name must be at least 2 characters")
    .max(200, "Program name must not exceed 200 characters"),
  code: z
    .string()
    .min(1, "Program code is required")
    .max(20, "Program code must not exceed 20 characters")
    .transform((val) => val.toUpperCase()),
  academicType: z.enum(academicTypes, {
    errorMap: () => ({ message: "Please select a valid academic type" }),
  }),
  durationYears: z
    .number()
    .int("Duration must be a whole number")
    .positive("Duration must be at least 1 year")
    .max(10, "Duration must not exceed 10 years"),
  totalLevels: z
    .number()
    .int("Total levels must be a whole number")
    .positive("Total levels must be at least 1")
    .max(20, "Total levels must not exceed 20"),
  maxApplicationsPerStudent: z
    .number()
    .int("Must be a whole number")
    .positive("Must be at least 1")
    .optional()
    .default(3),
});

export type CreateProgramInput = z.infer<typeof createProgramSchema>;

/**
 * Update an existing Program
 */
export const updateProgramSchema = z.object({
  id: z.number().int().positive("Program ID is required"),
  name: z
    .string()
    .min(2, "Program name must be at least 2 characters")
    .max(200, "Program name must not exceed 200 characters")
    .optional(),
  code: z
    .string()
    .min(1, "Program code is required")
    .max(20, "Program code must not exceed 20 characters")
    .transform((val) => val.toUpperCase())
    .optional(),
  isActive: z.boolean().optional(),
  maxApplicationsPerStudent: z
    .number()
    .int("Must be a whole number")
    .positive("Must be at least 1")
    .optional(),
});

export type UpdateProgramInput = z.infer<typeof updateProgramSchema>;

/**
 * Toggle Program active status (soft delete)
 */
export const toggleProgramActiveSchema = z.object({
  id: z.number().int().positive("Program ID is required"),
});

export type ToggleProgramActiveInput = z.infer<typeof toggleProgramActiveSchema>;

/**
 * Program form schema (used by ProgramForm component)
 */
export const programFormSchema = z.object({
  name: z
    .string()
    .min(2, "Program name must be at least 2 characters")
    .max(200, "Program name must not exceed 200 characters"),
  code: z
    .string()
    .min(1, "Program code is required")
    .max(20, "Program code must not exceed 20 characters"),
  academicType: z.enum(academicTypes, {
    errorMap: () => ({ message: "Please select a valid academic type" }),
  }),
  durationYears: z.coerce
    .number()
    .int("Duration must be a whole number")
    .positive("Duration must be at least 1 year")
    .max(10, "Duration must not exceed 10 years"),
  totalLevels: z.coerce
    .number()
    .int("Total levels must be a whole number")
    .positive("Total levels must be at least 1")
    .max(20, "Total levels must not exceed 20"),
  maxApplicationsPerStudent: z.coerce
    .number()
    .int("Must be a whole number")
    .positive("Must be at least 1")
    .optional()
    .default(3),
});

export type ProgramFormInput = z.infer<typeof programFormSchema>;

// ============================================
// Disciplines
// ============================================

/**
 * Create a new Discipline
 */
export const createDisciplineSchema = z.object({
  name: z
    .string()
    .min(2, "Discipline name must be at least 2 characters")
    .max(200, "Discipline name must not exceed 200 characters"),
  code: z
    .string()
    .min(1, "Discipline code is required")
    .max(20, "Discipline code must not exceed 20 characters")
    .transform((val) => val.toUpperCase()),
});

export type CreateDisciplineInput = z.infer<typeof createDisciplineSchema>;

/**
 * Update an existing Discipline
 */
export const updateDisciplineSchema = z.object({
  id: z.number().int().positive("Discipline ID is required"),
  name: z
    .string()
    .min(2, "Discipline name must be at least 2 characters")
    .max(200, "Discipline name must not exceed 200 characters")
    .optional(),
  code: z
    .string()
    .min(1, "Discipline code is required")
    .max(20, "Discipline code must not exceed 20 characters")
    .transform((val) => val.toUpperCase())
    .optional(),
  isActive: z.boolean().optional(),
});

export type UpdateDisciplineInput = z.infer<typeof updateDisciplineSchema>;

/**
 * Toggle Discipline active status
 */
export const toggleDisciplineActiveSchema = z.object({
  id: z.number().int().positive("Discipline ID is required"),
});

export type ToggleDisciplineActiveInput = z.infer<typeof toggleDisciplineActiveSchema>;

/**
 * Discipline form schema (used by DisciplineForm component)
 */
export const disciplineFormSchema = z.object({
  name: z
    .string()
    .min(2, "Discipline name must be at least 2 characters")
    .max(200, "Discipline name must not exceed 200 characters"),
  code: z
    .string()
    .min(1, "Discipline code is required")
    .max(20, "Discipline code must not exceed 20 characters"),
});

export type DisciplineFormInput = z.infer<typeof disciplineFormSchema>;

// ============================================
// ProgramDiscipline (linking with elective limits)
// ============================================

/**
 * Link a Discipline to a Program with elective limits
 */
export const linkDisciplineSchema = z
  .object({
    programId: z.number().int().positive("Program is required"),
    disciplineId: z.number().int().positive("Discipline is required"),
    minElectives: z
      .number()
      .int("Must be a whole number")
      .min(0, "Minimum electives cannot be negative")
      .default(0),
    maxElectives: z
      .number()
      .int("Must be a whole number")
      .min(0, "Maximum electives cannot be negative")
      .default(0),
  })
  .refine((data) => data.maxElectives >= data.minElectives, {
    message: "Maximum electives must be greater than or equal to minimum electives",
    path: ["maxElectives"],
  });

export type LinkDisciplineInput = z.infer<typeof linkDisciplineSchema>;

/**
 * Update ProgramDiscipline elective limits
 */
export const updateProgramDisciplineSchema = z
  .object({
    id: z.number().int().positive("ProgramDiscipline ID is required"),
    minElectives: z
      .number()
      .int("Must be a whole number")
      .min(0, "Minimum electives cannot be negative")
      .optional(),
    maxElectives: z
      .number()
      .int("Must be a whole number")
      .min(0, "Maximum electives cannot be negative")
      .optional(),
  })
  .refine(
    (data) => {
      if (data.minElectives !== undefined && data.maxElectives !== undefined) {
        return data.maxElectives >= data.minElectives;
      }
      return true;
    },
    {
      message: "Maximum electives must be greater than or equal to minimum electives",
      path: ["maxElectives"],
    }
  );

export type UpdateProgramDisciplineInput = z.infer<typeof updateProgramDisciplineSchema>;

/**
 * Unlink Discipline from Program
 */
export const unlinkDisciplineSchema = z.object({
  id: z.number().int().positive("ProgramDiscipline ID is required"),
});

export type UnlinkDisciplineInput = z.infer<typeof unlinkDisciplineSchema>;

// ============================================
// Courses
// ============================================

/**
 * Create a new Course with CourseDiscipline links
 */
export const createCourseSchema = z.object({
  name: z
    .string()
    .min(2, "Course name must be at least 2 characters")
    .max(200, "Course name must not exceed 200 characters"),
  code: z
    .string()
    .min(1, "Course code is required")
    .max(20, "Course code must not exceed 20 characters")
    .transform((val) => val.toUpperCase()),
  programId: z.number().int().positive("Program is required"),
  programLevelId: z.number().int().positive("Program level is required"),
  creditHours: z
    .number()
    .int("Credit hours must be a whole number")
    .positive("Credit hours must be positive")
    .max(12, "Credit hours must not exceed 12")
    .optional()
    .nullable(),
  isCompulsory: z.boolean({
    required_error: "Please specify if the course is compulsory",
  }),
  disciplineIds: z
    .array(z.number().int().positive())
    .min(1, "At least one discipline must be selected"),
});

export type CreateCourseInput = z.infer<typeof createCourseSchema>;

/**
 * Update an existing Course
 */
export const updateCourseSchema = z.object({
  id: z.number().int().positive("Course ID is required"),
  name: z
    .string()
    .min(2, "Course name must be at least 2 characters")
    .max(200, "Course name must not exceed 200 characters")
    .optional(),
  code: z
    .string()
    .min(1, "Course code is required")
    .max(20, "Course code must not exceed 20 characters")
    .transform((val) => val.toUpperCase())
    .optional(),
  creditHours: z
    .number()
    .int("Credit hours must be a whole number")
    .positive("Credit hours must be positive")
    .max(12, "Credit hours must not exceed 12")
    .optional()
    .nullable(),
  isCompulsory: z.boolean().optional(),
  isActive: z.boolean().optional(),
});

export type UpdateCourseInput = z.infer<typeof updateCourseSchema>;

/**
 * Toggle Course active status
 */
export const toggleCourseActiveSchema = z.object({
  id: z.number().int().positive("Course ID is required"),
});

export type ToggleCourseActiveInput = z.infer<typeof toggleCourseActiveSchema>;

/**
 * Manage CourseDiscipline links (full replacement)
 */
export const manageCourseDisciplinesSchema = z.object({
  courseId: z.number().int().positive("Course ID is required"),
  disciplineIds: z
    .array(z.number().int().positive())
    .min(1, "At least one discipline must be selected"),
});

export type ManageCourseDisciplinesInput = z.infer<typeof manageCourseDisciplinesSchema>;

/**
 * Course form schema (used by CourseForm component)
 */
export const courseFormSchema = z.object({
  name: z
    .string()
    .min(2, "Course name must be at least 2 characters")
    .max(200, "Course name must not exceed 200 characters"),
  code: z
    .string()
    .min(1, "Course code is required")
    .max(20, "Course code must not exceed 20 characters"),
  programId: z.coerce.number().int().positive("Program is required"),
  programLevelId: z.coerce.number().int().positive("Program level is required"),
  creditHours: z.coerce
    .number()
    .int("Credit hours must be a whole number")
    .positive("Credit hours must be positive")
    .max(12, "Credit hours must not exceed 12")
    .optional(),
  isCompulsory: z.boolean().default(true),
  disciplineIds: z
    .array(z.coerce.number().int().positive())
    .min(1, "At least one discipline must be selected"),
});

export type CourseFormInput = z.infer<typeof courseFormSchema>;

// ============================================
// Sections
// ============================================

/**
 * Create a new Section
 */
export const createSectionSchema = z.object({
  programLevelId: z.number().int().positive("Program level is required"),
  disciplineId: z.number().int().positive("Discipline is required"),
  name: z
    .string()
    .min(1, "Section name is required")
    .max(10, "Section name must not exceed 10 characters"),
});

export type CreateSectionInput = z.infer<typeof createSectionSchema>;

/**
 * Update an existing Section
 */
export const updateSectionSchema = z.object({
  id: z.number().int().positive("Section ID is required"),
  name: z
    .string()
    .min(1, "Section name is required")
    .max(10, "Section name must not exceed 10 characters")
    .optional(),
  isActive: z.boolean().optional(),
});

export type UpdateSectionInput = z.infer<typeof updateSectionSchema>;

/**
 * Toggle Section active status
 */
export const toggleSectionActiveSchema = z.object({
  id: z.number().int().positive("Section ID is required"),
});

export type ToggleSectionActiveInput = z.infer<typeof toggleSectionActiveSchema>;

/**
 * Section form schema (used by SectionForm component)
 */
export const sectionFormSchema = z.object({
  programLevelId: z.coerce.number().int().positive("Program level is required"),
  disciplineId: z.coerce.number().int().positive("Discipline is required"),
  name: z
    .string()
    .min(1, "Section name is required")
    .max(10, "Section name must not exceed 10 characters"),
});

export type SectionFormInput = z.infer<typeof sectionFormSchema>;

// ============================================
// Academic Sessions
// ============================================

/**
 * Create a new Academic Session
 */
export const createSessionSchema = z
  .object({
    name: z
      .string()
      .min(1, "Session name is required")
      .max(50, "Session name must not exceed 50 characters"),
    startDate: z.coerce.date({ required_error: "Start date is required" }),
    endDate: z.coerce.date({ required_error: "End date is required" }),
    isActive: z.boolean().optional().default(false),
  })
  .refine((data) => data.endDate > data.startDate, {
    message: "End date must be after start date",
    path: ["endDate"],
  });

export type CreateSessionInput = z.infer<typeof createSessionSchema>;

/**
 * Update an existing Session
 */
export const updateSessionSchema = z
  .object({
    id: z.number().int().positive("Session ID is required"),
    name: z
      .string()
      .min(1, "Session name is required")
      .max(50, "Session name must not exceed 50 characters")
      .optional(),
    startDate: z.coerce.date().optional(),
    endDate: z.coerce.date().optional(),
    isActive: z.boolean().optional(),
  })
  .refine(
    (data) => {
      if (data.startDate && data.endDate) {
        return data.endDate > data.startDate;
      }
      return true;
    },
    {
      message: "End date must be after start date",
      path: ["endDate"],
    }
  );

export type UpdateSessionInput = z.infer<typeof updateSessionSchema>;

/**
 * Toggle Session active status
 */
export const toggleSessionActiveSchema = z.object({
  id: z.number().int().positive("Session ID is required"),
  isActive: z.boolean(),
});

export type ToggleSessionActiveInput = z.infer<typeof toggleSessionActiveSchema>;

/**
 * Session form schema (used by SessionForm component)
 */
export const sessionFormSchema = z
  .object({
    name: z
      .string()
      .min(1, "Session name is required")
      .max(50, "Session name must not exceed 50 characters"),
    startDate: z.coerce.date({ required_error: "Start date is required" }),
    endDate: z.coerce.date({ required_error: "End date is required" }),
    isActive: z.boolean().default(false),
  })
  .refine((data) => data.endDate > data.startDate, {
    message: "End date must be after start date",
    path: ["endDate"],
  });

export type SessionFormInput = z.infer<typeof sessionFormSchema>;
