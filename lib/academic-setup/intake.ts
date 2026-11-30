// ============================================
// 004-academic-setup P1: loading an intake (session + program level + discipline)
// Shared by sectioning and roll-number actions (FR-021–FR-026).
// ============================================

import type { Prisma } from "@prisma/client";
import { bestPercentage } from "@/lib/merit";
import { combinationKey } from "./combinations";

type Db = Prisma.TransactionClient;

export type IntakeKey = { sessionId: number; programLevelId: number; disciplineId: number };

export type OpenPending = {
  id: number;
  kind: "SECTION" | "ROLL_NUMBER";
  reason: string;
  createdAt: Date;
  createdById: string | null;
};

export type IntakeMember = {
  id: string; // enrollment id
  studentId: string;
  fullName: string;
  sectionId: number | null;
  sectionName: string | null;
  /** Permanent number on Student (null until issued) */
  rollNumber: string | null;
  enrollmentRollNumber: string | null;
  meritPercentage: number | null;
  electiveCodes: string[];
  combinationKey: string;
  pending: OpenPending[];
};

/** Every ACTIVE enrollment of the intake, with what sectioning and numbering need. */
export async function loadIntakeMembers(db: Db, intake: IntakeKey, enrollmentIds?: readonly string[]) {
  const rows = await db.studentEnrollment.findMany({
    where: {
      sessionId: intake.sessionId,
      programLevelId: intake.programLevelId,
      disciplineId: intake.disciplineId,
      status: "ACTIVE",
      ...(enrollmentIds && { id: { in: [...enrollmentIds] } }),
    },
    select: {
      id: true,
      studentId: true,
      sectionId: true,
      rollNumber: true,
      section: { select: { name: true } },
      student: {
        select: {
          fullName: true,
          rollNumber: true,
          academicRecords: { select: { totalMarks: true, marksObtained: true } },
        },
      },
      registeredCourses: {
        where: { status: "ACTIVE", course: { isCompulsory: false } },
        select: { course: { select: { code: true } } },
      },
      pendingPlacements: {
        where: { openKey: { not: null } },
        select: { id: true, kind: true, reason: true, createdAt: true, createdById: true },
        orderBy: { createdAt: "asc" },
      },
    },
  });

  return rows.map((r): IntakeMember => {
    const electiveCodes = r.registeredCourses.map((rc) => rc.course.code).sort((a, b) => a.localeCompare(b));
    return {
      id: r.id,
      studentId: r.studentId,
      fullName: r.student.fullName,
      sectionId: r.sectionId,
      sectionName: r.section?.name ?? null,
      rollNumber: r.student.rollNumber,
      enrollmentRollNumber: r.rollNumber,
      meritPercentage: bestPercentage(r.student.academicRecords),
      electiveCodes,
      combinationKey: combinationKey(electiveCodes),
      pending: r.pendingPlacements,
    };
  });
}

export function isPending(member: IntakeMember, kind: "SECTION" | "ROLL_NUMBER"): boolean {
  return member.pending.some((p) => p.kind === kind);
}

/** Row-locks the intake's sectioning lock so concurrent roll-number runs are serialised. */
export async function lockIntakeRow(db: Db, intake: IntakeKey) {
  const rows = await db.$queryRaw<{ id: number; first_run_at: Date | null }[]>`
    SELECT "id", "first_run_at" FROM "sectioning_locks"
    WHERE "session_id" = ${intake.sessionId} AND "program_level_id" = ${intake.programLevelId}
      AND "discipline_id" = ${intake.disciplineId}
    FOR UPDATE`;
  return rows[0] ?? null;
}

/** Marks open pending items of a kind as resolved (FR-023a: history is kept). */
export async function resolveOpenPending(
  db: Db,
  enrollmentIds: readonly string[],
  kind: "SECTION" | "ROLL_NUMBER",
  actorId: string
): Promise<number> {
  if (enrollmentIds.length === 0) return 0;
  const { count } = await db.pendingPlacement.updateMany({
    where: { enrollmentId: { in: [...enrollmentIds] }, kind, openKey: { not: null } },
    data: { openKey: null, resolvedAt: new Date(), resolvedById: actorId },
  });
  return count;
}
