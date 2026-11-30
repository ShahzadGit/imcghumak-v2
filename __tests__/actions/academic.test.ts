// ============================================
// T090 [US1]: Integration tests — lookup data CRUD actions
// Programs, Disciplines, Courses (+CourseDiscipline), Sections, Sessions
// ============================================

import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { signInAs, signOutUser } from "../helpers/auth";
import {
  TAG,
  cleanupTag,
  createDiscipline,
  createProgram,
  createUser,
  tagged,
} from "../helpers/factories";
import {
  createProgram as createProgramAction,
  updateProgram,
  toggleProgramActive,
} from "@/app/(dashboard)/dashboard/admin/academic/programs/actions";
import {
  createDiscipline as createDisciplineAction,
  updateDiscipline,
  toggleDisciplineActive,
  linkDiscipline,
  unlinkDiscipline,
  updateElectiveLimits,
} from "@/app/(dashboard)/dashboard/admin/academic/disciplines/actions";
import {
  createCourse as createCourseAction,
  updateCourse,
  toggleCourseActive,
  manageCourseDisciplines,
} from "@/app/(dashboard)/dashboard/admin/academic/courses/actions";
import {
  createSection,
  updateSection,
  toggleSectionActive,
} from "@/app/(dashboard)/dashboard/admin/academic/sections/actions";
import {
  createSession as createSessionAction,
  updateSession,
  toggleSessionActive,
} from "@/app/(dashboard)/dashboard/admin/academic/sessions/actions";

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

describe("authorization", () => {
  it("rejects unauthenticated callers", async () => {
    signOutUser();
    const r = await createDisciplineAction({ name: tagged("NoAuth"), code: `${TAG}NA` });
    expect(r).toEqual({ success: false, error: "Unauthorized: Please sign in" });
  });

  it("rejects STAFF for academic lookup management (ADMIN only)", async () => {
    signInAs(staff);
    const r = await createDisciplineAction({ name: tagged("Staff"), code: `${TAG}ST` });
    expect(r).toEqual({ success: false, error: "Forbidden: Admin access required" });
  });
});

describe("Programs", () => {
  it("creates a program with auto-generated Roman numeral levels", async () => {
    const r = await createProgramAction({
      name: tagged("Prog A"),
      code: `${TAG.toLowerCase()}pa`,
      academicType: "SEMESTER",
      durationYears: 2,
      totalLevels: 4,
      maxApplicationsPerStudent: 3,
    });
    expect(r.success).toBe(true);
    if (!r.success) return;
    expect(r.data.levelsCreated).toBe(4);

    const program = await prisma.program.findUniqueOrThrow({
      where: { id: r.data.id },
      include: { levels: { orderBy: { levelNumber: "asc" } } },
    });
    expect(program.code).toBe(`${TAG}PA`); // uppercased
    expect(program.levels.map((l) => l.label)).toEqual(["I", "II", "III", "IV"]);
  });

  it("rejects duplicate name and duplicate code", async () => {
    const existing = await createProgram();
    const dupName = await createProgramAction({
      name: existing.name,
      code: `${TAG}ZZ1`,
      academicType: "ANNUAL",
      durationYears: 2,
      totalLevels: 2,
      maxApplicationsPerStudent: 3,
    });
    expect(dupName).toEqual({ success: false, error: "A program with this name already exists" });

    const dupCode = await createProgramAction({
      name: tagged("Unique Name"),
      code: existing.code,
      academicType: "ANNUAL",
      durationYears: 2,
      totalLevels: 2,
      maxApplicationsPerStudent: 3,
    });
    expect(dupCode).toEqual({ success: false, error: "A program with this code already exists" });
  });

  it("updates maxApplicationsPerStudent and toggles active state", async () => {
    const program = await createProgram();
    const upd = await updateProgram({ id: program.id, maxApplicationsPerStudent: 5 });
    expect(upd.success).toBe(true);
    expect((await prisma.program.findUniqueOrThrow({ where: { id: program.id } })).maxApplicationsPerStudent).toBe(5);

    const off = await toggleProgramActive({ id: program.id });
    expect(off).toEqual({ success: true, data: { id: program.id, isActive: false } });
    const on = await toggleProgramActive({ id: program.id });
    expect(on).toEqual({ success: true, data: { id: program.id, isActive: true } });
  });

  it("returns not-found for unknown program", async () => {
    expect(await updateProgram({ id: 2_000_000_000, name: "Nope" })).toEqual({
      success: false,
      error: "Program not found",
    });
  });

  it("returns the first Zod error message for invalid input", async () => {
    const r = await createProgramAction({
      name: "X",
      code: "X",
      academicType: "ANNUAL",
      durationYears: 2,
      totalLevels: 2,
      maxApplicationsPerStudent: 3,
    });
    expect(r).toEqual({ success: false, error: "Program name must be at least 2 characters" });
  });
});

describe("Disciplines + Program links", () => {
  it("creates, updates, and deactivates a discipline", async () => {
    const r = await createDisciplineAction({ name: tagged("Disc A"), code: `${TAG.toLowerCase()}da` });
    expect(r.success).toBe(true);
    if (!r.success) return;
    expect((await prisma.discipline.findUniqueOrThrow({ where: { id: r.data.id } })).code).toBe(`${TAG}DA`);

    expect((await updateDiscipline({ id: r.data.id, name: tagged("Disc A2") })).success).toBe(true);
    const t = await toggleDisciplineActive({ id: r.data.id });
    expect(t).toEqual({ success: true, data: { id: r.data.id, isActive: false } });
  });

  it("rejects duplicate discipline code", async () => {
    const d = await createDiscipline();
    expect(await createDisciplineAction({ name: tagged("Other"), code: d.code })).toEqual({
      success: false,
      error: "A discipline with this code already exists",
    });
  });

  it("links a discipline with elective limits, prevents duplicates, updates limits, unlinks", async () => {
    const program = await createProgram();
    const discipline = await createDiscipline();

    const link = await linkDiscipline({ programId: program.id, disciplineId: discipline.id, minElectives: 1, maxElectives: 2 });
    expect(link.success).toBe(true);
    if (!link.success) return;

    const dup = await linkDiscipline({ programId: program.id, disciplineId: discipline.id, minElectives: 0, maxElectives: 0 });
    expect(dup).toEqual({ success: false, error: "This discipline is already linked to this program" });

    expect((await updateElectiveLimits({ id: link.data.id, minElectives: 2, maxElectives: 3 })).success).toBe(true);
    const pd = await prisma.programDiscipline.findUniqueOrThrow({ where: { id: link.data.id } });
    expect([pd.minElectives, pd.maxElectives]).toEqual([2, 3]);

    // max < existing min (only max supplied) is rejected by the action's merged check
    expect(await updateElectiveLimits({ id: link.data.id, maxElectives: 1 })).toEqual({
      success: false,
      error: "Maximum electives must be >= minimum electives",
    });

    expect(await unlinkDiscipline({ id: link.data.id })).toEqual({ success: true, data: undefined });
    expect(await prisma.programDiscipline.findUnique({ where: { id: link.data.id } })).toBeNull();
  });

  it("rejects linking to a non-existent program", async () => {
    const discipline = await createDiscipline();
    expect(
      await linkDiscipline({ programId: 2_000_000_000, disciplineId: discipline.id, minElectives: 0, maxElectives: 0 })
    ).toEqual({ success: false, error: "Program not found" });
  });
});

describe("Courses + CourseDiscipline", () => {
  it("creates a course linked to multiple disciplines", async () => {
    const program = await createProgram();
    const [d1, d2] = [await createDiscipline(), await createDiscipline()];
    const r = await createCourseAction({
      name: tagged("Physics"),
      code: `${TAG.toLowerCase()}phy`,
      programId: program.id,
      programLevelId: program.levels[0].id,
      isCompulsory: false,
      creditHours: 3,
      disciplineIds: [d1.id, d2.id],
    });
    expect(r.success).toBe(true);
    if (!r.success) return;
    expect(r.data.disciplineLinks).toBe(2);
    const links = await prisma.courseDiscipline.findMany({ where: { courseId: r.data.id } });
    expect(links.map((l) => l.disciplineId).sort()).toEqual([d1.id, d2.id].sort());
  });

  it("rejects a program level that belongs to a different program (referential integrity)", async () => {
    const [p1, p2] = [await createProgram(), await createProgram()];
    const d = await createDiscipline();
    const r = await createCourseAction({
      name: tagged("Mismatch"),
      code: `${TAG}MM`,
      programId: p1.id,
      programLevelId: p2.levels[0].id,
      isCompulsory: true,
      disciplineIds: [d.id],
    });
    expect(r).toEqual({ success: false, error: "Invalid program level for this program" });
  });

  it("replaces discipline links atomically, updates and deactivates course", async () => {
    const program = await createProgram();
    const [d1, d2, d3] = [await createDiscipline(), await createDiscipline(), await createDiscipline()];
    const created = await createCourseAction({
      name: tagged("Chem"),
      code: `${TAG}CHM`,
      programId: program.id,
      programLevelId: program.levels[0].id,
      isCompulsory: false,
      disciplineIds: [d1.id, d2.id],
    });
    if (!created.success) throw new Error(created.error);
    const courseId = created.data.id;

    expect(await manageCourseDisciplines({ courseId, disciplineIds: [d3.id] })).toEqual({
      success: true,
      data: { disciplineLinks: 1 },
    });
    const links = await prisma.courseDiscipline.findMany({ where: { courseId } });
    expect(links.map((l) => l.disciplineId)).toEqual([d3.id]);

    expect((await updateCourse({ id: courseId, isCompulsory: true })).success).toBe(true);
    expect(await toggleCourseActive({ id: courseId })).toEqual({ success: true, data: { id: courseId, isActive: false } });
  });

  it("rejects duplicate course code", async () => {
    const program = await createProgram();
    const d = await createDiscipline();
    const input = {
      name: tagged("Bio"),
      code: `${TAG}BIO`,
      programId: program.id,
      programLevelId: program.levels[0].id,
      isCompulsory: true,
      disciplineIds: [d.id],
    };
    expect((await createCourseAction(input)).success).toBe(true);
    expect(await createCourseAction(input)).toEqual({ success: false, error: "A course with this code already exists" });
  });

  it("database enforces Restrict: a program with courses cannot be deleted", async () => {
    const program = await createProgram();
    const d = await createDiscipline();
    const r = await createCourseAction({
      name: tagged("Restrict"),
      code: `${TAG}RST`,
      programId: program.id,
      programLevelId: program.levels[0].id,
      isCompulsory: true,
      disciplineIds: [d.id],
    });
    expect(r.success).toBe(true);
    await expect(prisma.program.delete({ where: { id: program.id } })).rejects.toThrow();
  });
});

describe("Sections", () => {
  it("creates a section, rejects a name used anywhere (004 FR-020), updates and deactivates", async () => {
    const program = await createProgram();
    const d = await createDiscipline();
    const name = `${TAG.slice(0, 7)}A`;
    const input = { programLevelId: program.levels[0].id, disciplineId: d.id, name };
    const taken = {
      success: false,
      error: "A section with this name already exists (section names are unique across the institution)",
    };

    const r = await createSection(input);
    expect(r.success).toBe(true);
    if (!r.success) return;

    expect(await createSection(input)).toEqual(taken);
    // Names are global: a different level is refused too
    expect(await createSection({ ...input, programLevelId: program.levels[1].id })).toEqual(taken);

    const other = await createSection({ ...input, name: `${TAG.slice(0, 7)}C` });
    expect(other.success).toBe(true);
    if (!other.success) return;
    expect(await updateSection({ id: other.data.id, name })).toEqual(taken);

    expect((await updateSection({ id: r.data.id, name: `${TAG.slice(0, 7)}B` })).success).toBe(true);
    expect(await toggleSectionActive({ id: r.data.id })).toEqual({ success: true, data: { id: r.data.id, isActive: false } });
  });

  it("rejects unknown program level", async () => {
    const d = await createDiscipline();
    expect(await createSection({ programLevelId: 2_000_000_000, disciplineId: d.id, name: "A" })).toEqual({
      success: false,
      error: "Program level not found",
    });
  });
});

describe("Sessions", () => {
  it("creates, rejects duplicate name, validates merged dates on update, toggles active", async () => {
    const name = tagged("2030-2031");
    const r = await createSessionAction({
      name,
      startDate: new Date("2030-09-01"),
      endDate: new Date("2031-06-30"),
      isActive: false,
    });
    expect(r.success).toBe(true);
    if (!r.success) return;

    expect(
      await createSessionAction({ name, startDate: new Date("2030-09-01"), endDate: new Date("2031-06-30"), isActive: false })
    ).toEqual({ success: false, error: "A session with this name already exists" });

    // Only endDate supplied, earlier than stored startDate → action-level check
    expect(await updateSession({ id: r.data.id, endDate: new Date("2030-01-01") })).toEqual({
      success: false,
      error: "End date must be after start date",
    });

    expect(await toggleSessionActive({ id: r.data.id, isActive: true })).toEqual({
      success: true,
      data: { id: r.data.id, isActive: true },
    });
  });
});
