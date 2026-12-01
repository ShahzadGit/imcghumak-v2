// ============================================
// T054 (004-academic-setup P2): class groups, derived members and teacher load (US5; research D2)
// A ClassGroup is the teaching unit: one course, one session, one or more sections.
// Members are never stored. They are derived from enrollments and registrations, so elective and
// discipline changes (FR-033) update every group automatically.
// ============================================

import type { EnrollmentStatus, Prisma, RegistrationStatus } from "@prisma/client";

type Db = Prisma.TransactionClient;

// ============================================
// Pure helpers (unit-tested in __tests__/unit/group-members.test.ts)
// ============================================

/** Unique while ACTIVE: at most one ACTIVE teacher per course-section (FR-041). */
export function activeKey(courseId: number, sectionId: number, sessionId: number): string {
  return `${courseId}:${sectionId}:${sessionId}`;
}

export type MemberCandidate = {
  id: string;
  sectionId: number | null;
  status: EnrollmentStatus;
  registeredCourses: { courseId: number; status: RegistrationStatus }[];
};

/**
 * Who sits in a group (D2): for a compulsory course, every ACTIVE enrollment in the member sections;
 * for an elective, only those with an ACTIVE registration for that course.
 */
export function selectGroupMembers(
  course: { id: number; isCompulsory: boolean },
  sectionIds: readonly number[],
  enrollments: readonly MemberCandidate[]
): string[] {
  const sections = new Set(sectionIds);
  return enrollments
    .filter((e) => e.status === "ACTIVE" && e.sectionId !== null && sections.has(e.sectionId))
    .filter(
      (e) =>
        course.isCompulsory ||
        e.registeredCourses.some((r) => r.courseId === course.id && r.status === "ACTIVE")
    )
    .map((e) => e.id);
}

export type LoadRow = {
  facultyId: string;
  assignmentId: number;
  classGroupId: number | null;
  weeklyPeriods: number | null;
};

export type PlannedLoad = { facultyId: string; plannedPeriods: number; overWeeklyLimit: boolean };

/**
 * Planned periods per teacher = Σ Course.weeklyPeriods over ACTIVE assignments, counting a combined
 * group once (it has one ACTIVE row per member section). Over the limit is a warning only (FR-044).
 */
export function computePlannedLoad(rows: readonly LoadRow[], maxPerWeek: number): Map<string, PlannedLoad> {
  const seen = new Set<string>();
  const totals = new Map<string, number>();
  for (const row of rows) {
    const unit = row.classGroupId !== null ? `g${row.classGroupId}` : `a${row.assignmentId}`;
    const key = `${row.facultyId}|${unit}`;
    if (seen.has(key)) continue;
    seen.add(key);
    totals.set(row.facultyId, (totals.get(row.facultyId) ?? 0) + (row.weeklyPeriods ?? 0));
  }
  const result = new Map<string, PlannedLoad>();
  for (const [facultyId, plannedPeriods] of totals) {
    result.set(facultyId, { facultyId, plannedPeriods, overWeeklyLimit: plannedPeriods > maxPerWeek });
  }
  return result;
}

/** Default label for a combined class, e.g. "Statistics (ICS-A + ICS-B)". */
export function combinedName(courseName: string, sectionNames: readonly string[]): string {
  return `${courseName} (${[...sectionNames].sort().join(" + ")})`;
}

// ============================================
// Database helpers (call inside a transaction)
// ============================================

export const DEFAULT_SETTINGS = { maxTeacherPeriodsPerWeek: 30, maxTeacherPeriodsPerDay: 6 } as const;

export async function loadSettings(db: Db): Promise<{ maxTeacherPeriodsPerWeek: number; maxTeacherPeriodsPerDay: number }> {
  const row = await db.academicSettings.findUnique({ where: { id: 1 } });
  return row
    ? { maxTeacherPeriodsPerWeek: row.maxTeacherPeriodsPerWeek, maxTeacherPeriodsPerDay: row.maxTeacherPeriodsPerDay }
    : { ...DEFAULT_SETTINGS };
}

/**
 * Row-locks the given sections (sorted, so two callers never wait on each other in a cycle).
 * Every assignment change locks the sections it touches first, so concurrent changes to one
 * course-section run one after the other (the activeKey unique is the database backstop).
 */
export async function lockSections(db: Db, sectionIds: readonly number[]): Promise<void> {
  const ids = [...new Set(sectionIds)].sort((a, b) => a - b);
  if (ids.length === 0) return;
  await db.$queryRaw`SELECT id FROM sections WHERE id = ANY(${ids}::int[]) ORDER BY id FOR UPDATE`;
}

/** The course-section's group, created as a single-section group when missing. Lock the section first. */
export async function ensureGroup(db: Db, courseId: number, sectionId: number, sessionId: number): Promise<number> {
  const existing = await db.classGroupSection.findUnique({
    where: { courseId_sectionId_sessionId: { courseId, sectionId, sessionId } },
    select: { classGroupId: true },
  });
  if (existing) return existing.classGroupId;
  const group = await db.classGroup.create({
    data: { courseId, sessionId, isCombined: false, sections: { create: { sectionId, courseId, sessionId } } },
    select: { id: true },
  });
  return group.id;
}

/** Enrollment ids of the group's derived members (D2). */
export async function groupMembers(db: Db, groupId: number): Promise<string[]> {
  const group = await db.classGroup.findUnique({
    where: { id: groupId },
    select: {
      sessionId: true,
      course: { select: { id: true, isCompulsory: true } },
      sections: { select: { sectionId: true } },
    },
  });
  if (!group) return [];
  const sectionIds = group.sections.map((s) => s.sectionId);
  const enrollments = await db.studentEnrollment.findMany({
    where: { sessionId: group.sessionId, sectionId: { in: sectionIds } },
    select: {
      id: true,
      sectionId: true,
      status: true,
      registeredCourses: { where: { courseId: group.course.id }, select: { courseId: true, status: true } },
    },
  });
  return selectGroupMembers(group.course, sectionIds, enrollments);
}

/** Planned load for every teacher with ACTIVE assignments in the session (scheduled load: scheduledLoad). */
export async function teacherLoad(db: Db, sessionId: number, maxPerWeek?: number): Promise<Map<string, PlannedLoad>> {
  const limit = maxPerWeek ?? (await loadSettings(db)).maxTeacherPeriodsPerWeek;
  const rows = await db.assignedCourse.findMany({
    where: { sessionId, status: "ACTIVE" },
    select: { id: true, facultyId: true, classGroupId: true, course: { select: { weeklyPeriods: true } } },
  });
  return computePlannedLoad(
    rows.map((r) => ({
      facultyId: r.facultyId,
      assignmentId: r.id,
      classGroupId: r.classGroupId,
      weeklyPeriods: r.course.weeklyPeriods,
    })),
    limit
  );
}

/**
 * Scheduled periods per teacher (P3, T082): DRAFT timetable entries of the groups they hold an ACTIVE
 * assignment for. A combined group has one entry per slot, so it counts once.
 */
export async function scheduledLoad(db: Db, sessionId: number): Promise<Map<string, number>> {
  const [assignments, counts] = await Promise.all([
    db.assignedCourse.findMany({
      where: { sessionId, status: "ACTIVE", classGroupId: { not: null } },
      select: { facultyId: true, classGroupId: true },
      distinct: ["facultyId", "classGroupId"],
    }),
    db.timetableEntry.groupBy({
      by: ["classGroupId"],
      where: { sessionId, status: "DRAFT" },
      _count: { _all: true },
    }),
  ]);
  const perGroup = new Map(counts.map((c) => [c.classGroupId, c._count._all]));
  const result = new Map<string, number>();
  for (const a of assignments) {
    const n = perGroup.get(a.classGroupId!) ?? 0;
    if (n > 0) result.set(a.facultyId, (result.get(a.facultyId) ?? 0) + n);
  }
  return result;
}
