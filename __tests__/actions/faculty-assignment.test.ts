// ============================================
// 004-academic-setup T051: teacher assignment and combined classes (US5)
// FR-040–FR-045; guards FR-002/FR-003 (edits ADMIN only, STAFF read-only)
// ============================================

import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { signInAs, signOutUser } from "../helpers/auth";
import {
  TAG,
  cleanupTag,
  createDiscipline,
  createFaculty,
  createUser,
  linkProgramDiscipline,
  makeEnrolledIntake,
  makeSection,
} from "../helpers/factories";
import {
  assignTeacher,
  createCombinedClass,
  getAssignmentGrid,
  getAssignmentHistory,
  setCourseScheduleTarget,
  unassignTeacher,
  updateAcademicSettings,
  updateCombinedClass,
} from "@/app/(dashboard)/dashboard/admin/academic-setup/faculty-assignment/actions";

let admin: Awaited<ReturnType<typeof createUser>>;
let staff: Awaited<ReturnType<typeof createUser>>;

beforeAll(async () => {
  admin = await createUser("ADMIN", "admin");
  staff = await createUser("STAFF", "staff");
});
beforeEach(() => signInAs(admin));
afterAll(async () => {
  await cleanupTag();
});

let n = 0;
const sectionName = () => `${TAG}-FA${++n}`;

/**
 * Sections A and B (2 students each) in one level/discipline, plus an empty section C.
 * Students alternate elective 0 (the "Statistics" course) and elective 1.
 */
async function setup() {
  const intake = await makeEnrolledIntake({ students: 4, electiveMix: [[0], [1]] });
  const make = () =>
    makeSection({ programLevelId: intake.level.id, disciplineId: intake.discipline.id, name: sectionName() });
  const secA = await make();
  const secB = await make();
  const secC = await make();
  const placement = [secA, secA, secB, secB];
  for (let i = 0; i < intake.members.length; i++) {
    await prisma.studentEnrollment.update({
      where: { id: intake.members[i].enrollment.id },
      data: { sectionId: placement[i].id },
    });
  }
  return {
    intake,
    secA,
    secB,
    secC,
    sessionId: intake.session.id,
    compulsory: intake.compulsory,
    stats: intake.electives[0],
    gridKey: { sessionId: intake.session.id, programLevelId: intake.level.id },
  };
}

async function grid(key: { sessionId: number; programLevelId: number }) {
  const r = await getAssignmentGrid(key);
  if (!r.success) throw new Error(r.error);
  return r.data;
}

async function activeRows(courseId: number, sectionId: number, sessionId: number) {
  return prisma.assignedCourse.findMany({ where: { courseId, sectionId, sessionId, status: "ACTIVE" } });
}

describe("access control (FR-002, FR-003)", () => {
  it("lets STAFF read the grid and history but refuses every edit", async () => {
    const fx = await setup();
    const { faculty } = await createFaculty();
    signInAs(staff);
    expect((await getAssignmentGrid(fx.gridKey)).success).toBe(true);
    expect(
      (await getAssignmentHistory({ sessionId: fx.sessionId, courseId: fx.compulsory.id, sectionId: fx.secA.id })).success
    ).toBe(true);
    const assign = { sessionId: fx.sessionId, courseId: fx.compulsory.id, sectionId: fx.secA.id, facultyId: faculty.id };
    expect(await assignTeacher(assign)).toMatchObject({ success: false, code: "FORBIDDEN" });
    expect(await unassignTeacher({ classGroupId: 1 })).toMatchObject({ success: false, code: "FORBIDDEN" });
    expect(
      await createCombinedClass({
        sessionId: fx.sessionId,
        courseId: fx.stats.id,
        sectionIds: [fx.secA.id, fx.secB.id],
        facultyId: faculty.id,
      })
    ).toMatchObject({ success: false, code: "FORBIDDEN" });
    expect(await updateCombinedClass({ classGroupId: 1, sectionIds: [fx.secA.id] })).toMatchObject({
      success: false,
      code: "FORBIDDEN",
    });
    expect(
      await updateAcademicSettings({ maxTeacherPeriodsPerWeek: 30, maxTeacherPeriodsPerDay: 6 })
    ).toMatchObject({ success: false, code: "FORBIDDEN" });
    // Course targets are shared with STAFF (FR-057)
    expect(
      (await setCourseScheduleTarget({ courseId: fx.compulsory.id, weeklyPeriods: 5, needsConsecutivePeriods: false }))
        .success
    ).toBe(true);
  });

  it("refuses FACULTY and signed-out users", async () => {
    const fx = await setup();
    signInAs(await createUser("FACULTY", "faculty"));
    expect(await getAssignmentGrid(fx.gridKey)).toMatchObject({ success: false, code: "FORBIDDEN" });
    signOutUser();
    expect(await getAssignmentGrid(fx.gridKey)).toMatchObject({ success: false, code: "UNAUTHORIZED" });
  });
});

describe("assignTeacher (FR-040–FR-042)", () => {
  it("creates a single-section group and keeps X → Y → X history", async () => {
    const fx = await setup();
    const x = await createFaculty({ label: "teacher-x" });
    const y = await createFaculty({ label: "teacher-y" });
    const base = { sessionId: fx.sessionId, courseId: fx.compulsory.id, sectionId: fx.secA.id };

    const first = await assignTeacher({ ...base, facultyId: x.faculty.id });
    expect(first).toMatchObject({ success: true, data: { previousTeacher: null } });
    if (!first.success) return;
    const group = await prisma.classGroup.findUniqueOrThrow({
      where: { id: first.data.classGroupId },
      include: { sections: true },
    });
    expect(group.isCombined).toBe(false);
    expect(group.sections.map((s) => s.sectionId)).toEqual([fx.secA.id]);

    const second = await assignTeacher({ ...base, facultyId: y.faculty.id });
    expect(second).toMatchObject({ success: true, data: { previousTeacher: x.user.name, classGroupId: group.id } });
    // Back to X is allowed (the old unique is gone)
    expect((await assignTeacher({ ...base, facultyId: x.faculty.id })).success).toBe(true);

    const history = await getAssignmentHistory(base);
    if (!history.success) throw new Error(history.error);
    expect(history.data.map((h) => [h.teacher, h.status])).toEqual([
      [x.user.name, "ACTIVE"],
      [y.user.name, "TRANSFERRED"],
      [x.user.name, "TRANSFERRED"],
    ]);
    expect(history.data.slice(1).every((h) => h.unassignedAt !== null)).toBe(true);
    expect(await activeRows(fx.compulsory.id, fx.secA.id, fx.sessionId)).toHaveLength(1);

    const audits = await prisma.auditLog.count({
      where: { action: "ASSIGNMENT_CHANGED", entityType: "ClassGroup", entityId: String(group.id) },
    });
    expect(audits).toBe(3);
  });

  it("leaves exactly one ACTIVE teacher when two assignments race", async () => {
    const fx = await setup();
    const x = await createFaculty();
    const y = await createFaculty();
    const base = { sessionId: fx.sessionId, courseId: fx.compulsory.id, sectionId: fx.secB.id };
    const results = await Promise.all([
      assignTeacher({ ...base, facultyId: x.faculty.id }),
      assignTeacher({ ...base, facultyId: y.faculty.id }),
    ]);
    expect(results.every((r) => r.success)).toBe(true);
    expect(await activeRows(fx.compulsory.id, fx.secB.id, fx.sessionId)).toHaveLength(1);
    expect(await prisma.classGroupSection.count({ where: { courseId: fx.compulsory.id, sectionId: fx.secB.id } })).toBe(1);
  });

  it("refuses a deactivated teacher and flags their existing classes (FR-045)", async () => {
    const fx = await setup();
    const t = await createFaculty();
    const base = { sessionId: fx.sessionId, courseId: fx.compulsory.id, sectionId: fx.secA.id };
    expect((await assignTeacher({ ...base, facultyId: t.faculty.id })).success).toBe(true);
    await prisma.user.update({ where: { id: t.user.id }, data: { isActive: false } });

    expect(await assignTeacher({ ...base, sectionId: fx.secB.id, facultyId: t.faculty.id })).toMatchObject({
      success: false,
      code: "VALIDATION",
    });
    const g = await grid(fx.gridKey);
    expect(g.cells[`${fx.secA.id}:${fx.compulsory.id}`].teacher).toMatchObject({ facultyId: t.faculty.id, flagged: true });
    expect(g.faculty.some((f) => f.facultyId === t.faculty.id)).toBe(false);
  });

  it("refuses a section that does not take the course", async () => {
    const fx = await setup();
    const t = await createFaculty();
    const other = await createDiscipline();
    await linkProgramDiscipline(fx.intake.program.id, other.id, 1, 2);
    const foreign = await makeSection({ programLevelId: fx.intake.level.id, disciplineId: other.id, name: sectionName() });
    expect(
      await assignTeacher({ sessionId: fx.sessionId, courseId: fx.stats.id, sectionId: foreign.id, facultyId: t.faculty.id })
    ).toMatchObject({ success: false, code: "VALIDATION" });
  });

  it("warns over the weekly limit but still saves (FR-044)", async () => {
    const fx = await setup();
    const t = await createFaculty();
    await prisma.course.update({ where: { id: fx.compulsory.id }, data: { weeklyPeriods: 20 } });
    await prisma.course.update({ where: { id: fx.stats.id }, data: { weeklyPeriods: 15 } });
    const base = { sessionId: fx.sessionId, sectionId: fx.secA.id, facultyId: t.faculty.id };
    const settings = await prisma.academicSettings.findUnique({ where: { id: 1 } });
    const limit = settings?.maxTeacherPeriodsPerWeek ?? 30;
    expect(limit).toBeLessThan(35);

    expect(await assignTeacher({ ...base, courseId: fx.compulsory.id })).toMatchObject({
      success: true,
      data: { overWeeklyLimit: false },
    });
    expect(await assignTeacher({ ...base, courseId: fx.stats.id })).toMatchObject({
      success: true,
      data: { overWeeklyLimit: true },
    });
    expect(await activeRows(fx.stats.id, fx.secA.id, fx.sessionId)).toHaveLength(1);
    const load = (await grid(fx.gridKey)).load.find((l) => l.facultyId === t.faculty.id);
    expect(load).toMatchObject({ plannedPeriods: 35, overWeeklyLimit: true });
  });
});

describe("unassignTeacher", () => {
  it("makes the ACTIVE row INACTIVE and then reports no teacher", async () => {
    const fx = await setup();
    const t = await createFaculty();
    const r = await assignTeacher({
      sessionId: fx.sessionId,
      courseId: fx.compulsory.id,
      sectionId: fx.secA.id,
      facultyId: t.faculty.id,
    });
    if (!r.success) throw new Error(r.error);
    expect(await unassignTeacher({ classGroupId: r.data.classGroupId, reason: "On leave" })).toMatchObject({
      success: true,
      data: { unassigned: 1 },
    });
    const rows = await prisma.assignedCourse.findMany({ where: { classGroupId: r.data.classGroupId } });
    expect(rows.map((row) => [row.status, row.activeKey])).toEqual([["INACTIVE", null]]);
    expect(await unassignTeacher({ classGroupId: r.data.classGroupId })).toMatchObject({
      success: false,
      code: "NOT_FOUND",
    });
  });
});

describe("combined classes (FR-043)", () => {
  it("validates section count, level and course", async () => {
    const fx = await setup();
    const t = await createFaculty();
    const base = { sessionId: fx.sessionId, courseId: fx.stats.id, facultyId: t.faculty.id };
    expect(await createCombinedClass({ ...base, sectionIds: [fx.secA.id] })).toMatchObject({
      success: false,
      code: "VALIDATION",
    });
    const otherLevel = await makeSection({
      programLevelId: fx.intake.program.levels[1].id,
      disciplineId: fx.intake.discipline.id,
      name: sectionName(),
    });
    expect(await createCombinedClass({ ...base, sectionIds: [fx.secA.id, otherLevel.id] })).toMatchObject({
      success: false,
      code: "VALIDATION",
    });
    const other = await createDiscipline();
    await linkProgramDiscipline(fx.intake.program.id, other.id, 1, 2);
    const foreign = await makeSection({ programLevelId: fx.intake.level.id, disciplineId: other.id, name: sectionName() });
    expect(await createCombinedClass({ ...base, sectionIds: [fx.secA.id, foreign.id] })).toMatchObject({
      success: false,
      code: "VALIDATION",
    });
  });

  it("merges single groups, gives every section the teacher and counts load once", async () => {
    const fx = await setup();
    const y = await createFaculty({ label: "teacher-y" });
    const z = await createFaculty({ label: "teacher-z" });
    await prisma.course.update({ where: { id: fx.stats.id }, data: { weeklyPeriods: 6 } });
    // A already has its own Statistics class with Y
    const single = await assignTeacher({
      sessionId: fx.sessionId,
      courseId: fx.stats.id,
      sectionId: fx.secA.id,
      facultyId: y.faculty.id,
    });
    if (!single.success) throw new Error(single.error);

    const combined = await createCombinedClass({
      sessionId: fx.sessionId,
      courseId: fx.stats.id,
      sectionIds: [fx.secA.id, fx.secB.id],
      facultyId: z.faculty.id,
    });
    expect(combined).toMatchObject({ success: true, data: { droppedDraftEntries: 0 } });
    if (!combined.success) return;
    // The existing group is reused and becomes combined
    expect(combined.data.classGroupId).toBe(single.data.classGroupId);
    expect(await prisma.classGroup.count({ where: { courseId: fx.stats.id, sessionId: fx.sessionId } })).toBe(1);

    const g = await grid(fx.gridKey);
    const cellA = g.cells[`${fx.secA.id}:${fx.stats.id}`];
    const cellB = g.cells[`${fx.secB.id}:${fx.stats.id}`];
    expect(cellA).toMatchObject({ isCombined: true, combinedWith: [fx.secB.name], teacher: { facultyId: z.faculty.id } });
    expect(cellB).toMatchObject({ isCombined: true, combinedWith: [fx.secA.name], teacher: { facultyId: z.faculty.id } });
    // Elective: one Statistics student in each section
    expect(cellA.studentCount).toBe(2);
    expect(g.load.find((l) => l.facultyId === z.faculty.id)?.plannedPeriods).toBe(6);
    // Y was transferred off section A
    expect(
      await prisma.assignedCourse.findFirst({ where: { facultyId: y.faculty.id, sectionId: fx.secA.id } })
    ).toMatchObject({ status: "TRANSFERRED" });
  });

  it("refuses a section already combined elsewhere, and reverts to a normal class at one section", async () => {
    const fx = await setup();
    const z = await createFaculty();
    const w = await createFaculty();
    const created = await createCombinedClass({
      sessionId: fx.sessionId,
      courseId: fx.stats.id,
      sectionIds: [fx.secA.id, fx.secB.id],
      facultyId: z.faculty.id,
    });
    if (!created.success) throw new Error(created.error);
    // B + C would pull B out of the A + B class
    expect(
      await createCombinedClass({
        sessionId: fx.sessionId,
        courseId: fx.stats.id,
        sectionIds: [fx.secB.id, fx.secC.id],
        facultyId: w.faculty.id,
      })
    ).toMatchObject({ success: false, code: "CONFLICT" });

    // Add C, then shrink back to A only
    expect(
      await updateCombinedClass({ classGroupId: created.data.classGroupId, sectionIds: [fx.secA.id, fx.secB.id, fx.secC.id] })
    ).toMatchObject({ success: true, data: { isCombined: true } });
    expect(await activeRows(fx.stats.id, fx.secC.id, fx.sessionId)).toMatchObject([{ facultyId: z.faculty.id }]);

    expect(
      await updateCombinedClass({ classGroupId: created.data.classGroupId, sectionIds: [fx.secA.id] })
    ).toMatchObject({ success: true, data: { isCombined: false } });
    const group = await prisma.classGroup.findUniqueOrThrow({
      where: { id: created.data.classGroupId },
      include: { sections: true },
    });
    expect(group).toMatchObject({ isCombined: false, name: null });
    expect(group.sections.map((s) => s.sectionId)).toEqual([fx.secA.id]);
    // B became its own class and kept its teacher
    const bMembership = await prisma.classGroupSection.findUniqueOrThrow({
      where: {
        courseId_sectionId_sessionId: { courseId: fx.stats.id, sectionId: fx.secB.id, sessionId: fx.sessionId },
      },
    });
    expect(bMembership.classGroupId).not.toBe(group.id);
    expect(await activeRows(fx.stats.id, fx.secB.id, fx.sessionId)).toMatchObject([
      { facultyId: z.faculty.id, classGroupId: bMembership.classGroupId },
    ]);
  });
});

describe("settings (FR-044)", () => {
  it("saves limits for ADMIN and rejects a day limit above the week limit", async () => {
    const before = await prisma.academicSettings.findUnique({ where: { id: 1 } });
    try {
      expect(await updateAcademicSettings({ maxTeacherPeriodsPerWeek: 5, maxTeacherPeriodsPerDay: 6 })).toMatchObject({
        success: false,
        code: "VALIDATION",
      });
      expect(await updateAcademicSettings({ maxTeacherPeriodsPerWeek: 28, maxTeacherPeriodsPerDay: 5 })).toMatchObject({
        success: true,
        data: { maxTeacherPeriodsPerWeek: 28, maxTeacherPeriodsPerDay: 5 },
      });
    } finally {
      await prisma.academicSettings.upsert({
        where: { id: 1 },
        create: { id: 1 },
        update: {
          maxTeacherPeriodsPerWeek: before?.maxTeacherPeriodsPerWeek ?? 30,
          maxTeacherPeriodsPerDay: before?.maxTeacherPeriodsPerDay ?? 6,
        },
      });
    }
  });
});
