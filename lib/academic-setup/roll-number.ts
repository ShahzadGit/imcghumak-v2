// ============================================
// T036/T037 (004-academic-setup P1): roll numbers (FR-025–FR-032, research D1, ADR 0001)
//
// Pure part (client-safe; the format editor runs it for the live preview):
//   renderRollNumber, validateFormat, DEFAULT_FORMAT, parseFormat
// Database part (takes the caller's transaction client; no prisma import):
//   allocateSerials, admissionYearFor, loadFormat
// ============================================

import type { Prisma } from "@prisma/client";

// ---------- Pure ----------

export const ROLL_NUMBER_TOKENS = ["YY", "PROGRAM", "DISCIPLINE", "SERIAL"] as const;
export type RollNumberToken = (typeof ROLL_NUMBER_TOKENS)[number];

export const ROLL_NUMBER_SEPARATORS = ["", "-", "/"] as const;
export const SERIAL_WIDTH_MIN = 2;
export const SERIAL_WIDTH_MAX = 6;

export type RollNumberFormatSpec = {
  tokens: RollNumberToken[];
  separator: string;
  serialWidth: number;
  startSerial: number;
};

/** Used for a program with no RollNumberFormat row (FR-028): e.g. 26ICS001 */
export const DEFAULT_FORMAT: Readonly<RollNumberFormatSpec> = Object.freeze({
  tokens: ["YY", "DISCIPLINE", "SERIAL"] as RollNumberToken[],
  separator: "",
  serialWidth: 3,
  startSerial: 1,
});

export type RollNumberParts = {
  admissionYear: number; // e.g. 2026 → "26"
  programCode: string;
  disciplineCode: string;
  serial: number;
};

export function renderRollNumber(format: RollNumberFormatSpec, parts: RollNumberParts): string {
  const values: Record<RollNumberToken, string> = {
    YY: String(parts.admissionYear % 100).padStart(2, "0"),
    PROGRAM: parts.programCode,
    DISCIPLINE: parts.disciplineCode,
    SERIAL: String(parts.serial).padStart(format.serialWidth, "0"),
  };
  return format.tokens.map((t) => values[t]).join(format.separator);
}

/** A program's format, for duplicate checks against other programs. */
export type ProgramFormat = { programId: number; programCode: string; format: RollNumberFormatSpec };

export type FormatCheck = {
  /** Structural problems (VALIDATION) */
  problems: string[];
  /** Could produce the same number as another program (CONFLICT, US4-AS4) */
  conflicts: string[];
};

/**
 * Research D1 duplicate-proof check:
 *  1. SERIAL, YY and DISCIPLINE are required; each token at most once; width 2..6; start ≥ 1.
 *  2. Without PROGRAM, refused when another program whose format also lacks PROGRAM shares a
 *     discipline code with this program (e.g. ADP and BS both offer CS).
 * `others` should hold every other program's effective format (DEFAULT_FORMAT when it has no row).
 */
export function validateFormat(
  candidate: ProgramFormat,
  others: readonly ProgramFormat[],
  disciplineCodesByProgram: Readonly<Record<number, readonly string[]>>
): FormatCheck {
  const { format } = candidate;
  const problems: string[] = [];

  for (const required of ["SERIAL", "YY", "DISCIPLINE"] as const) {
    if (!format.tokens.includes(required)) problems.push(`The format must include ${tokenLabel(required)}`);
  }
  const unknown = format.tokens.filter((t) => !ROLL_NUMBER_TOKENS.includes(t));
  if (unknown.length > 0) problems.push(`Unknown part: ${unknown.join(", ")}`);
  const repeated = format.tokens.filter((t, i) => format.tokens.indexOf(t) !== i);
  if (repeated.length > 0) problems.push(`${capitalize(tokenLabel(repeated[0]))} can appear only once`);
  if (
    !Number.isInteger(format.serialWidth) ||
    format.serialWidth < SERIAL_WIDTH_MIN ||
    format.serialWidth > SERIAL_WIDTH_MAX
  ) {
    problems.push(`Serial width must be between ${SERIAL_WIDTH_MIN} and ${SERIAL_WIDTH_MAX}`);
  }
  if (!Number.isInteger(format.startSerial) || format.startSerial < 1) {
    problems.push("Starting serial must be 1 or more");
  }
  if (!(ROLL_NUMBER_SEPARATORS as readonly string[]).includes(format.separator)) {
    problems.push("Separator must be none, '-' or '/'");
  }

  const conflicts: string[] = [];
  if (!format.tokens.includes("PROGRAM")) {
    const mine = new Set(disciplineCodesByProgram[candidate.programId] ?? []);
    for (const other of others) {
      if (other.programId === candidate.programId || other.format.tokens.includes("PROGRAM")) continue;
      const shared = (disciplineCodesByProgram[other.programId] ?? []).filter((code) => mine.has(code));
      if (shared.length > 0) {
        conflicts.push(
          `Could duplicate ${other.programCode} roll numbers: discipline code ${shared[0]} is used by both programs without the PROGRAM part`
        );
      }
    }
  }
  return { problems, conflicts };
}

export function tokenLabel(token: RollNumberToken): string {
  switch (token) {
    case "YY":
      return "the admission year (YY)";
    case "PROGRAM":
      return "the program code";
    case "DISCIPLINE":
      return "the discipline code";
    case "SERIAL":
      return "the serial";
  }
}

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** Reads a stored row (tokens is Json) into a spec; falls back to the default for bad data. */
export function parseFormat(
  row: { tokens: unknown; separator: string; serialWidth: number; startSerial: number } | null
): RollNumberFormatSpec {
  if (!row || !Array.isArray(row.tokens)) return { ...DEFAULT_FORMAT, tokens: [...DEFAULT_FORMAT.tokens] };
  const tokens = row.tokens.filter((t): t is RollNumberToken => ROLL_NUMBER_TOKENS.includes(t as RollNumberToken));
  return { tokens, separator: row.separator, serialWidth: row.serialWidth, startSerial: row.startSerial };
}

// ---------- Database ----------

type Tx = Prisma.TransactionClient;

export type SerialScope = { admissionYear: number; programId: number; disciplineId: number };

/**
 * Reserves `count` consecutive serials for a scope and returns [first, last] (FR-026, FR-032).
 * One INSERT … ON CONFLICT DO UPDATE: Postgres row-locks the counter until the caller's
 * transaction commits, so concurrent runs on the same scope are serialised and never overlap.
 * Gaps are never refilled; if the counter is below startSerial the block starts at startSerial.
 */
export async function allocateSerials(
  tx: Tx,
  scope: SerialScope & { count: number; startSerial: number }
): Promise<[number, number]> {
  if (scope.count < 1) throw new Error("allocateSerials: count must be at least 1");
  const initial = scope.startSerial - 1 + scope.count;
  const rows = await tx.$queryRaw<{ last_serial: number }[]>`
    INSERT INTO "roll_number_counters" ("admission_year", "program_id", "discipline_id", "last_serial", "updated_at")
    VALUES (${scope.admissionYear}, ${scope.programId}, ${scope.disciplineId}, ${initial}, now())
    ON CONFLICT ("admission_year", "program_id", "discipline_id")
    DO UPDATE SET "last_serial" = "roll_number_counters"."last_serial" + ${scope.count}, "updated_at" = now()
    RETURNING "last_serial"`;
  let last = rows[0].last_serial;
  let first = last - scope.count + 1;
  if (first < scope.startSerial) {
    // The format's starting serial was raised after earlier issues: jump forward to it
    first = scope.startSerial;
    last = initial;
    await tx.$executeRaw`
      UPDATE "roll_number_counters" SET "last_serial" = ${last}, "updated_at" = now()
      WHERE "admission_year" = ${scope.admissionYear} AND "program_id" = ${scope.programId}
        AND "discipline_id" = ${scope.disciplineId}`;
  }
  return [first, last];
}

/** Next serial a scope would get, without reserving it (for previews). */
export async function peekNextSerial(tx: Tx, scope: SerialScope, startSerial: number): Promise<number> {
  const counter = await tx.rollNumberCounter.findUnique({
    where: { admissionYear_programId_disciplineId: scope },
    select: { lastSerial: true },
  });
  return Math.max(startSerial, (counter?.lastSerial ?? 0) + 1);
}

/** Admission year = start year of the session of the student's first enrollment (D1, Q3). */
export async function admissionYearFor(tx: Tx, studentId: string): Promise<number | null> {
  const first = await tx.studentEnrollment.findFirst({
    where: { studentId },
    orderBy: [{ session: { startDate: "asc" } }, { enrolledAt: "asc" }],
    select: { session: { select: { startDate: true } } },
  });
  return first ? first.session.startDate.getFullYear() : null;
}

/** The program's effective format (DEFAULT_FORMAT when it has no row). */
export async function loadFormat(tx: Tx, programId: number): Promise<RollNumberFormatSpec> {
  const row = await tx.rollNumberFormat.findUnique({
    where: { programId },
    select: { tokens: true, separator: true, serialWidth: true, startSerial: true },
  });
  return parseFormat(row);
}

export type IssueTarget = { enrollmentId: string; studentId: string; admissionYear: number };

export type IssueScope = {
  programId: number;
  programCode: string;
  disciplineId: number;
  disciplineCode: string;
  format: RollNumberFormatSpec;
  actorId: string;
};

export type IssuedNumber = { enrollmentId: string; studentId: string; rollNumber: string; serial: number; admissionYear: number };

/**
 * Issues one new permanent number per target, in the given order (FR-025–FR-027, FR-032).
 * Targets are grouped by admission year; each year gets one contiguous block of serials.
 * Writes RollNumberRecord rows, Student.rollNumber and the enrollment's per-session copy.
 * Throws if a student already holds a number (guards against a concurrent issue).
 */
export async function issueRollNumbers(
  tx: Tx,
  scope: IssueScope,
  targets: readonly IssueTarget[]
): Promise<IssuedNumber[]> {
  const byYear = new Map<number, IssueTarget[]>();
  for (const t of targets) byYear.set(t.admissionYear, [...(byYear.get(t.admissionYear) ?? []), t]);

  const issued: IssuedNumber[] = [];
  for (const [admissionYear, group] of byYear) {
    const [first] = await allocateSerials(tx, {
      admissionYear,
      programId: scope.programId,
      disciplineId: scope.disciplineId,
      count: group.length,
      startSerial: scope.format.startSerial,
    });
    group.forEach((t, i) => {
      const serial = first + i;
      issued.push({
        enrollmentId: t.enrollmentId,
        studentId: t.studentId,
        admissionYear,
        serial,
        rollNumber: renderRollNumber(scope.format, {
          admissionYear,
          programCode: scope.programCode,
          disciplineCode: scope.disciplineCode,
          serial,
        }),
      });
    });
  }

  // The unique index on roll_number_records is the final backstop (P2002 → "collision, retry")
  await tx.rollNumberRecord.createMany({
    data: issued.map((n) => ({
      rollNumber: n.rollNumber,
      studentId: n.studentId,
      admissionYear: n.admissionYear,
      programId: scope.programId,
      disciplineId: scope.disciplineId,
      serial: n.serial,
      issuedById: scope.actorId,
    })),
  });
  for (const n of issued) {
    const { count } = await tx.student.updateMany({
      where: { id: n.studentId, rollNumber: null },
      data: { rollNumber: n.rollNumber },
    });
    if (count !== 1) throw new RollNumberConflict();
    await tx.studentEnrollment.update({ where: { id: n.enrollmentId }, data: { rollNumber: n.rollNumber } });
  }
  return issued;
}

/** A student received a number concurrently, or the unique backstop fired. */
export class RollNumberConflict extends Error {
  constructor() {
    super("Roll number collision, retry");
    this.name = "RollNumberConflict";
  }
}
