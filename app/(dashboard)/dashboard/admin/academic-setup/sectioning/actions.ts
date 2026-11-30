// ============================================
// T039 (004-academic-setup P1): sectioning server actions (US2)
// FR-020–FR-024, FR-023a, FR-070. Contract: specs/004-academic-setup/contracts/p1-sectioning-roll-numbers.ts
// Order in every action: requirePermission → Zod → transaction (+ audit) → revalidatePath
// ============================================

"use server";

import { Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { AUDIT_ACTIONS, writeAudit, writeAudits } from "@/lib/audit";
import { requirePermission } from "@/lib/academic-setup/require-permission";
import { compareByMerit, compareByName, groupByCombination } from "@/lib/academic-setup/combinations";
import {
  isPending,
  loadIntakeMembers,
  resolveOpenPending,
  type IntakeKey,
  type IntakeMember,
} from "@/lib/academic-setup/intake";
import { SetupError, type ActionResult, type BulkResult } from "@/lib/academic-setup/types";
import {
  intakeKeySchema,
  markPendingSchema,
  moveStudentsSchema,
  resolvePendingSchema,
  sectionAssignmentSchema,
  type IntakeKeyInput,
  type MarkPendingInput,
  type MoveStudentsInput,
  type ResolvePendingInput,
  type SectionAssignmentInput,
} from "@/lib/validations/sectioning";
import type { z } from "zod";

const SECTIONING_PATH = "/dashboard/admin/academic-setup/sectioning";
const ROLL_NUMBERS_PATH = "/dashboard/admin/academic-setup/roll-numbers";

// ============================================
// Types (contract P1)
// ============================================

export type BoardStudent = {
  enrollmentId: string;
  fullName: string;
  meritPercentage: number | null;
  rollNumber: string | null;
};

export type CombinationGroup = { key: string; electives: string[]; students: BoardStudent[] };

export type BoardSection = {
  id: number;
  name: string;
  count: number;
  combinations: { key: string; count: number }[];
  students: (BoardStudent & { combinationKey: string })[];
};

export type PendingItem = {
  id: number;
  enrollmentId: string;
  fullName: string;
  kind: "SECTION" | "ROLL_NUMBER";
  reason: string;
  createdAt: Date;
  createdBy: string | null;
};

export type SectioningBoard = {
  intake: IntakeKey;
  programId: number;
  lock: { lockedAt: Date; lockedBy: string | null; firstRunAt: Date | null } | null;
  unsectioned: CombinationGroup[];
  sections: BoardSection[];
  pending: PendingItem[];
};

export type IntakeOptions = {
  sessions: { id: number; name: string; isActive: boolean }[];
  levels: { id: number; programId: number; programCode: string; label: string }[];
  disciplines: { id: number; code: string; name: string; programIds: number[] }[];
};

function failFrom(error: unknown, fallback: string): { success: false; error: string; code: SetupError["code"] } {
  if (error instanceof SetupError) return { success: false, error: error.message, code: error.code };
  console.error(fallback, error);
  return { success: false, error: fallback, code: "INTERNAL" };
}

function toStudent(m: IntakeMember): BoardStudent {
  return { enrollmentId: m.id, fullName: m.fullName, meritPercentage: m.meritPercentage, rollNumber: m.rollNumber };
}

async function userNames(ids: (string | null)[]): Promise<Map<string, string>> {
  const unique = [...new Set(ids.filter((id): id is string => !!id))];
  if (unique.length === 0) return new Map();
  const users = await prisma.user.findMany({ where: { id: { in: unique } }, select: { id: true, name: true, email: true } });
  return new Map(users.map((u) => [u.id, u.name ?? u.email]));
}

// ============================================
// getIntakeOptions — permission: sectioning.manage (also used by the roll-numbers page)
// ============================================

export async function getIntakeOptions(): Promise<ActionResult<IntakeOptions>> {
  const grant = await requirePermission("sectioning.manage");
  if (!grant.ok) return { success: false, error: grant.error, code: grant.code };

  try {
    const [sessions, levels, disciplines] = await Promise.all([
      prisma.academicSession.findMany({
        select: { id: true, name: true, isActive: true },
        orderBy: { startDate: "desc" },
      }),
      prisma.programLevel.findMany({
        where: { program: { isActive: true } },
        select: { id: true, programId: true, label: true, program: { select: { code: true } } },
        orderBy: [{ programId: "asc" }, { levelNumber: "asc" }],
      }),
      prisma.discipline.findMany({
        where: { isActive: true },
        select: { id: true, code: true, name: true, programs: { select: { programId: true } } },
        orderBy: { code: "asc" },
      }),
    ]);
    return {
      success: true,
      data: {
        sessions,
        levels: levels.map((l) => ({ id: l.id, programId: l.programId, programCode: l.program.code, label: l.label })),
        disciplines: disciplines.map((d) => ({
          id: d.id,
          code: d.code,
          name: d.name,
          programIds: d.programs.map((p) => p.programId),
        })),
      },
    };
  } catch (error) {
    return failFrom(error, "Failed to load intake options");
  }
}

// ============================================
// getSectioningBoard — permission: sectioning.manage (FR-021, FR-023a, US2-AS5)
// ============================================

export async function getSectioningBoard(input: IntakeKeyInput): Promise<ActionResult<SectioningBoard>> {
  const grant = await requirePermission("sectioning.manage");
  if (!grant.ok) return { success: false, error: grant.error, code: grant.code };

  const parsed = intakeKeySchema.safeParse(input);
  if (!parsed.success) return { success: false, error: parsed.error.errors[0].message, code: "VALIDATION" };
  const intake = parsed.data;

  try {
    const [level, members, sections, lock] = await Promise.all([
      prisma.programLevel.findUnique({ where: { id: intake.programLevelId }, select: { programId: true } }),
      loadIntakeMembers(prisma, intake),
      prisma.section.findMany({
        where: { programLevelId: intake.programLevelId, disciplineId: intake.disciplineId, isActive: true },
        select: { id: true, name: true },
        orderBy: { name: "asc" },
      }),
      prisma.sectioningLock.findUnique({
        where: { sessionId_programLevelId_disciplineId: intake },
        select: { lockedAt: true, lockedById: true, firstRunAt: true },
      }),
    ]);
    if (!level) return { success: false, error: "Program level not found", code: "NOT_FOUND" };

    const pendingRows = members.flatMap((m) => m.pending.map((p) => ({ ...p, member: m })));
    const names = await userNames([lock?.lockedById ?? null, ...pendingRows.map((p) => p.createdById)]);

    const unsectioned = groupByCombination(
      members.filter((m) => m.sectionId === null && !isPending(m, "SECTION")).sort(compareByName)
    ).map((g) => ({ key: g.key, electives: g.electives, students: g.members.map(toStudent) }));

    const boardSections: BoardSection[] = sections.map((s) => {
      const inSection = members.filter((m) => m.sectionId === s.id).sort(compareByName);
      return {
        id: s.id,
        name: s.name,
        count: inSection.length,
        combinations: groupByCombination(inSection).map((g) => ({ key: g.key, count: g.members.length })),
        students: inSection.map((m) => ({ ...toStudent(m), combinationKey: m.combinationKey })),
      };
    });

    return {
      success: true,
      data: {
        intake,
        programId: level.programId,
        lock: lock
          ? {
              lockedAt: lock.lockedAt,
              lockedBy: lock.lockedById ? (names.get(lock.lockedById) ?? null) : null,
              firstRunAt: lock.firstRunAt,
            }
          : null,
        unsectioned,
        sections: boardSections,
        pending: pendingRows.map((p) => ({
          id: p.id,
          enrollmentId: p.member.id,
          fullName: p.member.fullName,
          kind: p.kind,
          reason: p.reason,
          createdAt: p.createdAt,
          createdBy: p.createdById ? (names.get(p.createdById) ?? null) : null,
        })),
      },
    };
  } catch (error) {
    return failFrom(error, "Failed to load the sectioning board");
  }
}

// ============================================
// previewSectionAssignment / applySectionAssignment — permission: sectioning.manage (FR-022)
// ============================================

type ParsedAssignment = z.output<typeof sectionAssignmentSchema>;
type AssignmentPlan = { sectionName: string; sectionId: number | null; enrollmentIds: string[]; resultingCount: number };

/** Resolves the selection and target without writing (shared by preview and apply). */
async function planAssignment(db: Prisma.TransactionClient, input: ParsedAssignment): Promise<AssignmentPlan> {
  const { intake, selection, target } = input;
  const members = await loadIntakeMembers(db, intake);
  // Whole-combination and first-N take only students not held back; picking may release pending ones
  const free = members.filter((m) => m.sectionId === null && !isPending(m, "SECTION"));

  let chosen: IntakeMember[];
  if (selection.mode === "PICK") {
    const byId = new Map(members.map((m) => [m.id, m]));
    chosen = selection.enrollmentIds.map((id) => byId.get(id)).filter((m): m is IntakeMember => !!m);
    if (chosen.length !== selection.enrollmentIds.length) {
      throw new SetupError("VALIDATION", "Some selected students are not in this intake");
    }
    if (chosen.some((m) => m.sectionId !== null)) {
      throw new SetupError("VALIDATION", "Some selected students already have a section; move them instead");
    }
  } else {
    const group = free.filter((m) => m.combinationKey === selection.combinationKey);
    if (group.length === 0) throw new SetupError("VALIDATION", "No unsectioned students have this combination");
    if (selection.mode === "COMBINATION") {
      chosen = group.sort(compareByName);
    } else {
      if (selection.n > group.length) {
        throw new SetupError("VALIDATION", `Only ${group.length} student(s) are available in this combination`);
      }
      chosen = group.sort(selection.order === "MERIT" ? compareByMerit : compareByName).slice(0, selection.n);
    }
  }

  if ("sectionId" in target) {
    const section = await db.section.findUnique({
      where: { id: target.sectionId },
      select: { id: true, name: true, programLevelId: true, disciplineId: true, isActive: true },
    });
    if (!section || !section.isActive) throw new SetupError("NOT_FOUND", "Section not found");
    if (section.programLevelId !== intake.programLevelId || section.disciplineId !== intake.disciplineId) {
      throw new SetupError("VALIDATION", "The section belongs to a different level or discipline");
    }
    const current = members.filter((m) => m.sectionId === section.id).length;
    return {
      sectionName: section.name,
      sectionId: section.id,
      enrollmentIds: chosen.map((m) => m.id),
      resultingCount: current + chosen.length,
    };
  }

  const taken = await db.section.findUnique({ where: { name: target.newSectionName }, select: { id: true } });
  if (taken) throw new SetupError("CONFLICT", `Section name "${target.newSectionName}" is already taken`);
  return { sectionName: target.newSectionName, sectionId: null, enrollmentIds: chosen.map((m) => m.id), resultingCount: chosen.length };
}

export async function previewSectionAssignment(
  input: SectionAssignmentInput
): Promise<ActionResult<{ sectionName: string; enrollmentIds: string[]; resultingCount: number }>> {
  const grant = await requirePermission("sectioning.manage");
  if (!grant.ok) return { success: false, error: grant.error, code: grant.code };

  const parsed = sectionAssignmentSchema.safeParse(input);
  if (!parsed.success) return { success: false, error: parsed.error.errors[0].message, code: "VALIDATION" };

  try {
    const plan = await prisma.$transaction((tx) => planAssignment(tx, parsed.data));
    return {
      success: true,
      data: { sectionName: plan.sectionName, enrollmentIds: plan.enrollmentIds, resultingCount: plan.resultingCount },
    };
  } catch (error) {
    return failFrom(error, "Failed to preview the assignment");
  }
}

export async function applySectionAssignment(
  input: SectionAssignmentInput
): Promise<ActionResult<{ sectionId: number; assigned: number }>> {
  const grant = await requirePermission("sectioning.manage");
  if (!grant.ok) return { success: false, error: grant.error, code: grant.code };

  const parsed = sectionAssignmentSchema.safeParse(input);
  if (!parsed.success) return { success: false, error: parsed.error.errors[0].message, code: "VALIDATION" };
  const { intake } = parsed.data;

  try {
    const outcome = await prisma.$transaction(async (tx) => {
      const plan = await planAssignment(tx, parsed.data);
      const sectionId =
        plan.sectionId ??
        (
          await tx.section.create({
            data: { name: plan.sectionName, programLevelId: intake.programLevelId, disciplineId: intake.disciplineId },
            select: { id: true },
          })
        ).id;

      // Only students still unsectioned: a concurrent change aborts the whole assignment
      const { count } = await tx.studentEnrollment.updateMany({
        where: { id: { in: plan.enrollmentIds }, sectionId: null },
        data: { sectionId },
      });
      if (count !== plan.enrollmentIds.length) {
        throw new SetupError("CONFLICT", "Some students were sectioned by someone else; refresh and try again");
      }
      await resolveOpenPending(tx, plan.enrollmentIds, "SECTION", grant.userId);
      await writeAudit(tx, {
        actorId: grant.userId,
        action: AUDIT_ACTIONS.SECTION_ASSIGNED,
        entityType: "Section",
        entityId: sectionId,
        sessionId: intake.sessionId,
        details: { sectionName: plan.sectionName, created: plan.sectionId === null, enrollmentIds: plan.enrollmentIds },
      });
      return { sectionId, assigned: count };
    });
    revalidatePath(SECTIONING_PATH);
    return { success: true, data: outcome };
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return { success: false, error: "That section name is already taken", code: "CONFLICT" };
    }
    return failFrom(error, "Failed to assign the section");
  }
}

// ============================================
// moveStudents — permission: sectioning.manage (FR-023, US2-AS4: roll numbers unchanged)
// ============================================

export async function moveStudents(input: MoveStudentsInput): Promise<ActionResult<{ moved: number }>> {
  const grant = await requirePermission("sectioning.manage");
  if (!grant.ok) return { success: false, error: grant.error, code: grant.code };

  const parsed = moveStudentsSchema.safeParse(input);
  if (!parsed.success) return { success: false, error: parsed.error.errors[0].message, code: "VALIDATION" };
  const { enrollmentIds, toSectionId } = parsed.data;

  try {
    const moved = await prisma.$transaction(async (tx) => {
      const target = await tx.section.findUnique({
        where: { id: toSectionId },
        select: { id: true, name: true, programLevelId: true, disciplineId: true, isActive: true },
      });
      if (!target || !target.isActive) throw new SetupError("NOT_FOUND", "Target section not found");

      const rows = await tx.studentEnrollment.findMany({
        where: { id: { in: enrollmentIds } },
        select: { id: true, sessionId: true, sectionId: true, programLevelId: true, disciplineId: true },
      });
      if (rows.length !== enrollmentIds.length) throw new SetupError("NOT_FOUND", "Some students were not found");
      if (rows.some((r) => r.programLevelId !== target.programLevelId || r.disciplineId !== target.disciplineId)) {
        throw new SetupError("VALIDATION", "Students can only move between sections of the same level and discipline");
      }
      if (rows.some((r) => r.sectionId === null)) {
        throw new SetupError("VALIDATION", "Some students have no section yet; assign them instead");
      }

      const toMove = rows.filter((r) => r.sectionId !== target.id);
      if (toMove.length === 0) return 0;
      await tx.studentEnrollment.updateMany({
        where: { id: { in: toMove.map((r) => r.id) } },
        data: { sectionId: target.id },
      });
      await writeAudits(
        tx,
        toMove.map((r) => ({
          actorId: grant.userId,
          action: AUDIT_ACTIONS.STUDENT_MOVED,
          entityType: "StudentEnrollment",
          entityId: r.id,
          sessionId: r.sessionId,
          details: { fromSectionId: r.sectionId, toSectionId: target.id, toSectionName: target.name },
        }))
      );
      return toMove.length;
    });
    revalidatePath(SECTIONING_PATH);
    return { success: true, data: { moved } };
  } catch (error) {
    return failFrom(error, "Failed to move the students");
  }
}

// ============================================
// lockIntake / unlockIntake — permission: sectioning.lock (FR-024, US3-AS4)
// ============================================

export async function lockIntake(input: IntakeKeyInput): Promise<ActionResult<{ lockedAt: Date }>> {
  const grant = await requirePermission("sectioning.lock");
  if (!grant.ok) return { success: false, error: grant.error, code: grant.code };

  const parsed = intakeKeySchema.safeParse(input);
  if (!parsed.success) return { success: false, error: parsed.error.errors[0].message, code: "VALIDATION" };
  const intake = parsed.data;

  try {
    const lock = await prisma.$transaction(async (tx) => {
      const created = await tx.sectioningLock.create({
        data: { ...intake, lockedById: grant.userId },
        select: { id: true, lockedAt: true },
      });
      await writeAudit(tx, {
        actorId: grant.userId,
        action: AUDIT_ACTIONS.INTAKE_LOCKED,
        entityType: "SectioningLock",
        entityId: created.id,
        sessionId: intake.sessionId,
        details: intake,
      });
      return created;
    });
    revalidatePath(SECTIONING_PATH);
    revalidatePath(ROLL_NUMBERS_PATH);
    return { success: true, data: { lockedAt: lock.lockedAt } };
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return { success: false, error: "Sectioning is already locked for this intake", code: "CONFLICT" };
    }
    return failFrom(error, "Failed to lock sectioning");
  }
}

export async function unlockIntake(input: IntakeKeyInput): Promise<ActionResult<{ unlocked: true }>> {
  const grant = await requirePermission("sectioning.lock");
  if (!grant.ok) return { success: false, error: grant.error, code: grant.code };

  const parsed = intakeKeySchema.safeParse(input);
  if (!parsed.success) return { success: false, error: parsed.error.errors[0].message, code: "VALIDATION" };
  const intake = parsed.data;

  try {
    await prisma.$transaction(async (tx) => {
      const lock = await tx.sectioningLock.findUnique({
        where: { sessionId_programLevelId_disciplineId: intake },
        select: { id: true, firstRunAt: true },
      });
      if (!lock) throw new SetupError("NOT_FOUND", "Sectioning is not locked for this intake");
      if (lock.firstRunAt) {
        throw new SetupError("PRECONDITION", "Roll numbers have been generated; sectioning can no longer be unlocked");
      }
      await tx.sectioningLock.delete({ where: { id: lock.id } });
      await writeAudit(tx, {
        actorId: grant.userId,
        action: AUDIT_ACTIONS.INTAKE_UNLOCKED,
        entityType: "SectioningLock",
        entityId: lock.id,
        sessionId: intake.sessionId,
        details: intake,
      });
    });
    revalidatePath(SECTIONING_PATH);
    revalidatePath(ROLL_NUMBERS_PATH);
    return { success: true, data: { unlocked: true } };
  } catch (error) {
    return failFrom(error, "Failed to unlock sectioning");
  }
}

// ============================================
// markPending / resolvePending — permission: pending.manage (FR-023a)
// ============================================

export async function markPending(input: MarkPendingInput): Promise<ActionResult<BulkResult<string>>> {
  const grant = await requirePermission("pending.manage");
  if (!grant.ok) return { success: false, error: grant.error, code: grant.code };

  const parsed = markPendingSchema.safeParse(input);
  if (!parsed.success) return { success: false, error: parsed.error.errors[0].message, code: "VALIDATION" };
  const { enrollmentIds, kind, reason } = parsed.data;

  const result: BulkResult<string> = { succeeded: [], failed: [], warnings: [] };
  for (const enrollmentId of enrollmentIds) {
    try {
      await prisma.$transaction(async (tx) => {
        const enrollment = await tx.studentEnrollment.findUnique({
          where: { id: enrollmentId },
          select: { sessionId: true, sectionId: true, student: { select: { rollNumber: true } } },
        });
        if (!enrollment) throw new SetupError("NOT_FOUND", "Student not found");
        if (kind === "SECTION" && enrollment.sectionId !== null) {
          throw new SetupError("PRECONDITION", "The student already has a section");
        }
        if (kind === "ROLL_NUMBER" && enrollment.student.rollNumber) {
          throw new SetupError("PRECONDITION", "The student already has a roll number");
        }
        const pending = await tx.pendingPlacement.create({
          data: { enrollmentId, kind, reason, openKey: `${enrollmentId}:${kind}`, createdById: grant.userId },
          select: { id: true },
        });
        await writeAudit(tx, {
          actorId: grant.userId,
          action: AUDIT_ACTIONS.PENDING_MARKED,
          entityType: "PendingPlacement",
          entityId: pending.id,
          sessionId: enrollment.sessionId,
          details: { enrollmentId, kind },
          reason,
        });
      });
      result.succeeded.push(enrollmentId);
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        result.failed.push({ key: enrollmentId, error: "Already pending", code: "CONFLICT" });
      } else if (error instanceof SetupError) {
        result.failed.push({ key: enrollmentId, error: error.message, code: error.code });
      } else {
        console.error("Error marking pending:", error);
        result.failed.push({ key: enrollmentId, error: "Failed to mark this student pending", code: "INTERNAL" });
      }
    }
  }
  if (result.succeeded.length > 0) {
    revalidatePath(SECTIONING_PATH);
    revalidatePath(ROLL_NUMBERS_PATH);
  }
  return { success: true, data: result };
}

export async function resolvePending(input: ResolvePendingInput): Promise<ActionResult<{ resolved: number }>> {
  const grant = await requirePermission("pending.manage");
  if (!grant.ok) return { success: false, error: grant.error, code: grant.code };

  const parsed = resolvePendingSchema.safeParse(input);
  if (!parsed.success) return { success: false, error: parsed.error.errors[0].message, code: "VALIDATION" };
  const { pendingIds, reason } = parsed.data;

  try {
    const resolved = await prisma.$transaction(async (tx) => {
      const open = await tx.pendingPlacement.findMany({
        where: { id: { in: pendingIds }, openKey: { not: null } },
        select: { id: true, kind: true, enrollmentId: true, enrollment: { select: { sessionId: true } } },
      });
      if (open.length === 0) return 0;
      await tx.pendingPlacement.updateMany({
        where: { id: { in: open.map((p) => p.id) } },
        data: { openKey: null, resolvedAt: new Date(), resolvedById: grant.userId },
      });
      await writeAudits(
        tx,
        open.map((p) => ({
          actorId: grant.userId,
          action: AUDIT_ACTIONS.PENDING_RESOLVED,
          entityType: "PendingPlacement",
          entityId: p.id,
          sessionId: p.enrollment.sessionId,
          details: { enrollmentId: p.enrollmentId, kind: p.kind },
          reason: reason ?? null,
        }))
      );
      return open.length;
    });
    revalidatePath(SECTIONING_PATH);
    revalidatePath(ROLL_NUMBERS_PATH);
    return { success: true, data: { resolved } };
  } catch (error) {
    return failFrom(error, "Failed to resolve the pending students");
  }
}
