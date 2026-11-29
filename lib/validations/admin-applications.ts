// ============================================
// T005: Zod Validation Schemas for Admin Application Management
// Filter, approve, reject, bulk operations, merit list
// ============================================

import { z } from "zod";
import { applicationStatuses, applicationSources } from "./application";

// ============================================
// Dashboard Stats Filter
// ============================================

/**
 * Query parameters for dashboard stats
 */
export const dashboardStatsSchema = z.object({
  sessionId: z.number().int().positive().optional(),
});

export type DashboardStatsInput = z.infer<typeof dashboardStatsSchema>;

// ============================================
// Application List Filter
// ============================================

/**
 * Filterable, sortable, paginated application list query
 */
export const listApplicationsSchema = z.object({
  windowId: z.number().int().positive().optional(),
  programId: z.number().int().positive().optional(),
  disciplineId: z.number().int().positive().optional(),
  status: z.enum(applicationStatuses).optional(),
  source: z.enum(applicationSources).optional(),
  search: z.string().max(100, "Search term too long").optional(),
  courseCombinationKey: z.string().optional(),
  dateFrom: z.coerce.date().optional(),
  dateTo: z.coerce.date().optional(),
  sortBy: z
    .enum(["applicationDate", "marksObtained", "fullName"])
    .optional()
    .default("applicationDate"),
  sortOrder: z.enum(["asc", "desc"]).optional().default("desc"),
  page: z.coerce.number().int().positive().optional().default(1),
  pageSize: z.coerce.number().int().positive().max(100).optional().default(25),
});

export type ListApplicationsInput = z.infer<typeof listApplicationsSchema>;

// ============================================
// Individual Processing
// ============================================

/**
 * Approve a single application
 */
export const approveApplicationSchema = z.object({
  applicationId: z.string().min(1, "Application ID is required"),
  remarks: z.string().max(1000, "Remarks must not exceed 1000 characters").optional(),
  // 004-academic-setup (FR-017): omit = approve the requested electives unchanged
  electiveCourseIds: z
    .array(z.number().int().positive())
    .max(20, "Too many electives")
    .refine((ids) => new Set(ids).size === ids.length, "Each elective can be chosen only once")
    .optional(),
});

export type ApproveApplicationInput = z.infer<typeof approveApplicationSchema>;

/**
 * Reject a single application (remarks required)
 */
export const rejectApplicationSchema = z.object({
  applicationId: z.string().min(1, "Application ID is required"),
  remarks: z
    .string()
    .min(1, "Remarks are required for rejection")
    .max(1000, "Remarks must not exceed 1000 characters"),
});

export type RejectApplicationInput = z.infer<typeof rejectApplicationSchema>;

// ============================================
// Bulk Operations
// ============================================

/**
 * Bulk approve applications (atomic transaction)
 */
export const bulkApproveSchema = z.object({
  applicationIds: z
    .array(z.string().min(1))
    .min(1, "At least one application must be selected"),
  remarks: z.string().max(1000, "Remarks must not exceed 1000 characters").optional(),
});

export type BulkApproveInput = z.infer<typeof bulkApproveSchema>;

/**
 * Bulk reject applications (atomic transaction, remarks required)
 */
export const bulkRejectSchema = z.object({
  applicationIds: z
    .array(z.string().min(1))
    .min(1, "At least one application must be selected"),
  remarks: z
    .string()
    .min(1, "Remarks are required for rejection")
    .max(1000, "Remarks must not exceed 1000 characters"),
});

export type BulkRejectInput = z.infer<typeof bulkRejectSchema>;

// ============================================
// Re-process (status change)
// ============================================

/**
 * Re-process an already-processed application
 */
export const reprocessApplicationSchema = z.object({
  applicationId: z.string().min(1, "Application ID is required"),
  newStatus: z.enum(["APPROVED", "REJECTED"], {
    errorMap: () => ({ message: "Please select a valid status" }),
  }),
  remarks: z.string().max(1000, "Remarks must not exceed 1000 characters").optional(),
});

export type ReprocessApplicationInput = z.infer<typeof reprocessApplicationSchema>;

// ============================================
// Merit List
// ============================================

/**
 * Generate merit list for a window
 */
export const generateMeritListSchema = z.object({
  windowId: z.number().int().positive("Window is required"),
});

export type GenerateMeritListInput = z.infer<typeof generateMeritListSchema>;

/**
 * Approve top N from merit list (atomic transaction)
 */
export const approveTopNSchema = z.object({
  windowId: z.number().int().positive("Window is required"),
  count: z.coerce
    .number()
    .int("Count must be a whole number")
    .positive("Count must be at least 1"),
  remarks: z.string().max(1000, "Remarks must not exceed 1000 characters").optional(),
});

export type ApproveTopNInput = z.infer<typeof approveTopNSchema>;

/**
 * Merit override — individual approve/reject from merit context
 */
export const meritOverrideSchema = z.object({
  applicationId: z.string().min(1, "Application ID is required"),
  action: z.enum(["APPROVED", "REJECTED"], {
    errorMap: () => ({ message: "Please select a valid action" }),
  }),
  remarks: z.string().max(1000, "Remarks must not exceed 1000 characters").optional(),
});

export type MeritOverrideInput = z.infer<typeof meritOverrideSchema>;
