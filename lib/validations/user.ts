// ============================================
// T055: Zod Validation Schemas for User CRUD Operations
// Following /nextjs-form-builder patterns
// Admin User Management Feature (US6)
// ============================================

import { z } from "zod";

/**
 * Valid user roles matching Prisma enum
 */
export const userRoles = ["ADMIN", "FACULTY", "STUDENT", "STAFF", "PARENT"] as const;
export type UserRole = (typeof userRoles)[number];

/**
 * T131: StudentStatus enum values matching Prisma enum
 */
export const studentStatuses = [
  "APPLICANT",
  "ADMITTED",
  "ENROLLED",
  "SUSPENDED",
  "WITHDRAWN",
  "EXPELLED",
  "REJECTED",
  "GRADUATED",
] as const;
export type StudentStatusType = (typeof studentStatuses)[number];

export const studentStatusSchema = z.enum(studentStatuses, {
  errorMap: () => ({ message: "Please select a valid student status" }),
});

/**
 * T131: Valid status transitions
 * Maps current status to allowed next statuses
 */
export const validStatusTransitions: Record<StudentStatusType, StudentStatusType[]> = {
  APPLICANT: ["ADMITTED", "REJECTED"],
  ADMITTED: ["ENROLLED", "WITHDRAWN"],
  ENROLLED: ["SUSPENDED", "WITHDRAWN", "EXPELLED", "GRADUATED"],
  SUSPENDED: ["ENROLLED", "EXPELLED", "WITHDRAWN"],
  WITHDRAWN: [],
  EXPELLED: [],
  REJECTED: ["APPLICANT"],  // Allow re-application
  GRADUATED: [],
};

/**
 * T131: Schema for validating status transitions
 */
export const statusTransitionSchema = z.object({
  studentId: z.string().min(1, "Student ID is required"),
  newStatus: studentStatusSchema,
  forceOverride: z.boolean().optional().default(false),
});

/**
 * Password validation rules (per FR-008)
 * - Minimum 8 characters
 * - At least one uppercase letter
 * - At least one lowercase letter
 * - At least one number
 */
const passwordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters")
  .regex(/[A-Z]/, "Password must contain at least one uppercase letter")
  .regex(/[a-z]/, "Password must contain at least one lowercase letter")
  .regex(/[0-9]/, "Password must contain at least one number");

/**
 * Schema for creating a new user (Admin)
 * T059: Used by createUser server action
 */
export const createUserSchema = z.object({
  name: z
    .string()
    .min(2, "Name must be at least 2 characters")
    .max(100, "Name must not exceed 100 characters"),
  email: z
    .string()
    .min(1, "Email is required")
    .email("Please enter a valid email address")
    .transform((val) => val.toLowerCase()),
  password: passwordSchema,
  role: z.enum(userRoles, {
    errorMap: () => ({ message: "Please select a valid role" }),
  }),
});

export type CreateUserInput = z.infer<typeof createUserSchema>;

/**
 * Schema for updating user details (Admin)
 * T060: Used by updateUser server action
 */
export const updateUserSchema = z.object({
  id: z.string().min(1, "User ID is required"),
  name: z
    .string()
    .min(2, "Name must be at least 2 characters")
    .max(100, "Name must not exceed 100 characters")
    .optional(),
  email: z
    .string()
    .email("Please enter a valid email address")
    .transform((val) => val.toLowerCase())
    .optional(),
});

export type UpdateUserInput = z.infer<typeof updateUserSchema>;

/**
 * Schema for changing user role (Admin)
 * T062: Used by changeUserRole server action
 */
export const changeRoleSchema = z.object({
  userId: z.string().min(1, "User ID is required"),
  newRole: z.enum(userRoles, {
    errorMap: () => ({ message: "Please select a valid role" }),
  }),
});

export type ChangeRoleInput = z.infer<typeof changeRoleSchema>;

/**
 * Schema for toggling user status (activate/deactivate)
 * T061: Used by toggleUserStatus server action
 */
export const toggleStatusSchema = z.object({
  userId: z.string().min(1, "User ID is required"),
  isActive: z.boolean(),
});

export type ToggleStatusInput = z.infer<typeof toggleStatusSchema>;

/**
 * Schema for admin password reset
 * T063: Used by resetUserPassword server action
 */
export const resetPasswordSchema = z.object({
  userId: z.string().min(1, "User ID is required"),
  newPassword: passwordSchema,
});

export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;

/**
 * Schema for searching/filtering users
 * T058: Used by getUsers server action
 */
export const searchUsersSchema = z.object({
  search: z.string().max(100, "Search term too long").optional(),
  role: z.enum([...userRoles, "ALL"]).optional().default("ALL"),
  status: z.enum(["ALL", "ACTIVE", "INACTIVE"]).optional().default("ALL"),
  page: z.number().int().positive().optional().default(1),
  limit: z.number().int().positive().max(100).optional().default(10),
});

export type SearchUsersInput = z.infer<typeof searchUsersSchema>;

/**
 * User form schema for create/edit modal
 * T057: Used by UserForm component
 */
export const userFormSchema = z.object({
  name: z
    .string()
    .min(2, "Name must be at least 2 characters")
    .max(100, "Name must not exceed 100 characters"),
  email: z
    .string()
    .min(1, "Email is required")
    .email("Please enter a valid email address"),
  password: z
    .string()
    .optional()
    .refine(
      (val) => {
        if (!val || val.length === 0) return true; // Optional when editing
        return val.length >= 8;
      },
      { message: "Password must be at least 8 characters" }
    )
    .refine(
      (val) => {
        if (!val || val.length === 0) return true;
        return /[A-Z]/.test(val);
      },
      { message: "Password must contain at least one uppercase letter" }
    )
    .refine(
      (val) => {
        if (!val || val.length === 0) return true;
        return /[a-z]/.test(val);
      },
      { message: "Password must contain at least one lowercase letter" }
    )
    .refine(
      (val) => {
        if (!val || val.length === 0) return true;
        return /[0-9]/.test(val);
      },
      { message: "Password must contain at least one number" }
    ),
  role: z.enum(userRoles, {
    errorMap: () => ({ message: "Please select a valid role" }),
  }),
});

export type UserFormInput = z.infer<typeof userFormSchema>;

/**
 * Schema for password reset form in modal
 */
export const passwordResetFormSchema = z.object({
  newPassword: passwordSchema,
  confirmPassword: z.string().min(1, "Please confirm the new password"),
}).refine((data) => data.newPassword === data.confirmPassword, {
  message: "Passwords don't match",
  path: ["confirmPassword"],
});

export type PasswordResetFormInput = z.infer<typeof passwordResetFormSchema>;
