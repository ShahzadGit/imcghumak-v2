// ============================================
// T003: Zod Validation Schemas for Student Profile
// Per-tab validation: Personal, Contact, Guardian, Academic Records
// ============================================

import { z } from "zod";

/**
 * Gender enum matching Prisma
 */
export const genders = ["MALE", "FEMALE", "OTHER"] as const;
export type Gender = (typeof genders)[number];

/**
 * CNIC validation: exactly 13 digits (no dashes)
 */
const cnicSchema = z
  .string()
  .regex(/^\d{13}$/, "CNIC must be exactly 13 digits");

/**
 * Phone number validation: Pakistani format or general
 */
const phoneSchema = z
  .string()
  .min(7, "Phone number must be at least 7 digits")
  .max(20, "Phone number must not exceed 20 characters")
  .regex(/^[\d+\-\s()]+$/, "Please enter a valid phone number");

// ============================================
// Personal Info Tab
// ============================================

/**
 * Save personal information
 * Auth: Current student, status must be APPLICANT
 */
export const savePersonalInfoSchema = z.object({
  fullName: z
    .string()
    .min(2, "Full name must be at least 2 characters")
    .max(200, "Full name must not exceed 200 characters"),
  dob: z.coerce.date({ required_error: "Date of birth is required" }),
  gender: z.enum(genders, {
    errorMap: () => ({ message: "Please select a gender" }),
  }),
  cnic: cnicSchema,
  avatar: z.string().url("Avatar must be a valid URL").optional().or(z.literal("")),
  boardOrUniReg: z
    .string()
    .max(50, "Board/University registration must not exceed 50 characters")
    .optional()
    .or(z.literal("")),
});

export type SavePersonalInfoInput = z.infer<typeof savePersonalInfoSchema>;

// ============================================
// Contact Details Tab
// ============================================

/**
 * Save contact details
 * Auth: Current student, status must be APPLICANT
 */
export const saveContactSchema = z.object({
  contact: phoneSchema,
  contactWtp: z
    .string()
    .max(20, "WhatsApp number must not exceed 20 characters")
    .regex(/^[\d+\-\s()]*$/, "Please enter a valid phone number")
    .optional()
    .or(z.literal("")),
  presentAddress: z
    .string()
    .max(500, "Address must not exceed 500 characters")
    .optional()
    .or(z.literal("")),
});

export type SaveContactInput = z.infer<typeof saveContactSchema>;

// ============================================
// Guardian Info Tab
// ============================================

/**
 * Save guardian information
 * Auth: Current student, status must be APPLICANT
 */
export const saveGuardianSchema = z.object({
  guardianName: z
    .string()
    .min(2, "Guardian name must be at least 2 characters")
    .max(200, "Guardian name must not exceed 200 characters"),
  guardianContact: phoneSchema,
  guardianCNIC: cnicSchema.optional().or(z.literal("")),
  guardianOccupation: z
    .string()
    .max(100, "Occupation must not exceed 100 characters")
    .optional()
    .or(z.literal("")),
  guardianAddress: z
    .string()
    .max(500, "Address must not exceed 500 characters")
    .optional()
    .or(z.literal("")),
});

export type SaveGuardianInput = z.infer<typeof saveGuardianSchema>;

// ============================================
// Academic Records Tab
// ============================================

/**
 * Add a new academic record
 * Auth: Current student, status must be APPLICANT
 */
export const addAcademicRecordSchema = z
  .object({
    degreeName: z
      .string()
      .min(1, "Degree name is required")
      .max(200, "Degree name must not exceed 200 characters"),
    boardName: z
      .string()
      .min(1, "Board/University name is required")
      .max(200, "Board name must not exceed 200 characters"),
    passingYear: z.coerce
      .number()
      .int("Year must be a whole number")
      .min(1950, "Year must be 1950 or later")
      .max(new Date().getFullYear() + 1, "Year cannot be in the future"),
    boardRollNo: z
      .string()
      .max(50, "Roll number must not exceed 50 characters")
      .optional()
      .or(z.literal("")),
    totalMarks: z.coerce
      .number()
      .positive("Total marks must be positive")
      .max(10000, "Total marks must not exceed 10000"),
    marksObtained: z.coerce
      .number()
      .min(0, "Marks obtained cannot be negative")
      .max(10000, "Marks obtained must not exceed 10000"),
    grade: z
      .string()
      .max(10, "Grade must not exceed 10 characters")
      .optional()
      .or(z.literal("")),
  })
  .refine((data) => data.marksObtained <= data.totalMarks, {
    message: "Marks obtained cannot exceed total marks",
    path: ["marksObtained"],
  });

export type AddAcademicRecordInput = z.infer<typeof addAcademicRecordSchema>;

/**
 * Update an existing academic record
 */
export const updateAcademicRecordSchema = addAcademicRecordSchema.and(
  z.object({
    id: z.number().int().positive("Record ID is required"),
  })
);

export type UpdateAcademicRecordInput = z.infer<typeof updateAcademicRecordSchema>;

/**
 * Delete an academic record
 */
export const deleteAcademicRecordSchema = z.object({
  id: z.number().int().positive("Record ID is required"),
});

export type DeleteAcademicRecordInput = z.infer<typeof deleteAcademicRecordSchema>;

// ============================================
// Admin Edit Profile (FR-010H)
// ============================================

/**
 * Admin edits any student's profile — no status restriction
 * Auth: Admin/Staff only
 */
export const adminEditProfileSchema = z.object({
  studentId: z.string().min(1, "Student ID is required"),
  fullName: z
    .string()
    .min(2, "Full name must be at least 2 characters")
    .max(200, "Full name must not exceed 200 characters")
    .optional(),
  dob: z.coerce.date().optional(),
  gender: z.enum(genders).optional(),
  cnic: cnicSchema.optional(),
  contact: phoneSchema.optional(),
  contactWtp: z
    .string()
    .max(20, "WhatsApp number must not exceed 20 characters")
    .optional()
    .or(z.literal("")),
  presentAddress: z
    .string()
    .max(500, "Address must not exceed 500 characters")
    .optional()
    .or(z.literal("")),
  guardianName: z
    .string()
    .min(2, "Guardian name must be at least 2 characters")
    .max(200, "Guardian name must not exceed 200 characters")
    .optional(),
  guardianContact: phoneSchema.optional(),
  guardianCNIC: cnicSchema.optional().or(z.literal("")),
  guardianOccupation: z
    .string()
    .max(100, "Occupation must not exceed 100 characters")
    .optional()
    .or(z.literal("")),
  guardianAddress: z
    .string()
    .max(500, "Address must not exceed 500 characters")
    .optional()
    .or(z.literal("")),
});

export type AdminEditProfileInput = z.infer<typeof adminEditProfileSchema>;
