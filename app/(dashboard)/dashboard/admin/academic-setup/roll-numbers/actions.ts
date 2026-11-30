// ============================================
// T042 (004-academic-setup P1): roll-number generation server actions (US3)
// FR-025–FR-027, FR-032, FR-070, research D1. Contract: contracts/p1-sectioning-roll-numbers.ts
// Concurrency: the intake's sectioning-lock row is locked FOR UPDATE before candidates are read,
// and serials come from a row-locked counter, so parallel runs never issue the same number.
// ============================================

"use server";

import { Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { AUDIT_ACTIONS, writeAudits } from "@/lib/audit";
import { requirePermission } from "@/lib/academic-setup/require-permission";
import { compareByMerit, compareByName } from "@/lib/academic-setup/combinations";
import {
  isPending,
  loadIntakeMembers,
  lockIntakeRow,
  resolveOpenPending,
  type IntakeKey,
  type IntakeMember,
} from "@/lib/academic-setup/intake";
import {
  issueRollNumbers,
  loadFormat,
  peekNextSerial,
  renderRollNumber,
  RollNumberConflict,
  type IssueTarget,
} from "@/lib/academic-setup/roll-number";
import { SetupError, type ActionResult, type BulkResult } from "@/lib/academic-setup/types";
import { intakeKeySchema } from "@/lib/validations/sectioning";
import { generateRollNumbersSchema, type GenerateRollNumbersInput } from "@/lib/validations/roll-number";
import type { IntakeKeyInput } from "@/lib/validations/sectioning";
import type { z } from "zod";

const ROLL_NUMBERS_PATH = "/dashboard/admin/academic-setup/roll-numbers";
const SECTIONING_PATH = "/dashboard/admin/academic-setup/sectioning";
const TX_OPTIONS = { maxWait: 10_000, timeout: 60_000 };

type Tx = Prisma.TransactionClient;
type ParsedGenerate = z.output<typeof generateRollNumbersSchema>;

export type RollNumberPreviewRow = { enrollmentId: string; fullName: string; sectionName: string | null; rollNumber: string };
export type SkippedStudent = { enrollmentId: string; fullName: string; reason: string };

export type RollNumberOverview = {
  programCode: string;
  disciplineCode: string;
  lock: { lockedAt: Date; firstRunAt: Date | null } | null;
  issued: { enrollmentId: string; fullName: string; sectionName: string | null; rollNumber: string }[];
  waiting: number;
};

function failFrom(error: unknown, fallback: string): { success: false; error: string; code: SetupError["code"] } {
  if (error instanceof SetupError) return { success: false, error: error.message, code: error.code };
  if (
    error instanceof RollNumberConflict ||
    (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002")
  ) {
    return { success: false, error: "Roll number collision, retry", code: "CONFLICT" };
  }
  console.error(fallback, error);
  return { success: false, error: fallback, code: "INTERNAL" };
}

type Candidates = {
  eligible: (IntakeMember & { admissionYear: number })[];
  /** Pending (ROLL_NUMBER) students picked explicitly: numbering releases them */
  released: string[];
  /** Already numbered, but this session's enrollment lacks the copy */
  copyOnly: IntakeMember[];
  skipped: SkippedStudent[];
};

/** Who gets a number in this run, in issue order (FR-025, US3-AS8). */
async function selectCandidates(tx: Tx, input: ParsedGenerate): Promise<Candidates> {
  const { intake, order, enrollmentIds } = input;
  const explicit = enrollmentIds !== undefined;
  const members = await loadIntakeMembers(tx, intake, enrollmentIds);
  const result: Candidates = { eligible: [], released: [], copyOnly: [], skipped: [] };

  if (explicit) {
    const found = new Set(members.map((m) => m.id));
    for (const id of enrollmentIds) {
      if (!found.has(id)) result.skipped.push({ enrollmentId: id, fullName: "", reason: "Not in this intake" });
    }
  }

  const ready: IntakeMember[] = [];
  for (const m of members) {
    if (m.rollNumber) {
      if (!m.enrollmentRollNumber) result.copyOnly.push(m);
      if (explicit) result.skipped.push({ enrollmentId: m.id, fullName: m.fullName, reason: "Already has a roll number" });
    } else if (m.sectionId === null) {
      result.skipped.push({ enrollmentId: m.id, fullName: m.fullName, reason: "Not in a section" });
    } else if (isPending(m, "ROLL_NUMBER") && !explicit) {
      const remark = m.pending.find((p) => p.kind === "ROLL_NUMBER")?.reason ?? "";
      result.skipped.push({ enrollmentId: m.id, fullName: m.fullName, reason: `Pending: ${remark}` });
    } else {
      if (isPending(m, "ROLL_NUMBER")) result.released.push(m.id);
      ready.push(m);
    }
  }
  ready.sort(order === "MERIT" ? compareByMerit : compareByName);

  // Admission year = start year of each student's first enrollment session (D1)
  const firstSessions = await tx.studentEnrollment.findMany({
    where: { studentId: { in: ready.map((m) => m.studentId) } },
    select: { studentId: true, session: { select: { startDate: true } } },
  });
  const yearOf = new Map<string, number>();
  for (const e of firstSessions) {
    const year = e.session.startDate.getFullYear();
    yearOf.set(e.studentId, Math.min(yearOf.get(e.studentId) ?? year, year));
  }
  result.eligible = ready.map((m) => ({ ...m, admissionYear: yearOf.get(m.studentId)! }));
  return result;
}

async function intakeCodes(tx: Tx, intake: IntakeKey) {
  const [level, discipline] = await Promise.all([
    tx.programLevel.findUnique({
      where: { id: intake.programLevelId },
      select: { programId: true, program: { select: { code: true } } },
    }),
    tx.discipline.findUnique({ where: { id: intake.disciplineId }, select: { code: true } }),
  ]);
  if (!level || !discipline) throw new SetupError("NOT_FOUND", "Program level or discipline not found");
  return { programId: level.programId, programCode: level.program.code, disciplineCode: discipline.code };
}

const LOCK_FIRST = "Lock sectioning for this intake before generating roll numbers";

// ============================================
// getRollNumberOverview — permission: rollNumber.generate (lock status + issued list, US3-AS8)
// ============================================

export async function getRollNumberOverview(input: IntakeKeyInput): Promise<ActionResult<RollNumberOverview>> {
  const grant = await requirePermission("rollNumber.generate");
  if (!grant.ok) return { success: false, error: grant.error, code: grant.code };

  const parsed = intakeKeySchema.safeParse(input);
  if (!parsed.success) return { success: false, error: parsed.error.errors[0].message, code: "VALIDATION" };
  const intake = parsed.data;

  try {
    const [codes, lock, members] = await Promise.all([
      intakeCodes(prisma, intake),
      prisma.sectioningLock.findUnique({
        where: { sessionId_programLevelId_disciplineId: intake },
        select: { lockedAt: true, firstRunAt: true },
      }),
      loadIntakeMembers(prisma, intake),
    ]);
    const issued = members
      .filter((m) => m.rollNumber)
      .map((m) => ({ enrollmentId: m.id, fullName: m.fullName, sectionName: m.sectionName, rollNumber: m.rollNumber! }))
      .sort((a, b) => a.rollNumber.localeCompare(b.rollNumber));
    return {
      success: true,
      data: {
        programCode: codes.programCode,
        disciplineCode: codes.disciplineCode,
        lock,
        issued,
        waiting: members.length - issued.length,
      },
    };
  } catch (error) {
    return failFrom(error, "Failed to load roll numbers");
  }
}

// ============================================
// previewRollNumbers — permission: rollNumber.generate (no writes)
// ============================================

export async function previewRollNumbers(
  input: GenerateRollNumbersInput
): Promise<ActionResult<{ rows: RollNumberPreviewRow[]; skipped: SkippedStudent[] }>> {
  const grant = await requirePermission("rollNumber.generate");
  if (!grant.ok) return { success: false, error: grant.error, code: grant.code };

  const parsed = generateRollNumbersSchema.safeParse(input);
  if (!parsed.success) return { success: false, error: parsed.error.errors[0].message, code: "VALIDATION" };
  const { intake } = parsed.data;

  try {
    const data = await prisma.$transaction(async (tx) => {
      const lock = await tx.sectioningLock.findUnique({
        where: { sessionId_programLevelId_disciplineId: intake },
        select: { id: true },
      });
      if (!lock) throw new SetupError("PRECONDITION", LOCK_FIRST);
      const codes = await intakeCodes(tx, intake);
      const format = await loadFormat(tx, codes.programId);
      const { eligible, skipped } = await selectCandidates(tx, parsed.data);

      const next = new Map<number, number>();
      const rows: RollNumberPreviewRow[] = [];
      for (const m of eligible) {
        const serial =
          next.get(m.admissionYear) ??
          (await peekNextSerial(
            tx,
            { admissionYear: m.admissionYear, programId: codes.programId, disciplineId: intake.disciplineId },
            format.startSerial
          ));
        next.set(m.admissionYear, serial + 1);
        rows.push({
          enrollmentId: m.id,
          fullName: m.fullName,
          sectionName: m.sectionName,
          rollNumber: renderRollNumber(format, { ...codes, admissionYear: m.admissionYear, serial }),
        });
      }
      return { rows, skipped };
    }, TX_OPTIONS);
    return { success: true, data };
  } catch (error) {
    return failFrom(error, "Failed to preview roll numbers");
  }
}

// ============================================
// generateRollNumbers — permission: rollNumber.generate (FR-025–FR-027, FR-032)
// ============================================

export async function generateRollNumbers(
  input: GenerateRollNumbersInput
): Promise<ActionResult<BulkResult<string> & { issued: { enrollmentId: string; rollNumber: string }[] }>> {
  const grant = await requirePermission("rollNumber.generate");
  if (!grant.ok) return { success: false, error: grant.error, code: grant.code };

  const parsed = generateRollNumbersSchema.safeParse(input);
  if (!parsed.success) return { success: false, error: parsed.error.errors[0].message, code: "VALIDATION" };
  const { intake, order } = parsed.data;

  try {
    const outcome = await prisma.$transaction(async (tx) => {
      // 1. Lock check; FOR UPDATE serialises concurrent runs on this intake
      const lock = await lockIntakeRow(tx, intake);
      if (!lock) throw new SetupError("PRECONDITION", LOCK_FIRST);

      // 2–3. Candidates in order, with admission years
      const { eligible, released, copyOnly, skipped } = await selectCandidates(tx, parsed.data);
      const codes = await intakeCodes(tx, intake);
      const format = await loadFormat(tx, codes.programId);

      // 4–5. Allocate serials and write records, Student.rollNumber, enrollment copies
      const targets: IssueTarget[] = eligible.map((m) => ({
        enrollmentId: m.id,
        studentId: m.studentId,
        admissionYear: m.admissionYear,
      }));
      const issued =
        targets.length > 0
          ? await issueRollNumbers(
              tx,
              { ...codes, disciplineId: intake.disciplineId, format, actorId: grant.userId },
              targets
            )
          : [];
      for (const m of copyOnly) {
        await tx.studentEnrollment.update({ where: { id: m.id }, data: { rollNumber: m.rollNumber } });
      }

      // 6. Release explicitly picked pending students; mark the intake as numbered
      await resolveOpenPending(tx, released, "ROLL_NUMBER", grant.userId);
      if (issued.length > 0 && !lock.first_run_at) {
        await tx.sectioningLock.update({ where: { id: lock.id }, data: { firstRunAt: new Date() } });
      }

      // 7. Audit
      await writeAudits(
        tx,
        issued.map((n) => ({
          actorId: grant.userId,
          action: AUDIT_ACTIONS.ROLL_NUMBER_ISSUED,
          entityType: "Student",
          entityId: n.studentId,
          sessionId: intake.sessionId,
          details: { rollNumber: n.rollNumber, serial: n.serial, admissionYear: n.admissionYear, order, enrollmentId: n.enrollmentId },
        }))
      );
      return { issued, skipped };
    }, TX_OPTIONS);

    if (outcome.issued.length > 0) {
      revalidatePath(ROLL_NUMBERS_PATH);
      revalidatePath(SECTIONING_PATH);
    }
    return {
      success: true,
      data: {
        succeeded: outcome.issued.map((n) => n.enrollmentId),
        failed: outcome.skipped.map((s) => ({ key: s.enrollmentId, error: s.reason, code: "PRECONDITION" as const })),
        warnings: [],
        issued: outcome.issued.map((n) => ({ enrollmentId: n.enrollmentId, rollNumber: n.rollNumber })),
      },
    };
  } catch (error) {
    return failFrom(error, "Failed to generate roll numbers");
  }
}
