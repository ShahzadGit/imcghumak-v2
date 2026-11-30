// ============================================
// T038 (004-academic-setup P1): roll-number generation, format and discipline-change schemas
// FR-025–FR-032. Shared by server actions and client forms (Art. VI 6.2).
// The duplicate-proof format rules live in lib/academic-setup/roll-number.ts (validateFormat).
// ============================================

import { z } from "zod";
import {
  ROLL_NUMBER_SEPARATORS,
  ROLL_NUMBER_TOKENS,
  SERIAL_WIDTH_MAX,
  SERIAL_WIDTH_MIN,
} from "@/lib/academic-setup/roll-number";
import { intakeKeySchema, orderRuleSchema } from "./sectioning";

export const generateRollNumbersSchema = z.object({
  intake: intakeKeySchema,
  order: orderRuleSchema,
  enrollmentIds: z
    .array(z.string().min(1))
    .max(500)
    .refine((ids) => new Set(ids).size === ids.length, "Each student can appear only once")
    .optional(),
});
export type GenerateRollNumbersInput = z.input<typeof generateRollNumbersSchema>;

export const rollNumberFormatSchema = z.object({
  programId: z.coerce.number().int().positive("Program is required"),
  tokens: z.array(z.enum(ROLL_NUMBER_TOKENS)).min(1, "Add at least one part").max(4),
  separator: z.enum(ROLL_NUMBER_SEPARATORS),
  serialWidth: z.coerce
    .number()
    .int()
    .min(SERIAL_WIDTH_MIN, `Serial width must be between ${SERIAL_WIDTH_MIN} and ${SERIAL_WIDTH_MAX}`)
    .max(SERIAL_WIDTH_MAX, `Serial width must be between ${SERIAL_WIDTH_MIN} and ${SERIAL_WIDTH_MAX}`),
  startSerial: z.coerce.number().int().min(1, "Starting serial must be 1 or more").max(99999),
  acknowledgeIssued: z.boolean().optional(),
});
export type RollNumberFormatInput = z.input<typeof rollNumberFormatSchema>;

/** FR-031: discipline change with KEEP or REISSUE */
export const changeDisciplineSchema = z.object({
  enrollmentId: z.string().min(1, "Enrollment is required"),
  newDisciplineId: z.coerce.number().int().positive("Choose the new discipline"),
  electiveCourseIds: z.array(z.coerce.number().int().positive()).max(20),
  rollNumberAction: z.enum(["KEEP", "REISSUE"]),
  reason: z.string().trim().min(3, "Give a reason (at least 3 characters)").max(500),
});
export type ChangeDisciplineInput = z.input<typeof changeDisciplineSchema>;
