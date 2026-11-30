// ============================================
// T046 (004-academic-setup P1): roll-number format actions (US4)
// FR-028–FR-030, research D1. View: ADMIN + STAFF; edit: ADMIN only (FR-002).
// ============================================

"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { AUDIT_ACTIONS, writeAudit } from "@/lib/audit";
import { requirePermission } from "@/lib/academic-setup/require-permission";
import {
  parseFormat,
  renderRollNumber,
  validateFormat,
  type ProgramFormat,
  type RollNumberFormatSpec,
  type RollNumberToken,
} from "@/lib/academic-setup/roll-number";
import type { ActionResult } from "@/lib/academic-setup/types";
import { rollNumberFormatSchema, type RollNumberFormatInput } from "@/lib/validations/roll-number";

const FORMATS_PATH = "/dashboard/admin/academic-setup/roll-number-formats";

export type RollNumberFormatRow = RollNumberFormatSpec & {
  programId: number;
  programCode: string;
  isDefault: boolean;
  sample: string;
  issuedCount: number;
};

export type FormatContext = {
  formats: RollNumberFormatRow[];
  /** Discipline codes offered by each program (for the duplicate check on the client) */
  disciplineCodesByProgram: Record<number, string[]>;
};

/** Sample number with the current year, the program's first discipline code and its starting serial. */
function sampleFor(format: RollNumberFormatSpec, programCode: string, disciplineCodes: readonly string[]): string {
  return renderRollNumber(format, {
    admissionYear: new Date().getFullYear(),
    programCode,
    disciplineCode: disciplineCodes[0] ?? "DISC",
    serial: format.startSerial,
  });
}

async function loadContext(): Promise<FormatContext> {
  const programs = await prisma.program.findMany({
    where: { isActive: true },
    select: {
      id: true,
      code: true,
      rollNumberFormat: { select: { tokens: true, separator: true, serialWidth: true, startSerial: true } },
      disciplines: { select: { discipline: { select: { code: true } } } },
      _count: { select: { rollNumberRecords: true } },
    },
    orderBy: { code: "asc" },
  });
  const disciplineCodesByProgram: Record<number, string[]> = {};
  const formats = programs.map((p) => {
    const codes = p.disciplines.map((d) => d.discipline.code).sort();
    disciplineCodesByProgram[p.id] = codes;
    const format = parseFormat(p.rollNumberFormat);
    return {
      ...format,
      programId: p.id,
      programCode: p.code,
      isDefault: p.rollNumberFormat === null,
      sample: sampleFor(format, p.code, codes),
      issuedCount: p._count.rollNumberRecords,
    };
  });
  return { formats, disciplineCodesByProgram };
}

function others(context: FormatContext, programId: number): ProgramFormat[] {
  return context.formats
    .filter((f) => f.programId !== programId)
    .map((f) => ({ programId: f.programId, programCode: f.programCode, format: f }));
}

// ============================================
// listRollNumberFormats — permission: rollNumberFormat.view
// ============================================

export async function listRollNumberFormats(): Promise<ActionResult<FormatContext>> {
  const grant = await requirePermission("rollNumberFormat.view");
  if (!grant.ok) return { success: false, error: grant.error, code: grant.code };
  try {
    return { success: true, data: await loadContext() };
  } catch (error) {
    console.error("Error loading roll-number formats:", error);
    return { success: false, error: "Failed to load roll-number formats", code: "INTERNAL" };
  }
}

// ============================================
// previewRollNumberFormat — permission: rollNumberFormat.view (the editor also runs this on the client)
// ============================================

export async function previewRollNumberFormat(
  input: RollNumberFormatInput
): Promise<ActionResult<{ sample: string; problems: string[] }>> {
  const grant = await requirePermission("rollNumberFormat.view");
  if (!grant.ok) return { success: false, error: grant.error, code: grant.code };

  const parsed = rollNumberFormatSchema.safeParse(input);
  if (!parsed.success) return { success: false, error: parsed.error.errors[0].message, code: "VALIDATION" };
  try {
    const context = await loadContext();
    const program = context.formats.find((f) => f.programId === parsed.data.programId);
    if (!program) return { success: false, error: "Program not found", code: "NOT_FOUND" };
    const format = toSpec(parsed.data);
    const check = validateFormat(
      { programId: program.programId, programCode: program.programCode, format },
      others(context, program.programId),
      context.disciplineCodesByProgram
    );
    return {
      success: true,
      data: {
        sample: sampleFor(format, program.programCode, context.disciplineCodesByProgram[program.programId]),
        problems: [...check.problems, ...check.conflicts],
      },
    };
  } catch (error) {
    console.error("Error previewing roll-number format:", error);
    return { success: false, error: "Failed to preview the format", code: "INTERNAL" };
  }
}

function toSpec(data: { tokens: RollNumberToken[]; separator: string; serialWidth: number; startSerial: number }) {
  return { tokens: data.tokens, separator: data.separator, serialWidth: data.serialWidth, startSerial: data.startSerial };
}

// ============================================
// saveRollNumberFormat — permission: rollNumberFormat.edit (ADMIN only; FR-029, FR-030)
// Issued numbers are never rewritten.
// ============================================

export async function saveRollNumberFormat(
  input: RollNumberFormatInput
): Promise<ActionResult<RollNumberFormatSpec & { programId: number; isDefault: false }>> {
  const grant = await requirePermission("rollNumberFormat.edit");
  if (!grant.ok) return { success: false, error: grant.error, code: grant.code };

  const parsed = rollNumberFormatSchema.safeParse(input);
  if (!parsed.success) return { success: false, error: parsed.error.errors[0].message, code: "VALIDATION" };
  const { programId, acknowledgeIssued } = parsed.data;
  const format = toSpec(parsed.data);

  try {
    const context = await loadContext();
    const program = context.formats.find((f) => f.programId === programId);
    if (!program) return { success: false, error: "Program not found", code: "NOT_FOUND" };

    const check = validateFormat(
      { programId, programCode: program.programCode, format },
      others(context, programId),
      context.disciplineCodesByProgram
    );
    if (check.problems.length > 0) return { success: false, error: check.problems[0], code: "VALIDATION" };
    if (check.conflicts.length > 0) return { success: false, error: check.conflicts[0], code: "CONFLICT" };
    if (program.issuedCount > 0 && !acknowledgeIssued) {
      return {
        success: false,
        error: `${program.issuedCount} roll number(s) already issued for ${program.programCode} keep their current form. Confirm to apply the new format to new numbers only.`,
        code: "PRECONDITION",
      };
    }

    await prisma.$transaction(async (tx) => {
      const before = await tx.rollNumberFormat.findUnique({ where: { programId } });
      const saved = await tx.rollNumberFormat.upsert({
        where: { programId },
        create: { programId, ...format, updatedById: grant.userId },
        update: { ...format, updatedById: grant.userId },
        select: { id: true },
      });
      await writeAudit(tx, {
        actorId: grant.userId,
        action: AUDIT_ACTIONS.ROLL_NUMBER_FORMAT_CHANGED,
        entityType: "RollNumberFormat",
        entityId: saved.id,
        details: {
          programId,
          before: before ? toSpec(parseFormat(before)) : null,
          after: format,
          issuedCount: program.issuedCount,
        },
      });
    });
    revalidatePath(FORMATS_PATH);
    return { success: true, data: { ...format, programId, isDefault: false } };
  } catch (error) {
    console.error("Error saving roll-number format:", error);
    return { success: false, error: "Failed to save the format", code: "INTERNAL" };
  }
}
