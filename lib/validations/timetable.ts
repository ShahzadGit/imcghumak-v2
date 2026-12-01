// ============================================
// T069 (004-academic-setup P3): period set, shift and timetable schemas
// FR-050, FR-051, FR-053, FR-058, FR-062. Shared by server actions and client forms (Art. VI 6.2).
// Contracts: specs/004-academic-setup/contracts/p3-timetable.ts, p3b-period-grid.ts
// ============================================

import { z } from "zod";
import { DAY_NAMES, type DayName } from "@/lib/timetable/clash-engine";
import { toMinutes } from "@/lib/timetable/time";

const id = (label: string) => z.coerce.number().int().positive(`${label} is required`);
const optionalId = z.preprocess(
  (v) => (v === "" || v === undefined || v === "none" ? null : v),
  z.coerce.number().int().positive().nullable()
);

export const daySchema = z.enum(DAY_NAMES as [DayName, ...DayName[]]);

const hhmm = (label: string) =>
  z
    .string()
    .trim()
    .regex(/^([01]?\d|2[0-3]):[0-5]\d$/, `${label} must be a time like 08:00`);

export const periodSchema = z
  .object({
    id: z.coerce.number().int().positive().optional(),
    label: z.string().trim().min(1, "Label is required").max(20, "Label is too long"),
    start: hhmm("Start"),
    end: hhmm("End"),
    isBreak: z.boolean().default(false),
  })
  .refine((p) => toMinutes(p.end) > toMinutes(p.start), { message: "End must be after start", path: ["end"] });

export const periodSetSchema = z
  .object({
    id: z.coerce.number().int().positive().optional(),
    name: z.string().trim().min(1, "Name is required").max(60, "Name is too long"),
    days: z
      .array(daySchema)
      .min(1, "Choose at least one day")
      .refine((d) => new Set(d).size === d.length, "Each day can be chosen only once"),
    periods: z.array(periodSchema).min(1, "Add at least one period").max(20, "At most 20 periods"),
    isActive: z.boolean().default(true),
    confirmAffected: z.boolean().optional(),
  })
  .superRefine((set, ctx) => {
    const sorted = set.periods
      .map((p, index) => ({ index, label: p.label, start: toMinutes(p.start), end: toMinutes(p.end) }))
      .filter((p) => p.end > p.start)
      .sort((a, b) => a.start - b.start);
    for (let i = 1; i < sorted.length; i++) {
      const prev = sorted[i - 1];
      const cur = sorted[i];
      if (cur.start < prev.end) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `${cur.label} overlaps ${prev.label}`,
          path: ["periods", cur.index, "start"],
        });
      }
    }
    const labels = set.periods.map((p) => p.label.toLowerCase());
    const dup = labels.find((l, i) => labels.indexOf(l) !== i);
    if (dup) ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Period labels must be unique", path: ["periods"] });
  });
export type PeriodSetInput = z.input<typeof periodSetSchema>;
export type PeriodSetValues = z.output<typeof periodSetSchema>;

export const deletePeriodSetSchema = z.object({ id: id("Period set") });

export const shiftSchema = z.object({
  id: z.coerce.number().int().positive().optional(),
  name: z.string().trim().min(1, "Name is required").max(40, "Name is too long"),
  isActive: z.boolean().default(true),
});
export type ShiftInput = z.input<typeof shiftSchema>;

/** periodSetId null removes the link for that session. */
export const shiftScheduleSchema = z.object({
  shiftId: id("Shift"),
  sessionId: id("Session"),
  periodSetId: optionalId,
});
export type ShiftScheduleInput = z.input<typeof shiftScheduleSchema>;

export const programDefaultShiftSchema = z.object({ programId: id("Program"), shiftId: optionalId });
export type ProgramDefaultShiftInput = z.input<typeof programDefaultShiftSchema>;

export const sectionShiftSchema = z.object({ sectionId: id("Section"), shiftId: optionalId });
export type SectionShiftInput = z.input<typeof sectionShiftSchema>;

// ---------- Timetable (US7): period-wise master grid (P3b; FR-053, FR-053a, FR-062, research D9) ----------

export const masterGridQuerySchema = z.object({
  sessionId: id("Session"),
  programLevelId: id("Level"),
  shiftId: id("Shift"),
});
export type MasterGridQueryInput = z.input<typeof masterGridQuerySchema>;

/** One class group in one period with one room, on a set of days (every day by default). */
export const gridPlacementSchema = z.object({
  classGroupId: id("Class"),
  periodId: id("Period"),
  // FR-053: every placement needs a room before it can be saved
  roomId: z.preprocess((v) => (v === null || v === "" ? undefined : v), id("Room").optional()).refine(
    (v) => v !== undefined,
    "Every class needs a room before saving"
  ),
  days: z.array(daySchema).min(1, "Choose at least one day").max(6, "Too many days"),
});
export type GridPlacementFormInput = z.input<typeof gridPlacementSchema>;

export const saveMasterGridSchema = masterGridQuerySchema
  .extend({
    version: z.string().max(64),
    placements: z.array(gridPlacementSchema).max(400, "Too many classes in one grid"),
  })
  .superRefine((input, ctx) => {
    const seen = new Set<string>();
    input.placements.forEach((p, i) => {
      for (const d of p.days) {
        const k = `${p.classGroupId}|${p.periodId}|${d}`;
        if (seen.has(k)) {
          ctx.addIssue({ code: z.ZodIssueCode.custom, message: "A class is placed twice in one period on the same day", path: ["placements", i] });
          return;
        }
        seen.add(k);
      }
    });
  });
export type SaveMasterGridInput = z.input<typeof saveMasterGridSchema>;

export const publishSectionsSchema = z.object({
  sessionId: id("Session"),
  sectionIds: z.array(id("Section")).min(1, "Choose at least one section").max(100),
  acknowledgeCombined: z.boolean().optional(),
});
export type PublishSectionsInput = z.input<typeof publishSectionsSchema>;

export const discardSectionSchema = z.object({ sessionId: id("Session"), sectionId: id("Section") });
export type DiscardSectionInput = z.input<typeof discardSectionSchema>;

export const timetableStateSchema = z.enum(["DRAFT", "PUBLISHED"]);

export const timetableViewSchema = z.union([
  z.object({ sessionId: id("Session"), state: timetableStateSchema, sectionId: id("Section") }),
  z.object({ sessionId: id("Session"), state: timetableStateSchema, facultyId: z.string().min(1, "Choose a teacher") }),
  z.object({ sessionId: id("Session"), state: timetableStateSchema, roomId: id("Room") }),
]);
export type TimetableViewInput = z.input<typeof timetableViewSchema>;
