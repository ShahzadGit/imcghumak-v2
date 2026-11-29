// ============================================
// T019 (004-academic-setup): enrollment confirmation schemas (FR-010–FR-016)
// Shared by the server actions and the client UI (Art. VI 6.2).
// ============================================

import { z } from "zod";

const optionalId = z.coerce.number().int().positive().optional();

export const listEnrollableSchema = z.object({
  sessionId: optionalId,
  programId: optionalId,
  programLevelId: optionalId,
  disciplineId: optionalId,
  search: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(200).default(50),
});
export type ListEnrollableInput = z.input<typeof listEnrollableSchema>;

export const confirmEnrollmentSchema = z.object({
  items: z
    .array(
      z.object({
        studentId: z.string().min(1, "Student is required"),
        applicationId: z.string().min(1, "Application is required"),
      })
    )
    .min(1, "Select at least one student")
    .max(200, "You can confirm up to 200 students at a time")
    .refine(
      (items) => new Set(items.map((i) => i.studentId)).size === items.length,
      "Each student can appear only once"
    ),
  skipInactiveCourses: z.boolean().optional().default(false),
});
export type ConfirmEnrollmentInput = z.input<typeof confirmEnrollmentSchema>;

export const reverseEnrollmentSchema = z.object({
  enrollmentId: z.string().min(1, "Enrollment is required"),
  reason: z.string().trim().min(3, "Give a reason (at least 3 characters)").max(500),
});
export type ReverseEnrollmentInput = z.input<typeof reverseEnrollmentSchema>;
