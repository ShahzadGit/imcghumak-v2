// ============================================
// T002: Zod Validation Schemas for Admission Windows
// Create, update, status transitions
// ============================================

import { z } from "zod";

/**
 * Window status enum matching Prisma AdmissionWindowStatus
 */
export const windowStatuses = ["DRAFT", "OPEN", "CLOSED", "CANCELLED"] as const;
export type WindowStatus = (typeof windowStatuses)[number];

/**
 * Valid window status transitions
 */
export const validWindowTransitions: Record<string, string[]> = {
  DRAFT: ["OPEN", "CANCELLED"],
  OPEN: ["CLOSED", "CANCELLED"],
  CLOSED: [],
  CANCELLED: [],
};

// ============================================
// Create Window
// ============================================

/**
 * Create a new admission window
 * Status defaults to DRAFT
 */
export const createWindowSchema = z
  .object({
    programId: z.number().int().positive("Program is required"),
    disciplineId: z.number().int().positive("Discipline is required"),
    sessionId: z.number().int().positive("Academic session is required"),
    maxSeats: z
      .number()
      .int("Seats must be a whole number")
      .positive("Seats must be at least 1")
      .optional()
      .nullable(),
    startDate: z.coerce.date({ required_error: "Start date is required" }),
    endDate: z.coerce.date({ required_error: "End date is required" }),
  })
  .refine((data) => data.endDate > data.startDate, {
    message: "End date must be after start date",
    path: ["endDate"],
  });

export type CreateWindowInput = z.infer<typeof createWindowSchema>;

// ============================================
// Update Window Status (Lifecycle)
// ============================================

/**
 * Transition window status
 * Valid: DRAFT→OPEN, DRAFT→CANCELLED, OPEN→CLOSED, OPEN→CANCELLED
 */
export const updateWindowStatusSchema = z.object({
  id: z.number().int().positive("Window ID is required"),
  status: z.enum(["OPEN", "CLOSED", "CANCELLED"], {
    errorMap: () => ({ message: "Please select a valid status" }),
  }),
});

export type UpdateWindowStatusInput = z.infer<typeof updateWindowStatusSchema>;

// ============================================
// Update Window Details
// ============================================

/**
 * Update window dates/seats (only when DRAFT)
 */
export const updateWindowSchema = z
  .object({
    id: z.number().int().positive("Window ID is required"),
    maxSeats: z
      .number()
      .int("Seats must be a whole number")
      .positive("Seats must be at least 1")
      .optional()
      .nullable(),
    startDate: z.coerce.date().optional(),
    endDate: z.coerce.date().optional(),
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

export type UpdateWindowInput = z.infer<typeof updateWindowSchema>;

// ============================================
// List / Filter Windows
// ============================================

/**
 * Query parameters for listing windows (Admin view)
 */
export const listWindowsSchema = z.object({
  programId: z.number().int().positive().optional(),
  disciplineId: z.number().int().positive().optional(),
  sessionId: z.number().int().positive().optional(),
  status: z.enum(windowStatuses).optional(),
});

export type ListWindowsInput = z.infer<typeof listWindowsSchema>;

// ============================================
// Form Schemas
// ============================================

/**
 * Window form schema (used by WindowForm component)
 */
export const windowFormSchema = z
  .object({
    programId: z.coerce.number().int().positive("Program is required"),
    disciplineId: z.coerce.number().int().positive("Discipline is required"),
    sessionId: z.coerce.number().int().positive("Academic session is required"),
    maxSeats: z.coerce
      .number()
      .int("Seats must be a whole number")
      .positive("Seats must be at least 1")
      .optional()
      .nullable(),
    startDate: z.coerce.date({ required_error: "Start date is required" }),
    endDate: z.coerce.date({ required_error: "End date is required" }),
  })
  .refine((data) => data.endDate > data.startDate, {
    message: "End date must be after start date",
    path: ["endDate"],
  });

export type WindowFormInput = z.infer<typeof windowFormSchema>;
