// ============================================
// T055 (004-academic-setup P2): teacher assignment and combined-class actions (US5)
// FR-040–FR-045, FR-057, FR-070. Contract: specs/004-academic-setup/contracts/p2-faculty-assignment.ts
// Order in every action: requirePermission → Zod → transaction (+ audit) → revalidatePath
// Edits are ADMIN only; STAFF may read the grid and history (assignment.view).
// ============================================

"use server";

import { Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { AUDIT_ACTIONS, writeAudit } from "@/lib/audit";
import { requirePermission } from "@/lib/academic-setup/require-permission";
import {
  activeKey,
  combinedName,
  ensureGroup,
  loadSettings,
  lockSections,
  scheduledLoad,
  selectGroupMembers,
  teacherLoad,
} from "@/lib/academic-setup/class-groups";
import { recheckSession } from "@/lib/timetable/recheck";
import { SetupError, type ActionResult } from "@/lib/academic-setup/types";
import {
  academicSettingsSchema,
  assignmentGridQuerySchema,
  assignmentHistoryQuerySchema,
  assignTeacherSchema,
  courseScheduleTargetSchema,
  createCombinedClassSchema,
  unassignTeacherSchema,
  updateCombinedClassSchema,
  type AcademicSettingsInput,
  type AssignmentGridQueryInput,
  type AssignmentHistoryQueryInput,
  type AssignTeacherInput,
  type CourseScheduleTargetInput,
  type CreateCombinedClassInput,
  type UnassignTeacherInput,
  type UpdateCombinedClassInput,
} from "@/lib/validations/assignment";

const ASSIGNMENT_PATH = "/dashboard/admin/academic-setup/faculty-assignment";
const TX_OPTIONS = { maxWait: 10_000, timeout: 30_000 };

type Tx = Prisma.TransactionClient;

// ============================================
// Types (contract P2)
// ============================================

export type TeacherLoad = {
  facultyId: string;
  name: string;
  isActive: boolean;
  plannedPeriods: number;
  /** DRAFT timetable entries of the teacher's groups (a combined class counts once) */
  scheduledPeriods: number;
  overWeeklyLimit: boolean;
};

export type GridCell = {
  classGroupId: number | null;
  isCombined: boolean;
  combinedWith: string[];
  combinedSectionIds: number[];
  groupName: string | null;
  /** flagged = the teacher's account is deactivated and the class needs a new teacher (FR-045) */
  teacher: { facultyId: string; name: string; flagged: boolean } | null;
  studentCount: number;
};

export type AssignmentGrid = {
  sections: { id: number; name: string; discipline: string }[];
  courses: {
    id: number;
    code: string;
    name: string;
    isCompulsory: boolean;
    weeklyPeriods: number | null;
    needsConsecutivePeriods: boolean;
  }[];
  /** keyed by `${sectionId}:${courseId}`; missing = the section does not take the course */
  cells: Record<string, GridCell>;
  load: TeacherLoad[];
  /** Active teachers, for the pickers */
  faculty: { facultyId: string; name: string }[];
  settings: { maxTeacherPeriodsPerWeek: number; maxTeacherPeriodsPerDay: number };
};

export type AssignmentOptions = {
  sessions: { id: number; name: string; isActive: boolean }[];
  levels: { id: number; programCode: string; label: string }[];
};

export type AssignmentHistoryRow = {
  id: number;
  teacher: string;
  status: "ACTIVE" | "INACTIVE" | "TRANSFERRED";
  assignedAt: Date;
  unassignedAt: Date | null;
};

// ============================================
// Helpers
// ============================================

function failFrom(error: unknown, fallback: string): { success: false; error: string; code: SetupError["code"] } {
  if (error instanceof SetupError) return { success: false, error: error.message, code: error.code };
  if (error instanceof Prisma.PrismaClientKnownRequestError && (error.code === "P2002" || error.code === "P2034")) {
    return {
      success: false,
      error: "Someone else changed this class at the same time; refresh and try again",
      code: "CONFLICT",
    };
  }
  console.error(fallback, error);
  return { success: false, error: fallback, code: "INTERNAL" };
}

/** A unique clash (P2002) or deadlock/write conflict (P2034) aborts the transaction: run it once more. */
async function withRetry<T>(run: () => Promise<T>): Promise<T> {
  try {
    return await run();
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && (error.code === "P2002" || error.code === "P2034")) {
      return run();
    }
    throw error;
  }
}

function displayName(user: { name: string | null; email: string }): string {
  return user.name ?? user.email;
}

/** The teacher must exist and be active to take new classes (FR-045). */
async function activeTeacher(tx: Tx, facultyId: string): Promise<{ id: string; name: string }> {
  const faculty = await tx.faculty.findUnique({
    where: { id: facultyId },
    select: { id: true, user: { select: { name: true, email: true, isActive: true } } },
  });
  if (!faculty) throw new SetupError("NOT_FOUND", "Teacher not found");
  if (!faculty.user.isActive) {
    throw new SetupError("VALIDATION", `${displayName(faculty.user)} is deactivated and cannot be given new classes`);
  }
  return { id: faculty.id, name: displayName(faculty.user) };
}

type CourseInfo = { id: number; name: string; code: string; programLevelId: number; disciplineIds: Set<number> };

async function loadCourse(tx: Tx, courseId: number): Promise<CourseInfo> {
  const course = await tx.course.findUnique({
    where: { id: courseId },
    select: {
      id: true,
      name: true,
      code: true,
      programLevelId: true,
      isActive: true,
      courseDisciplines: { select: { disciplineId: true } },
    },
  });
  if (!course || !course.isActive) throw new SetupError("NOT_FOUND", "Course not found");
  return { ...course, disciplineIds: new Set(course.courseDisciplines.map((d) => d.disciplineId)) };
}

/** Every section must exist, be active, sit in the course's level and take the course (FR-043). */
async function loadSectionsFor(
  tx: Tx,
  course: CourseInfo,
  sectionIds: readonly number[]
): Promise<{ id: number; name: string }[]> {
  const sections = await tx.section.findMany({
    where: { id: { in: [...sectionIds] } },
    select: { id: true, name: true, programLevelId: true, disciplineId: true, isActive: true },
  });
  if (sections.length !== sectionIds.length || sections.some((s) => !s.isActive)) {
    throw new SetupError("NOT_FOUND", "Some sections were not found");
  }
  const wrongLevel = sections.find((s) => s.programLevelId !== course.programLevelId);
  if (wrongLevel) {
    throw new SetupError("VALIDATION", `Section ${wrongLevel.name} is not in the level that studies ${course.code}`);
  }
  const notTaking = sections.find((s) => !course.disciplineIds.has(s.disciplineId));
  if (notTaking) throw new SetupError("VALIDATION", `Section ${notTaking.name} does not take ${course.code}`);
  return sections.map((s) => ({ id: s.id, name: s.name }));
}

async function groupSectionIds(tx: Tx, classGroupId: number): Promise<number[]> {
  const rows = await tx.classGroupSection.findMany({ where: { classGroupId }, select: { sectionId: true } });
  return rows.map((r) => r.sectionId).sort((a, b) => a - b);
}

/**
 * Gives every member section of the group the teacher (D2). ACTIVE rows of another teacher become
 * TRANSFERRED (unassignedAt set, activeKey cleared); rows that already have this teacher are kept.
 */
async function assignToGroup(
  tx: Tx,
  opts: { groupId: number; sessionId: number; course: CourseInfo; sectionIds: readonly number[]; facultyId: string }
): Promise<{ previousFacultyIds: string[]; changed: boolean }> {
  const keys = opts.sectionIds.map((s) => activeKey(opts.course.id, s, opts.sessionId));
  const current = await tx.assignedCourse.findMany({
    where: { activeKey: { in: keys } },
    select: { id: true, facultyId: true, sectionId: true },
  });
  const kept = current.filter((r) => r.facultyId === opts.facultyId);
  const replaced = current.filter((r) => r.facultyId !== opts.facultyId);
  const keptSections = new Set(kept.map((r) => r.sectionId));
  const now = new Date();

  if (kept.length > 0) {
    await tx.assignedCourse.updateMany({ where: { id: { in: kept.map((r) => r.id) } }, data: { classGroupId: opts.groupId } });
  }
  if (replaced.length > 0) {
    await tx.assignedCourse.updateMany({
      where: { id: { in: replaced.map((r) => r.id) } },
      data: { status: "TRANSFERRED", unassignedAt: now, activeKey: null },
    });
  }
  const missing = opts.sectionIds.filter((s) => !keptSections.has(s));
  if (missing.length > 0) {
    await tx.assignedCourse.createMany({
      data: missing.map((sectionId) => ({
        facultyId: opts.facultyId,
        courseId: opts.course.id,
        programLevelId: opts.course.programLevelId,
        sectionId,
        sessionId: opts.sessionId,
        classGroupId: opts.groupId,
        status: "ACTIVE" as const,
        activeKey: activeKey(opts.course.id, sectionId, opts.sessionId),
        assignedAt: now,
      })),
    });
  }
  return { previousFacultyIds: [...new Set(replaced.map((r) => r.facultyId))], changed: missing.length > 0 };
}

async function teacherNames(tx: Tx, facultyIds: readonly string[]): Promise<string[]> {
  if (facultyIds.length === 0) return [];
  const rows = await tx.faculty.findMany({
    where: { id: { in: [...facultyIds] } },
    select: { user: { select: { name: true, email: true } } },
  });
  return rows.map((r) => displayName(r.user));
}

/**
 * Refuses when any of the groups also holds a section outside `allowed`, so one change never silently
 * splits or grows another combined class.
 */
async function assertWithin(tx: Tx, groupIds: readonly number[], allowed: readonly number[]): Promise<void> {
  if (groupIds.length === 0) return;
  const outside = await tx.classGroupSection.findFirst({
    where: { classGroupId: { in: [...groupIds] }, sectionId: { notIn: [...allowed] } },
    select: { section: { select: { name: true } } },
  });
  if (outside) {
    throw new SetupError(
      "CONFLICT",
      `Section ${outside.section.name} is already in another combined class for this course; change that class instead`
    );
  }
}

/**
 * Moves the sections' memberships for this course and session into the target group. Sections already in a
 * combined group with sections outside `allowed` are refused, so one change never silently splits another
 * combined class. Groups emptied by the move are deleted together with their timetable entries; the number
 * of DRAFT entries dropped is returned so the user is told (contract P2).
 */
async function absorbSections(
  tx: Tx,
  opts: { targetGroupId: number; courseId: number; sessionId: number; sectionIds: readonly number[]; allowed: readonly number[] }
): Promise<number> {
  const memberships = await tx.classGroupSection.findMany({
    where: { courseId: opts.courseId, sessionId: opts.sessionId, sectionId: { in: [...opts.sectionIds] } },
    select: { id: true, classGroupId: true, sectionId: true },
  });
  const otherGroupIds = [
    ...new Set(memberships.map((m) => m.classGroupId).filter((g) => g !== opts.targetGroupId)),
  ];
  let dropped = 0;
  if (otherGroupIds.length > 0) {
    await assertWithin(tx, otherGroupIds, opts.allowed);
    dropped = await tx.timetableEntry.count({ where: { classGroupId: { in: otherGroupIds }, status: "DRAFT" } });
    await tx.timetableEntry.deleteMany({ where: { classGroupId: { in: otherGroupIds } } });
    await tx.classGroupSection.updateMany({
      where: { classGroupId: { in: otherGroupIds } },
      data: { classGroupId: opts.targetGroupId },
    });
    await tx.classGroup.deleteMany({ where: { id: { in: otherGroupIds } } });
  }
  const placed = new Set(memberships.map((m) => m.sectionId));
  const toCreate = opts.sectionIds.filter((s) => !placed.has(s));
  if (toCreate.length > 0) {
    await tx.classGroupSection.createMany({
      data: toCreate.map((sectionId) => ({
        classGroupId: opts.targetGroupId,
        sectionId,
        courseId: opts.courseId,
        sessionId: opts.sessionId,
      })),
    });
  }
  return dropped;
}

async function overLimit(tx: Tx, sessionId: number, facultyId: string): Promise<boolean> {
  const load = await teacherLoad(tx, sessionId);
  return load.get(facultyId)?.overWeeklyLimit ?? false;
}

// ============================================
// getAssignmentOptions / getAssignmentGrid / getAssignmentHistory — permission: assignment.view
// ============================================

export async function getAssignmentOptions(): Promise<ActionResult<AssignmentOptions>> {
  const grant = await requirePermission("assignment.view");
  if (!grant.ok) return { success: false, error: grant.error, code: grant.code };
  try {
    const [sessions, levels] = await Promise.all([
      prisma.academicSession.findMany({ select: { id: true, name: true, isActive: true }, orderBy: { startDate: "desc" } }),
      prisma.programLevel.findMany({
        where: { program: { isActive: true } },
        select: { id: true, label: true, program: { select: { code: true } } },
        orderBy: [{ programId: "asc" }, { levelNumber: "asc" }],
      }),
    ]);
    return {
      success: true,
      data: { sessions, levels: levels.map((l) => ({ id: l.id, programCode: l.program.code, label: l.label })) },
    };
  } catch (error) {
    return failFrom(error, "Failed to load sessions and levels");
  }
}

export async function getAssignmentGrid(input: AssignmentGridQueryInput): Promise<ActionResult<AssignmentGrid>> {
  const grant = await requirePermission("assignment.view");
  if (!grant.ok) return { success: false, error: grant.error, code: grant.code };
  const parsed = assignmentGridQuerySchema.safeParse(input);
  if (!parsed.success) return { success: false, error: parsed.error.errors[0].message, code: "VALIDATION" };
  const { sessionId, programLevelId } = parsed.data;

  try {
    const [sections, courses] = await Promise.all([
      prisma.section.findMany({
        where: { programLevelId, isActive: true },
        select: { id: true, name: true, disciplineId: true, discipline: { select: { code: true } } },
        orderBy: { name: "asc" },
      }),
      prisma.course.findMany({
        where: { programLevelId, isActive: true },
        select: {
          id: true,
          code: true,
          name: true,
          isCompulsory: true,
          weeklyPeriods: true,
          needsConsecutivePeriods: true,
          courseDisciplines: { select: { disciplineId: true } },
        },
        orderBy: [{ isCompulsory: "desc" }, { code: "asc" }],
      }),
    ]);
    const sectionIds = sections.map((s) => s.id);
    const sectionName = new Map(sections.map((s) => [s.id, s.name]));

    const [memberships, activeRows, enrollments, settings, faculty] = await Promise.all([
      prisma.classGroupSection.findMany({
        where: { sessionId, sectionId: { in: sectionIds } },
        select: {
          sectionId: true,
          courseId: true,
          classGroupId: true,
          classGroup: {
            select: { isCombined: true, name: true, sections: { select: { sectionId: true, section: { select: { name: true } } } } },
          },
        },
      }),
      prisma.assignedCourse.findMany({
        where: { sessionId, status: "ACTIVE", sectionId: { in: sectionIds } },
        select: {
          courseId: true,
          sectionId: true,
          facultyId: true,
          faculty: { select: { user: { select: { name: true, email: true, isActive: true } } } },
        },
      }),
      prisma.studentEnrollment.findMany({
        where: { sessionId, sectionId: { in: sectionIds } },
        select: {
          id: true,
          sectionId: true,
          status: true,
          registeredCourses: { select: { courseId: true, status: true } },
        },
      }),
      loadSettings(prisma),
      prisma.faculty.findMany({
        where: { user: { isActive: true } },
        select: { id: true, user: { select: { name: true, email: true } } },
      }),
    ]);

    const membershipOf = new Map(memberships.map((m) => [`${m.sectionId}:${m.courseId}`, m]));
    const teacherOf = new Map(activeRows.map((a) => [`${a.sectionId}:${a.courseId}`, a]));

    const cells: Record<string, GridCell> = {};
    for (const section of sections) {
      for (const course of courses) {
        if (!course.courseDisciplines.some((d) => d.disciplineId === section.disciplineId)) continue;
        const key = `${section.id}:${course.id}`;
        const membership = membershipOf.get(key);
        const groupSections = membership?.classGroup.sections ?? [{ sectionId: section.id, section: { name: section.name } }];
        const memberSectionIds = groupSections.map((s) => s.sectionId);
        const active = teacherOf.get(key);
        cells[key] = {
          classGroupId: membership?.classGroupId ?? null,
          isCombined: membership?.classGroup.isCombined ?? false,
          combinedWith: groupSections
            .filter((s) => s.sectionId !== section.id)
            .map((s) => s.section.name)
            .sort(),
          combinedSectionIds: memberSectionIds.sort((a, b) => a - b),
          groupName: membership?.classGroup.name ?? null,
          teacher: active
            ? { facultyId: active.facultyId, name: displayName(active.faculty.user), flagged: !active.faculty.user.isActive }
            : null,
          studentCount: selectGroupMembers(course, memberSectionIds, enrollments).length,
        };
      }
    }

    // Load for every teacher with ACTIVE assignments in the session (all levels), plus idle active teachers
    const planned = await teacherLoad(prisma, sessionId, settings.maxTeacherPeriodsPerWeek);
    const scheduled = await scheduledLoad(prisma, sessionId);
    const loadFaculty = await prisma.faculty.findMany({
      where: { OR: [{ id: { in: [...planned.keys()] } }, { user: { isActive: true } }] },
      select: { id: true, user: { select: { name: true, email: true, isActive: true } } },
    });
    const load: TeacherLoad[] = loadFaculty
      .map((f) => {
        const p = planned.get(f.id);
        return {
          facultyId: f.id,
          name: displayName(f.user),
          isActive: f.user.isActive,
          plannedPeriods: p?.plannedPeriods ?? 0,
          scheduledPeriods: scheduled.get(f.id) ?? 0,
          overWeeklyLimit: p?.overWeeklyLimit ?? false,
        };
      })
      .sort((a, b) => b.plannedPeriods - a.plannedPeriods || a.name.localeCompare(b.name));

    return {
      success: true,
      data: {
        sections: sections.map((s) => ({ id: s.id, name: sectionName.get(s.id) ?? s.name, discipline: s.discipline.code })),
        courses: courses.map((c) => ({
          id: c.id,
          code: c.code,
          name: c.name,
          isCompulsory: c.isCompulsory,
          weeklyPeriods: c.weeklyPeriods,
          needsConsecutivePeriods: c.needsConsecutivePeriods,
        })),
        cells,
        load,
        faculty: faculty
          .map((f) => ({ facultyId: f.id, name: displayName(f.user) }))
          .sort((a, b) => a.name.localeCompare(b.name)),
        settings,
      },
    };
  } catch (error) {
    return failFrom(error, "Failed to load the assignment grid");
  }
}

export async function getAssignmentHistory(
  input: AssignmentHistoryQueryInput
): Promise<ActionResult<AssignmentHistoryRow[]>> {
  const grant = await requirePermission("assignment.view");
  if (!grant.ok) return { success: false, error: grant.error, code: grant.code };
  const parsed = assignmentHistoryQuerySchema.safeParse(input);
  if (!parsed.success) return { success: false, error: parsed.error.errors[0].message, code: "VALIDATION" };

  try {
    const rows = await prisma.assignedCourse.findMany({
      where: parsed.data,
      select: {
        id: true,
        status: true,
        assignedAt: true,
        unassignedAt: true,
        faculty: { select: { user: { select: { name: true, email: true } } } },
      },
      orderBy: [{ assignedAt: "desc" }, { id: "desc" }],
    });
    return {
      success: true,
      data: rows.map((r) => ({
        id: r.id,
        teacher: displayName(r.faculty.user),
        status: r.status,
        assignedAt: r.assignedAt,
        unassignedAt: r.unassignedAt,
      })),
    };
  } catch (error) {
    return failFrom(error, "Failed to load the assignment history");
  }
}

// ============================================
// assignTeacher — permission: assignment.edit (FR-040–FR-042, FR-044)
// ============================================

export async function assignTeacher(
  input: AssignTeacherInput
): Promise<
  ActionResult<{ classGroupId: number; previousTeacher: string | null; overWeeklyLimit: boolean; newClashCount: number }>
> {
  const grant = await requirePermission("assignment.edit");
  if (!grant.ok) return { success: false, error: grant.error, code: grant.code };
  const parsed = assignTeacherSchema.safeParse(input);
  if (!parsed.success) return { success: false, error: parsed.error.errors[0].message, code: "VALIDATION" };
  const { sessionId, courseId, sectionId, facultyId } = parsed.data;

  try {
    const result = await withRetry(() =>
      prisma.$transaction(async (tx) => {
        const teacher = await activeTeacher(tx, facultyId);
        const course = await loadCourse(tx, courseId);
        await loadSectionsFor(tx, course, [sectionId]);
        const session = await tx.academicSession.findUnique({ where: { id: sessionId }, select: { id: true } });
        if (!session) throw new SetupError("NOT_FOUND", "Session not found");

        await lockSections(tx, [sectionId]);
        const groupId = await ensureGroup(tx, courseId, sectionId, sessionId);
        const sectionIds = await groupSectionIds(tx, groupId);
        await lockSections(tx, sectionIds);

        const change = await assignToGroup(tx, { groupId, sessionId, course, sectionIds, facultyId });
        const previous = await teacherNames(tx, change.previousFacultyIds);
        if (change.changed) {
          await writeAudit(tx, {
            actorId: grant.userId,
            action: AUDIT_ACTIONS.ASSIGNMENT_CHANGED,
            entityType: "ClassGroup",
            entityId: groupId,
            sessionId,
            details: { courseId, sectionIds, from: change.previousFacultyIds, to: facultyId, toName: teacher.name },
          });
        }
        return {
          classGroupId: groupId,
          previousTeacher: previous[0] ?? null,
          overWeeklyLimit: await overLimit(tx, sessionId, facultyId),
          // FR-059: the new teacher may already teach at the times this class is scheduled
          newClashCount: change.changed ? await recheckSession(tx, sessionId) : 0,
        };
      }, TX_OPTIONS)
    );
    revalidatePath(ASSIGNMENT_PATH);
    return { success: true, data: result };
  } catch (error) {
    return failFrom(error, "Failed to assign the teacher");
  }
}

// ============================================
// unassignTeacher — permission: assignment.edit. ACTIVE → INACTIVE for every member section.
// ============================================

export async function unassignTeacher(
  input: UnassignTeacherInput
): Promise<ActionResult<{ unassigned: number; newClashCount: number }>> {
  const grant = await requirePermission("assignment.edit");
  if (!grant.ok) return { success: false, error: grant.error, code: grant.code };
  const parsed = unassignTeacherSchema.safeParse(input);
  if (!parsed.success) return { success: false, error: parsed.error.errors[0].message, code: "VALIDATION" };
  const { classGroupId, reason } = parsed.data;

  try {
    const result = await prisma.$transaction(async (tx) => {
      const group = await tx.classGroup.findUnique({
        where: { id: classGroupId },
        select: { id: true, courseId: true, sessionId: true },
      });
      if (!group) throw new SetupError("NOT_FOUND", "Class not found");
      const sectionIds = await groupSectionIds(tx, classGroupId);
      await lockSections(tx, sectionIds);
      const keys = sectionIds.map((s) => activeKey(group.courseId, s, group.sessionId));
      const active = await tx.assignedCourse.findMany({ where: { activeKey: { in: keys } }, select: { id: true, facultyId: true } });
      if (active.length === 0) throw new SetupError("NOT_FOUND", "This class has no active teacher");
      await tx.assignedCourse.updateMany({
        where: { id: { in: active.map((a) => a.id) } },
        data: { status: "INACTIVE", unassignedAt: new Date(), activeKey: null },
      });
      await writeAudit(tx, {
        actorId: grant.userId,
        action: AUDIT_ACTIONS.ASSIGNMENT_CHANGED,
        entityType: "ClassGroup",
        entityId: classGroupId,
        sessionId: group.sessionId,
        details: { courseId: group.courseId, sectionIds, from: [...new Set(active.map((a) => a.facultyId))], to: null },
        reason: reason || null,
      });
      return { unassigned: active.length, newClashCount: await recheckSession(tx, group.sessionId) };
    }, TX_OPTIONS);
    revalidatePath(ASSIGNMENT_PATH);
    return { success: true, data: result };
  } catch (error) {
    return failFrom(error, "Failed to remove the teacher");
  }
}

// ============================================
// createCombinedClass / updateCombinedClass — permission: combinedClass.manage (FR-043)
// ============================================

export async function createCombinedClass(
  input: CreateCombinedClassInput
): Promise<ActionResult<{ classGroupId: number; droppedDraftEntries: number; overWeeklyLimit: boolean }>> {
  const grant = await requirePermission("combinedClass.manage");
  if (!grant.ok) return { success: false, error: grant.error, code: grant.code };
  const parsed = createCombinedClassSchema.safeParse(input);
  if (!parsed.success) return { success: false, error: parsed.error.errors[0].message, code: "VALIDATION" };
  const { sessionId, courseId, sectionIds, facultyId, name } = parsed.data;

  try {
    const result = await withRetry(() =>
      prisma.$transaction(async (tx) => {
        const teacher = await activeTeacher(tx, facultyId);
        const course = await loadCourse(tx, courseId);
        const sections = await loadSectionsFor(tx, course, sectionIds);
        const session = await tx.academicSession.findUnique({ where: { id: sessionId }, select: { id: true } });
        if (!session) throw new SetupError("NOT_FOUND", "Session not found");
        await lockSections(tx, sectionIds);

        // Every group these sections are in must hold only these sections
        const memberships = await tx.classGroupSection.findMany({
          where: { courseId, sessionId, sectionId: { in: sectionIds } },
          orderBy: { classGroupId: "asc" },
          select: { classGroupId: true },
        });
        await assertWithin(tx, [...new Set(memberships.map((m) => m.classGroupId))], sectionIds);
        // Reuse the lowest existing group, so its history stays attached
        const existing = memberships[0];
        const groupName = name || combinedName(course.name, sections.map((s) => s.name));
        const groupId = existing
          ? (
              await tx.classGroup.update({
                where: { id: existing.classGroupId },
                data: { isCombined: true, name: groupName },
                select: { id: true },
              })
            ).id
          : (await tx.classGroup.create({ data: { courseId, sessionId, isCombined: true, name: groupName }, select: { id: true } })).id;

        const droppedDraftEntries = await absorbSections(tx, {
          targetGroupId: groupId,
          courseId,
          sessionId,
          sectionIds,
          allowed: sectionIds,
        });
        const change = await assignToGroup(tx, { groupId, sessionId, course, sectionIds, facultyId });

        await writeAudit(tx, {
          actorId: grant.userId,
          action: AUDIT_ACTIONS.COMBINED_CLASS_CHANGED,
          entityType: "ClassGroup",
          entityId: groupId,
          sessionId,
          details: { courseId, sectionIds, name: groupName, created: true },
        });
        await writeAudit(tx, {
          actorId: grant.userId,
          action: AUDIT_ACTIONS.ASSIGNMENT_CHANGED,
          entityType: "ClassGroup",
          entityId: groupId,
          sessionId,
          details: { courseId, sectionIds, from: change.previousFacultyIds, to: facultyId, toName: teacher.name },
        });
        return {
          classGroupId: groupId,
          // DRAFT entries of the groups merged into this one are dropped (the combined class is placed afresh)
          droppedDraftEntries,
          overWeeklyLimit: await overLimit(tx, sessionId, facultyId),
        };
      }, TX_OPTIONS)
    );
    revalidatePath(ASSIGNMENT_PATH);
    return { success: true, data: result };
  } catch (error) {
    return failFrom(error, "Failed to create the combined class");
  }
}

export async function updateCombinedClass(
  input: UpdateCombinedClassInput
): Promise<ActionResult<{ classGroupId: number; isCombined: boolean; droppedDraftEntries: number }>> {
  const grant = await requirePermission("combinedClass.manage");
  if (!grant.ok) return { success: false, error: grant.error, code: grant.code };
  const parsed = updateCombinedClassSchema.safeParse(input);
  if (!parsed.success) return { success: false, error: parsed.error.errors[0].message, code: "VALIDATION" };
  const { classGroupId, sectionIds } = parsed.data;

  try {
    const result = await withRetry(() =>
      prisma.$transaction(async (tx) => {
        const group = await tx.classGroup.findUnique({
          where: { id: classGroupId },
          select: { id: true, courseId: true, sessionId: true },
        });
        if (!group) throw new SetupError("NOT_FOUND", "Class not found");
        const course = await loadCourse(tx, group.courseId);
        const current = await groupSectionIds(tx, classGroupId);
        const added = sectionIds.filter((s) => !current.includes(s));
        const removed = current.filter((s) => !sectionIds.includes(s));
        if (added.length === 0 && removed.length === 0) throw new SetupError("VALIDATION", "No sections were changed");

        const sections = await loadSectionsFor(tx, course, sectionIds);
        await lockSections(tx, [...current, ...added]);

        const keys = current.map((s) => activeKey(group.courseId, s, group.sessionId));
        const teacherRow = await tx.assignedCourse.findFirst({
          where: { activeKey: { in: keys }, sectionId: { in: sectionIds } },
          select: { facultyId: true },
        });
        if (added.length > 0 && !teacherRow) {
          throw new SetupError("PRECONDITION", "Assign a teacher to this class before adding sections");
        }

        // Removed sections become normal classes and keep their current teacher
        for (const sectionId of removed) {
          await tx.classGroupSection.deleteMany({ where: { classGroupId, sectionId } });
          const ownGroup = await ensureGroup(tx, group.courseId, sectionId, group.sessionId);
          await tx.assignedCourse.updateMany({
            where: { activeKey: activeKey(group.courseId, sectionId, group.sessionId) },
            data: { classGroupId: ownGroup },
          });
        }

        let droppedDraftEntries = 0;
        if (added.length > 0 && teacherRow) {
          droppedDraftEntries = await absorbSections(tx, {
            targetGroupId: classGroupId,
            courseId: group.courseId,
            sessionId: group.sessionId,
            sectionIds: added,
            allowed: sectionIds,
          });
          await assignToGroup(tx, {
            groupId: classGroupId,
            sessionId: group.sessionId,
            course,
            sectionIds,
            facultyId: teacherRow.facultyId,
          });
        }

        const isCombined = sectionIds.length >= 2;
        await tx.classGroup.update({
          where: { id: classGroupId },
          data: { isCombined, name: isCombined ? combinedName(course.name, sections.map((s) => s.name)) : null },
        });
        await writeAudit(tx, {
          actorId: grant.userId,
          action: AUDIT_ACTIONS.COMBINED_CLASS_CHANGED,
          entityType: "ClassGroup",
          entityId: classGroupId,
          sessionId: group.sessionId,
          details: { courseId: group.courseId, sectionIds, added, removed },
        });
        return { classGroupId, isCombined, droppedDraftEntries };
      }, TX_OPTIONS)
    );
    revalidatePath(ASSIGNMENT_PATH);
    return { success: true, data: result };
  } catch (error) {
    return failFrom(error, "Failed to update the combined class");
  }
}

// ============================================
// updateAcademicSettings — permission: settings.edit (FR-044)
// setCourseScheduleTarget — permission: courseTargets.edit (FR-057; ADMIN and STAFF)
// ============================================

export async function updateAcademicSettings(
  input: AcademicSettingsInput
): Promise<ActionResult<{ maxTeacherPeriodsPerWeek: number; maxTeacherPeriodsPerDay: number }>> {
  const grant = await requirePermission("settings.edit");
  if (!grant.ok) return { success: false, error: grant.error, code: grant.code };
  const parsed = academicSettingsSchema.safeParse(input);
  if (!parsed.success) return { success: false, error: parsed.error.errors[0].message, code: "VALIDATION" };

  try {
    const row = await prisma.academicSettings.upsert({
      where: { id: 1 },
      create: { id: 1, ...parsed.data },
      update: parsed.data,
    });
    revalidatePath(ASSIGNMENT_PATH);
    return {
      success: true,
      data: { maxTeacherPeriodsPerWeek: row.maxTeacherPeriodsPerWeek, maxTeacherPeriodsPerDay: row.maxTeacherPeriodsPerDay },
    };
  } catch (error) {
    return failFrom(error, "Failed to save the settings");
  }
}

export async function setCourseScheduleTarget(
  input: CourseScheduleTargetInput
): Promise<ActionResult<{ courseId: number; weeklyPeriods: number | null; needsConsecutivePeriods: boolean }>> {
  const grant = await requirePermission("courseTargets.edit");
  if (!grant.ok) return { success: false, error: grant.error, code: grant.code };
  const parsed = courseScheduleTargetSchema.safeParse(input);
  if (!parsed.success) return { success: false, error: parsed.error.errors[0].message, code: "VALIDATION" };
  const { courseId, weeklyPeriods, needsConsecutivePeriods } = parsed.data;

  try {
    const existing = await prisma.course.findUnique({ where: { id: courseId }, select: { id: true } });
    if (!existing) return { success: false, error: "Course not found", code: "NOT_FOUND" };
    await prisma.course.update({ where: { id: courseId }, data: { weeklyPeriods, needsConsecutivePeriods } });
    revalidatePath(ASSIGNMENT_PATH);
    return { success: true, data: { courseId, weeklyPeriods, needsConsecutivePeriods } };
  } catch (error) {
    return failFrom(error, "Failed to save the course target");
  }
}
