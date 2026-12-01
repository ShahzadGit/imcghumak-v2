// ============================================
// 004-academic-setup T064 (updated for P3b): timetable save, publish, discard, views (US7)
// FR-053–FR-055, FR-059, FR-062, SC-005; ADR-0003. Saves go through the master grid (saveMasterGrid); the
// helper below saves one section's classes and keeps the rest of the grid, like the P3 section save did.
// ============================================

import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { signInAs } from "../helpers/auth";
import {
  cleanupTag,
  createFaculty,
  createUser,
  makeClassGroup,
  makeEnrolledIntake,
  makePeriodSet,
  makeRoom,
  makeSection,
  makeShiftFor,
} from "../helpers/factories";
import {
  discardSectionChanges,
  getMasterGrid,
  getTeacherView,
  previewPublishSections,
  publishSections,
  saveMasterGrid,
  type GridPlacementInput,
} from "@/app/(dashboard)/dashboard/admin/schedule/timetable/actions";
import type { DayName } from "@/lib/timetable/clash-engine";
import { assignTeacher } from "@/app/(dashboard)/dashboard/admin/academic-setup/faculty-assignment/actions";

let staff: Awaited<ReturnType<typeof createUser>>;
let admin: Awaited<ReturnType<typeof createUser>>;

beforeAll(async () => {
  staff = await createUser("STAFF", "staff");
  admin = await createUser("ADMIN", "admin");
});
beforeEach(() => signInAs(staff));
afterAll(async () => {
  await cleanupTag();
});

/**
 * Sections A and B (2 students each; students alternate elective 0 / elective 1), one period set
 * [P1 08:00–08:45, P2 08:45–09:30, Break, P3 10:00–10:45] on both, teachers X and Y, two rooms.
 * Compulsory course: A taught by X, B taught by `bTeacher` (X by default, so A and B share a teacher).
 */
async function world(opts: { bTeacher?: "X" | "Y" } = {}) {
  const intake = await makeEnrolledIntake({ students: 4, electiveMix: [[0], [1]] });
  const sessionId = intake.session.id;
  const level = intake.level.id;
  const secA = await makeSection({ programLevelId: level, disciplineId: intake.discipline.id });
  const secB = await makeSection({ programLevelId: level, disciplineId: intake.discipline.id });
  const placement = [secA, secA, secB, secB];
  for (let i = 0; i < intake.members.length; i++) {
    await prisma.studentEnrollment.update({ where: { id: intake.members[i].enrollment.id }, data: { sectionId: placement[i].id } });
  }
  const set = await makePeriodSet();
  const shift = await makeShiftFor({ sessionId, periodSetId: set.id, sectionIds: [secA.id, secB.id] });
  const X = await createFaculty({ label: "teacher-x" });
  const Y = await createFaculty({ label: "teacher-y" });
  const compA = await makeClassGroup({ courseId: intake.compulsory.id, programLevelId: level, sessionId, sectionIds: [secA.id], facultyId: X.faculty.id });
  const compB = await makeClassGroup({
    courseId: intake.compulsory.id,
    programLevelId: level,
    sessionId,
    sectionIds: [secB.id],
    facultyId: (opts.bTeacher === "Y" ? Y : X).faculty.id,
  });
  const r1 = await makeRoom();
  const r2 = await makeRoom();
  const [P1, P2, BRK, P3] = set.periods;
  const query = { sessionId, programLevelId: level, shiftId: shift.id };
  return { intake, sessionId, level, secA, secB, set, shift, query, X, Y, compA, compB, r1, r2, P1, P2, BRK, P3 };
}

type World = Awaited<ReturnType<typeof world>>;

async function grid(w: World) {
  const r = await getMasterGrid(w.query);
  if (!r.success) throw new Error(r.error);
  return r.data;
}

/** One section's view of the grid: its unpublished flag and its draft rows. */
async function load(w: World, sectionId: number) {
  const g = await grid(w);
  const section = g.sections.find((s) => s.id === sectionId)!;
  const mine = new Set(section.placeable.map((p) => p.id));
  const draft = g.draft.filter((p) => mine.has(p.classGroupId));
  const startOf = new Map(g.periodSet!.periods.map((p) => [p.id, p.startMinute]));
  return {
    version: g.version,
    hasUnpublishedChanges: section.hasUnpublishedChanges,
    draft: draft.flatMap((p) => p.days.map((day) => ({ classGroupId: p.classGroupId, day, startMinute: startOf.get(p.periodId)! }))),
  };
}

type E = { classGroupId: number; day: DayName; periodId: number; roomId: number };

function toPlacementInputs(entries: E[]): GridPlacementInput[] {
  const map = new Map<string, GridPlacementInput>();
  for (const e of entries) {
    const k = `${e.classGroupId}|${e.periodId}|${e.roomId}`;
    const p = map.get(k);
    if (p) p.days.push(e.day);
    else map.set(k, { classGroupId: e.classGroupId, periodId: e.periodId, roomId: e.roomId, days: [e.day] });
  }
  return [...map.values()];
}

/** Saves `entries` as the section's classes and keeps the other sections' placements. */
async function saveWith(w: World, sectionId: number, entries: E[], version?: string) {
  const g = await grid(w);
  const mine = new Set(g.sections.find((s) => s.id === sectionId)!.placeable.map((p) => p.id));
  const keep = g.draft
    .filter((p) => !mine.has(p.classGroupId))
    .map(({ classGroupId, periodId, roomId, days }) => ({ classGroupId, periodId, roomId, days }));
  return saveMasterGrid({ ...w.query, version: version ?? g.version, placements: [...keep, ...toPlacementInputs(entries)] });
}

const save = (w: World, sectionId: number, entries: E[]) => saveWith(w, sectionId, entries);
const publish = (w: World, sectionId: number, acknowledgeCombined?: boolean) =>
  publishSections({ sessionId: w.sessionId, sectionIds: [sectionId], acknowledgeCombined });

describe("saving (master grid)", () => {
  it("saves a section, then refuses a TEACHER clash in another section with CLASH and the report", async () => {
    const w = await world();
    const ok = await save(w, w.secA.id, [{ classGroupId: w.compA.id, day: "MONDAY", periodId: w.P1.id, roomId: w.r1.id }]);
    expect(ok.success).toBe(true);

    const clash = await save(w, w.secB.id, [{ classGroupId: w.compB.id, day: "MONDAY", periodId: w.P1.id, roomId: w.r2.id }]);
    expect(clash).toMatchObject({ success: false, code: "CLASH" });
    if (!clash.success) expect(clash.report?.clashes.map((c) => c.kind)).toEqual(["TEACHER"]);
    expect(await prisma.timetableEntry.count({ where: { classGroupId: w.compB.id } })).toBe(0);
  });

  it("refuses a ROOM clash too", async () => {
    const w = await world({ bTeacher: "Y" });
    await save(w, w.secA.id, [{ classGroupId: w.compA.id, day: "MONDAY", periodId: w.P1.id, roomId: w.r1.id }]);
    const clash = await save(w, w.secB.id, [{ classGroupId: w.compB.id, day: "MONDAY", periodId: w.P1.id, roomId: w.r1.id }]);
    expect(clash).toMatchObject({ success: false, code: "CLASH" });
    if (!clash.success) expect(clash.report?.clashes[0].kind).toBe("ROOM");
  });

  it("refuses a stale version with STALE", async () => {
    const w = await world();
    const { version } = await load(w, w.secA.id);
    const first = await saveWith(w, w.secA.id, [{ classGroupId: w.compA.id, day: "MONDAY", periodId: w.P1.id, roomId: w.r1.id }], version);
    expect(first.success).toBe(true);
    const second = await saveWith(w, w.secA.id, [{ classGroupId: w.compA.id, day: "MONDAY", periodId: w.P2.id, roomId: w.r1.id }], version);
    expect(second).toMatchObject({ success: false, code: "STALE" });
  });

  it("refuses an entry without a room with VALIDATION (FR-053)", async () => {
    const w = await world();
    const r = await save(w, w.secA.id, [{ classGroupId: w.compA.id, day: "MONDAY", periodId: w.P1.id, roomId: null as unknown as number }]);
    expect(r).toMatchObject({ success: false, code: "VALIDATION" });
  });

  it("refuses a break period and an inactive room with PRECONDITION", async () => {
    const w = await world();
    const onBreak = await save(w, w.secA.id, [{ classGroupId: w.compA.id, day: "MONDAY", periodId: w.BRK.id, roomId: w.r1.id }]);
    expect(onBreak).toMatchObject({ success: false, code: "PRECONDITION" });
    const closed = await makeRoom({ isActive: false });
    const inactive = await save(w, w.secA.id, [{ classGroupId: w.compA.id, day: "MONDAY", periodId: w.P1.id, roomId: closed.id }]);
    expect(inactive).toMatchObject({ success: false, code: "PRECONDITION" });
  });

  it("refuses a combined class at a time a member section's period set does not offer", async () => {
    const w = await world();
    const secC = await makeSection({ programLevelId: w.level, disciplineId: w.intake.discipline.id });
    const otherSet = await makePeriodSet({ periods: [["P1", "09:00", "09:45"], ["P2", "09:45", "10:30"]] });
    await makeShiftFor({ sessionId: w.sessionId, periodSetId: otherSet.id, sectionIds: [secC.id] });
    const combined = await makeClassGroup({
      courseId: w.intake.electives[2].id,
      programLevelId: w.level,
      sessionId: w.sessionId,
      sectionIds: [w.secA.id, secC.id],
      facultyId: w.Y.faculty.id,
    });
    const r = await save(w, w.secA.id, [{ classGroupId: combined.id, day: "MONDAY", periodId: w.P1.id, roomId: w.r1.id }]);
    expect(r).toMatchObject({ success: false, code: "PRECONDITION" });
    if (!r.success) expect(r.error).toContain(secC.name);
  });

  it("writes one audit row per entry change", async () => {
    const w = await world();
    await save(w, w.secA.id, [
      { classGroupId: w.compA.id, day: "MONDAY", periodId: w.P1.id, roomId: w.r1.id },
      { classGroupId: w.compA.id, day: "TUESDAY", periodId: w.P1.id, roomId: w.r1.id },
    ]);
    // move Tuesday's room, drop Monday
    await save(w, w.secA.id, [{ classGroupId: w.compA.id, day: "TUESDAY", periodId: w.P1.id, roomId: w.r2.id }]);
    const actions = await prisma.auditLog.groupBy({
      by: ["action"],
      where: { sessionId: w.sessionId, entityType: "TimetableEntry" },
      _count: { _all: true },
    });
    const count = Object.fromEntries(actions.map((a) => [a.action, a._count._all]));
    expect(count).toEqual({ TIMETABLE_ENTRY_CREATED: 2, TIMETABLE_ENTRY_UPDATED: 1, TIMETABLE_ENTRY_DELETED: 1 });
  });

  it("allows a combined class in two sections at once without a clash (one group)", async () => {
    const w = await world({ bTeacher: "Y" });
    const combined = await makeClassGroup({
      courseId: w.intake.electives[2].id,
      programLevelId: w.level,
      sessionId: w.sessionId,
      sectionIds: [w.secA.id, w.secB.id],
      facultyId: w.X.faculty.id,
    });
    const r = await save(w, w.secA.id, [{ classGroupId: combined.id, day: "MONDAY", periodId: w.P2.id, roomId: w.r1.id }]);
    expect(r.success).toBe(true);
    const fromB = await load(w, w.secB.id);
    expect(fromB.draft.map((e) => e.classGroupId)).toEqual([combined.id]);
  });
});

describe("publish and discard (ADR-0003)", () => {
  it("publishes only the section's groups (plus combined members) and needs acknowledgeCombined", async () => {
    const w = await world({ bTeacher: "Y" });
    const combined = await makeClassGroup({
      courseId: w.intake.electives[2].id,
      programLevelId: w.level,
      sessionId: w.sessionId,
      sectionIds: [w.secA.id, w.secB.id],
      facultyId: w.X.faculty.id,
    });
    await save(w, w.secA.id, [
      { classGroupId: w.compA.id, day: "MONDAY", periodId: w.P1.id, roomId: w.r1.id },
      { classGroupId: combined.id, day: "MONDAY", periodId: w.P2.id, roomId: w.r1.id },
    ]);
    await save(w, w.secB.id, [
      { classGroupId: w.compB.id, day: "MONDAY", periodId: w.P1.id, roomId: w.r2.id },
      { classGroupId: combined.id, day: "MONDAY", periodId: w.P2.id, roomId: w.r1.id },
    ]);

    const preview = await previewPublishSections({ sessionId: w.sessionId, sectionIds: [w.secA.id] });
    expect(preview).toMatchObject({ success: true, data: { alsoPublishedSections: [w.secB.name], changedEntries: 2 } });

    const needsAck = await publish(w, w.secA.id);
    expect(needsAck).toMatchObject({ success: false, code: "PRECONDITION" });

    const done = await publish(w, w.secA.id, true);
    expect(done).toMatchObject({ success: true, data: { published: [w.secA.name], alsoPublishedSections: [w.secB.name], refused: [] } });
    const published = await prisma.timetableEntry.findMany({ where: { sessionId: w.sessionId, status: "PUBLISHED" }, select: { classGroupId: true } });
    expect(published.map((p) => p.classGroupId).sort()).toEqual([w.compA.id, combined.id].sort());

    expect((await load(w, w.secA.id)).hasUnpublishedChanges).toBe(false);
    expect((await load(w, w.secB.id)).hasUnpublishedChanges).toBe(true); // B's own class is still a draft
  });

  it("refuses publishing when the mixed published/draft state clashes", async () => {
    const w = await world(); // A and B both taught by X
    await save(w, w.secB.id, [{ classGroupId: w.compB.id, day: "MONDAY", periodId: w.P1.id, roomId: w.r2.id }]);
    expect(await publish(w, w.secB.id)).toMatchObject({ success: true, data: { published: [w.secB.name] } });
    // B moves to P2 in draft only; A takes P1 in draft (no draft clash)
    await save(w, w.secB.id, [{ classGroupId: w.compB.id, day: "MONDAY", periodId: w.P2.id, roomId: w.r2.id }]);
    expect((await save(w, w.secA.id, [{ classGroupId: w.compA.id, day: "MONDAY", periodId: w.P1.id, roomId: w.r1.id }])).success).toBe(true);

    // Publishing A alone would put X in two places at Mon P1 for students and teachers
    const r = await publish(w, w.secA.id);
    expect(r).toMatchObject({ success: true, data: { published: [] } });
    if (r.success) expect(r.data.refused[0]).toMatchObject({ section: w.secA.name });
    expect(await prisma.timetableEntry.count({ where: { classGroupId: w.compA.id, status: "PUBLISHED" } })).toBe(0);
  });

  it("discard restores the published rows", async () => {
    const w = await world();
    await save(w, w.secA.id, [{ classGroupId: w.compA.id, day: "MONDAY", periodId: w.P1.id, roomId: w.r1.id }]);
    await publish(w, w.secA.id);
    await save(w, w.secA.id, [{ classGroupId: w.compA.id, day: "MONDAY", periodId: w.P3.id, roomId: w.r1.id }]);
    expect((await load(w, w.secA.id)).hasUnpublishedChanges).toBe(true);

    expect(await discardSectionChanges({ sessionId: w.sessionId, sectionId: w.secA.id })).toMatchObject({ success: true, data: { restored: 1 } });
    const after = await load(w, w.secA.id);
    expect(after.hasUnpublishedChanges).toBe(false);
    expect(after.draft.map((e) => e.startMinute)).toEqual([w.P1.startMinute]);
  });
});

describe("views and reassignment (FR-054, FR-058)", () => {
  it("a reassignment changes the resolved teacher without touching entries", async () => {
    const w = await world({ bTeacher: "Y" });
    await save(w, w.secA.id, [{ classGroupId: w.compA.id, day: "MONDAY", periodId: w.P1.id, roomId: w.r1.id }]);
    await publish(w, w.secA.id);
    const before = await prisma.timetableEntry.findMany({ where: { classGroupId: w.compA.id }, select: { id: true, updatedAt: true } });

    signInAs(admin);
    const r = await assignTeacher({ sessionId: w.sessionId, courseId: w.intake.compulsory.id, sectionId: w.secA.id, facultyId: w.Y.faculty.id });
    expect(r).toMatchObject({ success: true, data: { newClashCount: 0 } });

    signInAs(staff);
    const y = await getTeacherView({ sessionId: w.sessionId, state: "PUBLISHED", facultyId: w.Y.faculty.id });
    const x = await getTeacherView({ sessionId: w.sessionId, state: "PUBLISHED", facultyId: w.X.faculty.id });
    expect(y.success && y.data.rows.map((r) => r.label)).toEqual([w.secA.name]);
    expect(x.success && x.data.rows).toEqual([]);
    const after = await prisma.timetableEntry.findMany({ where: { classGroupId: w.compA.id }, select: { id: true, updatedAt: true } });
    expect(after).toEqual(before);
  });

  it("reports the clash a reassignment creates (FR-059)", async () => {
    const w = await world({ bTeacher: "Y" });
    await save(w, w.secA.id, [{ classGroupId: w.compA.id, day: "MONDAY", periodId: w.P1.id, roomId: w.r1.id }]);
    await save(w, w.secB.id, [{ classGroupId: w.compB.id, day: "MONDAY", periodId: w.P1.id, roomId: w.r2.id }]);
    signInAs(admin);
    // X now also teaches B at the same time as A
    const r = await assignTeacher({ sessionId: w.sessionId, courseId: w.intake.compulsory.id, sectionId: w.secB.id, facultyId: w.X.faculty.id });
    expect(r).toMatchObject({ success: true, data: { newClashCount: 1 } });
  });

  it("refuses FACULTY on editing actions", async () => {
    const w = await world();
    signInAs(await createUser("FACULTY", "faculty"));
    expect(await getMasterGrid(w.query)).toMatchObject({ code: "FORBIDDEN" });
    expect(await publish(w, w.secA.id)).toMatchObject({ code: "FORBIDDEN" });
  });
});
