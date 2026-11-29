// ============================================
// T020 (004-academic-setup): elective selection rules (FR-017, FR-031, FR-033)
// A valid selection: active, non-compulsory courses of the program level that are linked
// to the discipline, with a count inside ProgramDiscipline.minElectives..maxElectives.
// ============================================

import type { Prisma } from "@prisma/client";

type Db = Prisma.TransactionClient;

export type ElectiveScope = { programId: number; disciplineId: number; programLevelId: number };

export type ElectiveCourse = { id: number; name: string; code: string };

export type ElectiveCheck =
  | { ok: true; courses: ElectiveCourse[]; minElectives: number; maxElectives: number }
  | { ok: false; error: string };

/** Elective limits for a program + discipline (0..0 when the pair is not linked). */
export async function electiveLimits(db: Db, programId: number, disciplineId: number) {
  const link = await db.programDiscipline.findUnique({
    where: { programId_disciplineId: { programId, disciplineId } },
    select: { minElectives: true, maxElectives: true },
  });
  return { minElectives: link?.minElectives ?? 0, maxElectives: link?.maxElectives ?? 0 };
}

/** Every elective a student of this scope may choose. */
export async function electiveOptions(db: Db, scope: ElectiveScope): Promise<ElectiveCourse[]> {
  return db.course.findMany({
    where: {
      programLevelId: scope.programLevelId,
      isCompulsory: false,
      isActive: true,
      courseDisciplines: { some: { disciplineId: scope.disciplineId } },
    },
    select: { id: true, name: true, code: true },
    orderBy: { name: "asc" },
  });
}

export async function validateElectiveSelection(
  db: Db,
  scope: ElectiveScope,
  courseIds: readonly number[]
): Promise<ElectiveCheck> {
  if (new Set(courseIds).size !== courseIds.length) {
    return { ok: false, error: "Each elective can be chosen only once" };
  }
  const { minElectives, maxElectives } = await electiveLimits(db, scope.programId, scope.disciplineId);
  if (courseIds.length < minElectives || courseIds.length > maxElectives) {
    return {
      ok: false,
      error:
        minElectives === maxElectives
          ? `Choose exactly ${minElectives} elective(s)`
          : `Choose between ${minElectives} and ${maxElectives} electives`,
    };
  }
  if (courseIds.length === 0) return { ok: true, courses: [], minElectives, maxElectives };

  const allowed = await electiveOptions(db, scope);
  const byId = new Map(allowed.map((c) => [c.id, c]));
  const invalid = courseIds.filter((id) => !byId.has(id));
  if (invalid.length > 0) {
    return { ok: false, error: "One or more electives are not offered for this discipline and level" };
  }
  return { ok: true, courses: courseIds.map((id) => byId.get(id)!), minElectives, maxElectives };
}
