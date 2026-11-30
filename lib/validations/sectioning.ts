// ============================================
// T038 (004-academic-setup P1): sectioning, pending list and elective-change schemas
// FR-020–FR-024, FR-023a, FR-033. Shared by server actions and client forms (Art. VI 6.2).
// ============================================

import { z } from "zod";

const id = (label: string) => z.coerce.number().int().positive(`${label} is required`);

export const intakeKeySchema = z.object({
  sessionId: id("Session"),
  programLevelId: id("Program level"),
  disciplineId: id("Discipline"),
});
export type IntakeKeyInput = z.input<typeof intakeKeySchema>;

export const orderRuleSchema = z.enum(["MERIT", "ALPHABETICAL"]);

const enrollmentIds = z
  .array(z.string().min(1))
  .min(1, "Select at least one student")
  .max(500, "You can select up to 500 students at a time")
  .refine((ids) => new Set(ids).size === ids.length, "Each student can appear only once");

/** FR-022: whole combination, first N of a combination, or picked students */
export const studentSelectionSchema = z.discriminatedUnion("mode", [
  z.object({ mode: z.literal("COMBINATION"), combinationKey: z.string() }),
  z.object({
    mode: z.literal("FIRST_N"),
    combinationKey: z.string(),
    n: z.coerce.number().int().min(1, "Enter how many students (at least 1)"),
    order: orderRuleSchema,
  }),
  z.object({ mode: z.literal("PICK"), enrollmentIds }),
]);
export type StudentSelectionInput = z.input<typeof studentSelectionSchema>;

/** Section names are unique across the institution (FR-020) */
export const sectionNameSchema = z
  .string()
  .trim()
  .min(1, "Section name is required")
  .max(30, "Section name must not exceed 30 characters");

export const sectionAssignmentSchema = z.object({
  intake: intakeKeySchema,
  selection: studentSelectionSchema,
  target: z.union([
    z.object({ sectionId: id("Section") }),
    z.object({ newSectionName: sectionNameSchema }),
  ]),
});
export type SectionAssignmentInput = z.input<typeof sectionAssignmentSchema>;

export const moveStudentsSchema = z.object({
  enrollmentIds,
  toSectionId: id("Target section"),
});
export type MoveStudentsInput = z.input<typeof moveStudentsSchema>;

const reason = z.string().trim().min(3, "Give a reason (at least 3 characters)").max(500);

/** FR-023a: a remark is required */
export const markPendingSchema = z.object({
  enrollmentIds,
  kind: z.enum(["SECTION", "ROLL_NUMBER"]),
  reason,
});
export type MarkPendingInput = z.input<typeof markPendingSchema>;

export const resolvePendingSchema = z.object({
  pendingIds: z.array(z.coerce.number().int().positive()).min(1, "Select at least one pending student").max(500),
  reason: z.string().trim().max(500).optional(),
});
export type ResolvePendingInput = z.input<typeof resolvePendingSchema>;

/** FR-033: electives change within the same discipline */
export const changeElectivesSchema = z.object({
  enrollmentId: z.string().min(1, "Enrollment is required"),
  electiveCourseIds: z.array(z.coerce.number().int().positive()).max(20),
  reason,
});
export type ChangeElectivesInput = z.input<typeof changeElectivesSchema>;
