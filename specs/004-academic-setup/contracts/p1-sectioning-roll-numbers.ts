/**
 * Contract P1: sectioning, pending list, roll numbers, formats, discipline/elective change
 * (US2, US3, US4; FR-020–FR-033)
 * Locations:
 *   app/(dashboard)/dashboard/admin/academic-setup/sectioning/actions.ts
 *   app/(dashboard)/dashboard/admin/academic-setup/roll-numbers/actions.ts
 *   app/(dashboard)/dashboard/admin/academic-setup/roll-number-formats/actions.ts  (edit = ADMIN only)
 *   app/(dashboard)/dashboard/admin/academic-setup/students/actions.ts             (discipline/elective change)
 * Pure logic: lib/academic-setup/roll-number.ts (render, validateFormat, allocate), lib/merit.ts
 */
import type { ActionResult, BulkResult } from "./common";

export type IntakeKey = { sessionId: number; programLevelId: number; disciplineId: number };
export type OrderRule = "MERIT" | "ALPHABETICAL";

// ---------- Sectioning (US2) ----------

/** getSectioningBoard(intake) — permission: sectioning.manage */
export type SectioningBoard = {
  intake: IntakeKey;
  lock: { lockedAt: Date; lockedBy: string | null; firstRunAt: Date | null } | null;
  unsectioned: CombinationGroup[];
  sections: {
    id: number; name: string;
    count: number;
    combinations: { key: string; count: number }[]; // mix breakdown (US2-AS5)
  }[];
  pending: PendingItem[];
};
export type CombinationGroup = {
  key: string;                // e.g. "CS+PHY"
  electives: string[];
  students: { enrollmentId: string; fullName: string; meritPercentage: number | null; rollNumber: string | null }[];
};
export type PendingItem = {
  id: number; enrollmentId: string; fullName: string;
  kind: "SECTION" | "ROLL_NUMBER"; reason: string; createdAt: Date; createdBy: string | null;
};
export type GetSectioningBoardOutput = ActionResult<SectioningBoard>;

/** Selection modes (FR-022) */
export type StudentSelection =
  | { mode: "COMBINATION"; combinationKey: string }
  | { mode: "FIRST_N"; combinationKey: string; n: number; order: OrderRule }
  | { mode: "PICK"; enrollmentIds: string[] };

/** previewSectionAssignment / applySectionAssignment — permission: sectioning.manage */
export type SectionAssignmentInput = {
  intake: IntakeKey;
  selection: StudentSelection;
  target: { sectionId: number } | { newSectionName: string }; // new section: Section.name globally unique
};
/** Preview: no writes. Apply: one transaction; AuditLog SECTION_ASSIGNED. Errors: CONFLICT (name taken), VALIDATION (student not in intake/unsectioned, n > available). */
export type SectionAssignmentPreview = ActionResult<{ sectionName: string; enrollmentIds: string[]; resultingCount: number }>;
export type SectionAssignmentOutput = ActionResult<{ sectionId: number; assigned: number }>;

/** moveStudents — permission: sectioning.manage. Same level + discipline only; roll numbers unchanged (US2-AS4). */
export type MoveStudentsInput = { enrollmentIds: string[]; toSectionId: number };
export type MoveStudentsOutput = ActionResult<{ moved: number }>;

/** lockIntake / unlockIntake — permission: sectioning.lock. Unlock refused once firstRunAt is set (PRECONDITION). */
export type LockIntakeInput = IntakeKey;
export type LockIntakeOutput = ActionResult<{ lockedAt: Date }>;

/** markPending / resolvePending — permission: pending.manage (FR-023a). Reason is required (min 3 chars). */
export type MarkPendingInput = { enrollmentIds: string[]; kind: "SECTION" | "ROLL_NUMBER"; reason: string };
/** Item errors: CONFLICT (already pending for that kind). */
export type MarkPendingOutput = ActionResult<BulkResult<string>>;
/** Resolving happens automatically when the student is sectioned or numbered; manual resolve takes a reason. */
export type ResolvePendingInput = { pendingIds: number[]; reason?: string };

// ---------- Roll numbers (US3) ----------

/** previewRollNumbers / generateRollNumbers — permission: rollNumber.generate */
export type GenerateRollNumbersInput = {
  intake: IntakeKey;
  order: OrderRule;                  // used for the first run; later runs append in this order
  enrollmentIds?: string[];          // omit = every sectioned, unnumbered, non-pending student in the intake
};
/**
 * Preconditions: intake locked (PRECONDITION otherwise, US3-AS4).
 * Transaction: counter upsert/increment per (admissionYear, programId, disciplineId) → RollNumberRecord rows →
 * Student.rollNumber → StudentEnrollment.rollNumber copy → resolve ROLL_NUMBER pending → set lock.firstRunAt →
 * AuditLog ROLL_NUMBER_ISSUED.
 * Skipped students (unsectioned or pending) are returned in `failed` with a reason (US3-AS8).
 * Errors: CONFLICT ("Roll number collision, retry") if the unique backstop fires.
 */
export type GenerateRollNumbersPreview = ActionResult<{ rows: { enrollmentId: string; fullName: string; rollNumber: string }[]; skipped: { enrollmentId: string; reason: string }[] }>;
export type GenerateRollNumbersOutput = ActionResult<BulkResult<string> & { issued: { enrollmentId: string; rollNumber: string }[] }>;

// ---------- Formats (US4) ----------

export type RollNumberToken = "YY" | "PROGRAM" | "DISCIPLINE" | "SERIAL";
export type RollNumberFormatDto = {
  programId: number;
  tokens: RollNumberToken[];
  separator: string;      // "" | "-" | "/"
  serialWidth: number;    // 2..6
  startSerial: number;    // >= 1
  isDefault: boolean;     // true when no row exists
};

/** listRollNumberFormats — permission: rollNumberFormat.view (ADMIN, STAFF) */
export type ListRollNumberFormatsOutput = ActionResult<(RollNumberFormatDto & { programCode: string; sample: string; issuedCount: number })[]>;

/** previewRollNumberFormat — pure, also runs client-side for the live preview (US4-AS2). */
export type PreviewRollNumberFormatInput = Omit<RollNumberFormatDto, "isDefault">;
export type PreviewRollNumberFormatOutput = ActionResult<{ sample: string; problems: string[] }>;

/** saveRollNumberFormat — permission: rollNumberFormat.edit (ADMIN only). */
export type SaveRollNumberFormatInput = Omit<RollNumberFormatDto, "isDefault"> & { acknowledgeIssued?: boolean };
/**
 * Errors: VALIDATION (missing SERIAL/YY/DISCIPLINE, duplicate token, width out of range),
 * CONFLICT ("Could duplicate ADP roll numbers: discipline code CS used without PROGRAM token", US4-AS4),
 * PRECONDITION (numbers already issued and acknowledgeIssued not true, US4-AS5).
 */
export type SaveRollNumberFormatOutput = ActionResult<RollNumberFormatDto>;

// ---------- Discipline / elective change (FR-031, FR-033) ----------

/** changeDiscipline — permission: student.changeDiscipline */
export type ChangeDisciplineInput = {
  enrollmentId: string;
  newDisciplineId: number;
  electiveCourseIds: number[];          // validated against min/max electives
  rollNumberAction: "KEEP" | "REISSUE"; // REISSUE: original admission year, next serial (Q3)
  reason: string;
};
/**
 * Transaction: old RegisteredCourses → DROPPED (droppedAt), new compulsory + electives → ACTIVE (reactivates
 * existing rows because of @@unique([enrollmentId, courseId])), enrollment.disciplineId updated, sectionId = null,
 * class-group memberships update automatically, if REISSUE the old RollNumberRecord is retired
 * (retireReason DISCIPLINE_CHANGE) and a new one allocated, AuditLog DISCIPLINE_CHANGED (+ ROLL_NUMBER_REISSUED).
 * Response includes the clash re-check summary for the session (FR-059).
 */
export type ChangeDisciplineOutput = ActionResult<{ rollNumber: string | null; newClashCount: number }>;

/** changeElectives — permission: student.changeElectives. Roll number and section unchanged. */
export type ChangeElectivesInput = { enrollmentId: string; electiveCourseIds: number[]; reason: string };
export type ChangeElectivesOutput = ActionResult<{ newClashCount: number }>;
