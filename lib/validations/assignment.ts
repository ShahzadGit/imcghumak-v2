// ============================================
// T053 (004-academic-setup P2): teacher assignment, combined class and settings schemas
// FR-040–FR-045, FR-057. Shared by server actions and client forms (Art. VI 6.2).
// Contract: specs/004-academic-setup/contracts/p2-faculty-assignment.ts
// ============================================

import { z } from "zod";

const id = (label: string) => z.coerce.number().int().positive(`${label} is required`);
const facultyId = z.string().min(1, "Choose a teacher");

/** Bounds for the weekly target of a course (FR-057) */
export const WEEKLY_PERIODS_MAX = 20;

export const assignmentGridQuerySchema = z.object({
  sessionId: id("Session"),
  programLevelId: id("Level"),
});
export type AssignmentGridQueryInput = z.input<typeof assignmentGridQuerySchema>;

export const assignTeacherSchema = z.object({
  sessionId: id("Session"),
  courseId: id("Course"),
  sectionId: id("Section"),
  facultyId,
});
export type AssignTeacherInput = z.input<typeof assignTeacherSchema>;

export const unassignTeacherSchema = z.object({
  classGroupId: id("Class"),
  reason: z.string().trim().max(500).optional(),
});
export type UnassignTeacherInput = z.input<typeof unassignTeacherSchema>;

export const assignmentHistoryQuerySchema = z.object({
  sessionId: id("Session"),
  courseId: id("Course"),
  sectionId: id("Section"),
});
export type AssignmentHistoryQueryInput = z.input<typeof assignmentHistoryQuerySchema>;

const sectionIdList = z
  .array(z.coerce.number().int().positive())
  .refine((ids) => new Set(ids).size === ids.length, "Each section can be chosen only once");

export const createCombinedClassSchema = z.object({
  sessionId: id("Session"),
  courseId: id("Course"),
  sectionIds: sectionIdList.refine((ids) => ids.length >= 2, "A combined class needs at least 2 sections"),
  facultyId,
  name: z.string().trim().max(100).optional(),
});
export type CreateCombinedClassInput = z.input<typeof createCombinedClassSchema>;

/** Removing back to one section turns the group into a normal class. */
export const updateCombinedClassSchema = z.object({
  classGroupId: id("Class"),
  sectionIds: sectionIdList.refine((ids) => ids.length >= 1, "Keep at least one section"),
});
export type UpdateCombinedClassInput = z.input<typeof updateCombinedClassSchema>;

export const academicSettingsSchema = z
  .object({
    maxTeacherPeriodsPerWeek: z.coerce
      .number()
      .int("Use a whole number")
      .min(1, "Periods per week must be between 1 and 60")
      .max(60, "Periods per week must be between 1 and 60"),
    maxTeacherPeriodsPerDay: z.coerce
      .number()
      .int("Use a whole number")
      .min(1, "Periods per day must be between 1 and 12")
      .max(12, "Periods per day must be between 1 and 12"),
  })
  .refine((s) => s.maxTeacherPeriodsPerDay <= s.maxTeacherPeriodsPerWeek, {
    message: "Periods per day cannot be more than periods per week",
    path: ["maxTeacherPeriodsPerDay"],
  });
export type AcademicSettingsInput = z.input<typeof academicSettingsSchema>;

export const courseScheduleTargetSchema = z.object({
  courseId: id("Course"),
  // Empty input = no target
  weeklyPeriods: z.preprocess(
    (v) => (v === "" || v === undefined || v === null ? null : Number(v)),
    z
      .number({ invalid_type_error: "Enter a number of periods" })
      .int("Use a whole number")
      .min(1, `Periods per week must be between 1 and ${WEEKLY_PERIODS_MAX}`)
      .max(WEEKLY_PERIODS_MAX, `Periods per week must be between 1 and ${WEEKLY_PERIODS_MAX}`)
      .nullable()
  ),
  needsConsecutivePeriods: z.boolean(),
});
export type CourseScheduleTargetInput = z.input<typeof courseScheduleTargetSchema>;
