// ============================================
// T004: Zod Validation Schemas for Application Submission
// Submit application, preference order, elective selection
// ============================================

import { z } from "zod";

/**
 * Application status enum matching Prisma
 */
export const applicationStatuses = ["PENDING", "APPROVED", "REJECTED"] as const;
export type ApplicationStatus = (typeof applicationStatuses)[number];

/**
 * Application source enum matching Prisma
 */
export const applicationSources = ["ONLINE", "MANUAL"] as const;
export type ApplicationSource = (typeof applicationSources)[number];

// ============================================
// Submit Application (US4)
// ============================================

/**
 * Submit an application to an admission window
 * Server-side validates: profile complete, window open, no duplicate,
 * max apps not exceeded, preference unique, elective count within limits
 */
export const submitApplicationSchema = z.object({
  admissionWindowId: z.number().int().positive("Admission window is required"),
  preferenceOrder: z.coerce
    .number()
    .int("Preference must be a whole number")
    .positive("Preference order must be at least 1")
    .max(10, "Preference order must not exceed 10"),
  selectedElectiveCourseIds: z
    .array(z.number().int().positive())
    .default([]),
});

export type SubmitApplicationInput = z.infer<typeof submitApplicationSchema>;

/**
 * Application form schema (used by ApplicationForm component)
 * Includes client-side validation for the form UI
 */
export const applicationFormSchema = z.object({
  admissionWindowId: z.coerce.number().int().positive("Admission window is required"),
  preferenceOrder: z.coerce
    .number()
    .int("Preference must be a whole number")
    .positive("Preference order must be at least 1")
    .max(10, "Preference order must not exceed 10"),
  selectedElectiveCourseIds: z
    .array(z.coerce.number().int().positive())
    .default([]),
});

export type ApplicationFormInput = z.infer<typeof applicationFormSchema>;
