// ============================================
// 004-academic-setup T095 (P3b): period-wise master grid: load, save placements, publish sections
// FR-053, FR-053a, FR-055, FR-062; research D9; contract p3b-period-grid.ts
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
  makePlacementRows,
  makeRoom,
  makeSection,
  makeShiftFor,
} from "../helpers/factories";
import {
  getMasterGrid,
  publishSections,
  saveMasterGrid,
  type GridPlacementInput,
} from "@/app/(dashboard)/dashboard/admin/schedule/timetable/actions";
import { placementKey } from "@/lib/timetable/placements";
import type { DayName } from "@/lib/timetable/clash-engine";

const MON_SAT: DayName[] = ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY"];

let staff: Awaited<ReturnType<typeof createUser>>;

beforeAll(async () => {
  staff = await createUser("STAFF", "staff");
});
beforeEach(() => signInAs(staff));
afterAll(async () => {
  await cleanupTag();
});

/**
 * Sections A and B of one level on shift S (Mon–Sat: P1, P2, Break, P3). Compulsory course taught by X in both.
 * A "practical" (another course of the level, taught by Y) in A. Rooms r1, r2 and a lab.
 */
async function world() {
  const intake = await makeEnrolledIntake({ students: 4, electiveMix: [[0], [1]] });
  const sessionId = intake.session.id;
  const level = intake.level.id;
  const secA = await makeSection({ programLevelId: level, disciplineId: intake.discipline.id });
  const secB = await makeSection({ programLevelId: level, disciplineId: intake.discipline.id });
  const placementOf = [secA, secA, secB, secB];
  for (let i = 0; i < intake.members.length; i++) {
    await prisma.studentEnrollment.update({ where: { id: intake.members[i].enrollment.id }, data: { sectionId: placementOf[i].id } });
  }
  const set = await makePeriodSet({ days: MON_SAT });
  const shift = await makeShiftFor({ sessionId, periodSetId: set.id, sectionIds: [secA.id, secB.id] });
  const X = await createFaculty({ label: "teacher-x" });
  const Y = await createFaculty({ label: "teacher-y" });
  const compA = await makeClassGroup({ courseId: intake.compulsory.id, programLevelId: level, sessionId, sectionIds: [secA.id], facultyId: X.faculty.id });
  const compB = await makeClassGroup({ courseId: intake.compulsory.id, programLevelId: level, sessionId, sectionIds: [secB.id], facultyId: X.faculty.id });
  const practical = await makeClassGroup({ courseId: intake.electives[2].id, programLevelId: level, sessionId, sectionIds: [secA.id], facultyId: Y.faculty.id });
  const r1 = await makeRoom();
  const r2 = await makeRoom();
  const lab = await makeRoom();
  const [P1, P2, BRK, P3] = set.periods;
  const query = { sessionId, programLevelId: level, shiftId: shift.id };
  return { intake, sessionId, level, secA, secB, set, shift, X, Y, compA, compB, practical, r1, r2, lab, P1, P2, BRK, P3, query };
}

type World = Awaited<ReturnType<typeof world>>;

async function grid(w: World) {
  const r = await getMasterGrid(w.query);
  if (!r.success) throw new Error(r.error);
  return r.data;
}

async function save(w: World, placements: GridPlacementInput[]) {
  const { version } = await grid(w);
  return saveMasterGrid({ ...w.query, version, placements });
}

const pl = (classGroupId: number, periodId: number, roomId: number, days: DayName[] = MON_SAT): GridPlacementInput => ({
  classGroupId,
  periodId,
  roomId,
  days,
});

describe("getMasterGrid", () => {
  it("has a row for each section of the level on the shift (own shift or the program default)", async () => {
    const w = await world();
    const other = await makeSection({ programLevelId: w.level, disciplineId: w.intake.discipline.id });
    await makeShiftFor({ sessionId: w.sessionId, periodSetId: (await makePeriodSet()).id, sectionIds: [other.id] });
    const byDefault = await makeSection({ programLevelId: w.level, disciplineId: w.intake.discipline.id });
    await prisma.program.update({ where: { id: w.intake.program.id }, data: { defaultShiftId: w.shift.id } });

    const g = await grid(w);
    expect(g.periodSet?.id).toBe(w.set.id);
    expect(g.sections.map((s) => s.id).sort()).toEqual([w.secA.id, w.secB.id, byDefault.id].sort());
    expect(g.sections.find((s) => s.id === w.secA.id)?.placeable.map((p) => p.id).sort()).toEqual([w.compA.id, w.practical.id].sort());
    expect(g.draft).toEqual([]);
  });
});

describe("saveMasterGrid", () => {
  it("stores an all-days placement as one DRAFT row per day of the period set", async () => {
    const w = await world();
    const r = await save(w, [pl(w.compA.id, w.P1.id, w.r1.id)]);
    expect(r.success).toBe(true);
    const rows = await prisma.timetableEntry.findMany({ where: { classGroupId: w.compA.id, status: "DRAFT" }, select: { day: true, startMinute: true, roomId: true } });
    expect(rows.map((x) => x.day).sort()).toEqual([...MON_SAT].sort());
    expect(new Set(rows.map((x) => `${x.startMinute}|${x.roomId}`))).toEqual(new Set([`${w.P1.startMinute}|${w.r1.id}`]));
    const g = await grid(w);
    expect(g.draft).toEqual([{ key: placementKey(w.compA.id, w.P1.id, w.r1.id), classGroupId: w.compA.id, periodId: w.P1.id, roomId: w.r1.id, days: MON_SAT }]);
  });

  it("refuses no room, no days or a day outside the set (VALIDATION) and a break (PRECONDITION)", async () => {
    const w = await world();
    expect(await save(w, [{ ...pl(w.compA.id, w.P1.id, w.r1.id), roomId: null as unknown as number }])).toMatchObject({ success: false, code: "VALIDATION" });
    expect(await save(w, [pl(w.compA.id, w.P1.id, w.r1.id, [])])).toMatchObject({ success: false, code: "VALIDATION" });
    const weekdays = await makePeriodSet(); // Mon–Fri
    const wk = await makeShiftFor({ sessionId: w.sessionId, periodSetId: weekdays.id, sectionIds: [w.secA.id, w.secB.id] });
    const q = { ...w.query, shiftId: wk.id };
    const g = await getMasterGrid(q);
    if (!g.success) throw new Error(g.error);
    const sat = await saveMasterGrid({ ...q, version: g.data.version, placements: [pl(w.compA.id, weekdays.periods[0].id, w.r1.id, ["SATURDAY"])] });
    expect(sat).toMatchObject({ success: false, code: "VALIDATION" });
    await prisma.section.updateMany({ where: { id: { in: [w.secA.id, w.secB.id] } }, data: { shiftId: w.shift.id } });
    expect(await save(w, [pl(w.compA.id, w.BRK.id, w.r1.id)])).toMatchObject({ success: false, code: "PRECONDITION" });
  });

  it("refuses the same teacher in two sections in one period, naming both placements and the days", async () => {
    const w = await world();
    const a = pl(w.compA.id, w.P1.id, w.r1.id);
    const b = pl(w.compB.id, w.P1.id, w.r2.id);
    const r = await save(w, [a, b]);
    expect(r).toMatchObject({ success: false, code: "CLASH" });
    if (r.success) return;
    expect(new Set(r.report?.clashes.map((c) => c.kind))).toEqual(new Set(["TEACHER"]));
    const keyA = placementKey(w.compA.id, w.P1.id, w.r1.id);
    const keyB = placementKey(w.compB.id, w.P1.id, w.r2.id);
    expect(Object.keys(r.byPlacement ?? {}).sort()).toEqual([keyA, keyB].sort());
    expect(r.byPlacement?.[keyA][0].days).toEqual(MON_SAT);
    expect(await prisma.timetableEntry.count({ where: { classGroupId: { in: [w.compA.id, w.compB.id] } } })).toBe(0);
  });

  it("allows theory Mon–Thu and a practical Fri, Sat in one cell; the practical on Wed is a clash naming Wed", async () => {
    const w = await world();
    const theory = pl(w.compA.id, w.P1.id, w.r1.id, ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY"]);
    const ok = await save(w, [theory, pl(w.practical.id, w.P1.id, w.lab.id, ["FRIDAY", "SATURDAY"])]);
    expect(ok.success).toBe(true);
    expect(await prisma.timetableEntry.count({ where: { classGroupId: w.practical.id, status: "DRAFT" } })).toBe(2);

    const bad = await save(w, [theory, pl(w.practical.id, w.P1.id, w.lab.id, ["WEDNESDAY"])]);
    expect(bad).toMatchObject({ success: false, code: "CLASH" });
    if (!bad.success) expect(bad.byPlacement?.[placementKey(w.practical.id, w.P1.id, w.lab.id)]?.[0].days).toEqual(["WEDNESDAY"]);
  });

  it("refuses a stale version with STALE", async () => {
    const w = await world();
    const { version } = await grid(w);
    expect((await saveMasterGrid({ ...w.query, version, placements: [pl(w.compA.id, w.P1.id, w.r1.id)] })).success).toBe(true);
    expect(await saveMasterGrid({ ...w.query, version, placements: [pl(w.compA.id, w.P2.id, w.r1.id)] })).toMatchObject({ success: false, code: "STALE" });
  });

  it("moving a placement moves every day's row, and each change is audited", async () => {
    const w = await world();
    await save(w, [pl(w.compA.id, w.P1.id, w.r1.id)]);
    await save(w, [pl(w.compA.id, w.P3.id, w.r1.id)]);
    const rows = await prisma.timetableEntry.findMany({ where: { classGroupId: w.compA.id, status: "DRAFT" }, select: { startMinute: true } });
    expect(rows).toHaveLength(6);
    expect(rows.every((x) => x.startMinute === w.P3.startMinute)).toBe(true);
    const audits = await prisma.auditLog.count({ where: { sessionId: w.sessionId, entityType: "TimetableEntry" } });
    expect(audits).toBe(18); // 6 created, then 6 deleted + 6 created
  });

  it("keeps other sections' placements when saving the grid (combined class shown in both rows)", async () => {
    const w = await world();
    const combined = await makeClassGroup({
      courseId: w.intake.electives[1].id,
      programLevelId: w.level,
      sessionId: w.sessionId,
      sectionIds: [w.secA.id, w.secB.id],
      facultyId: w.Y.faculty.id,
    });
    const r = await save(w, [pl(combined.id, w.P2.id, w.r2.id), pl(w.compB.id, w.P3.id, w.r1.id)]);
    expect(r.success).toBe(true);
    const g = await grid(w);
    expect(g.sections.find((s) => s.id === w.secB.id)?.placeable.map((p) => p.id)).toContain(combined.id);
    expect(g.draft.map((p) => p.classGroupId).sort()).toEqual([combined.id, w.compB.id].sort());
  });
});

describe("publishSections", () => {
  it("publishes clash-free sections, retrying ones that depend on another section being published first", async () => {
    const w = await world();
    // B is published at P1 (teacher X), then moved to P2 in the draft; A takes P1 in the draft.
    await save(w, [pl(w.compB.id, w.P1.id, w.r2.id)]);
    expect(await publishSections({ sessionId: w.sessionId, sectionIds: [w.secB.id] })).toMatchObject({ success: true, data: { published: [w.secB.name] } });
    await save(w, [pl(w.compB.id, w.P2.id, w.r2.id), pl(w.compA.id, w.P1.id, w.r1.id)]);

    // A alone would put X in two places at P1 in the published timetable
    const alone = await publishSections({ sessionId: w.sessionId, sectionIds: [w.secA.id] });
    expect(alone).toMatchObject({ success: true, data: { published: [] } });
    if (alone.success) expect(alone.data.refused.map((x) => x.section)).toEqual([w.secA.name]);

    const both = await publishSections({ sessionId: w.sessionId, sectionIds: [w.secA.id, w.secB.id] });
    expect(both.success).toBe(true);
    if (both.success) {
      expect(both.data.published.sort()).toEqual([w.secA.name, w.secB.name].sort());
      expect(both.data.refused).toEqual([]);
    }
    expect(await prisma.timetableEntry.count({ where: { classGroupId: { in: [w.compA.id, w.compB.id] }, status: "PUBLISHED" } })).toBe(12);
    const g = await grid(w);
    expect(g.sections.every((s) => !s.hasUnpublishedChanges)).toBe(true);
  });

  it("needs acknowledgeCombined only when a combined partner is not being published too", async () => {
    const w = await world();
    const combined = await makeClassGroup({
      courseId: w.intake.electives[1].id,
      programLevelId: w.level,
      sessionId: w.sessionId,
      sectionIds: [w.secA.id, w.secB.id],
      facultyId: w.Y.faculty.id,
    });
    await save(w, [pl(combined.id, w.P2.id, w.r2.id)]);
    expect(await publishSections({ sessionId: w.sessionId, sectionIds: [w.secA.id] })).toMatchObject({ success: false, code: "PRECONDITION" });
    const ok = await publishSections({ sessionId: w.sessionId, sectionIds: [w.secA.id], acknowledgeCombined: true });
    expect(ok).toMatchObject({ success: true, data: { alsoPublishedSections: [w.secB.name] } });
    expect(await publishSections({ sessionId: w.sessionId, sectionIds: [w.secA.id, w.secB.id] })).toMatchObject({ success: true });
  });

  it("does not report a partner as also published when the section sharing its combined class is refused", async () => {
    const w = await world();
    await save(w, [pl(w.compB.id, w.P1.id, w.r2.id)]);
    expect(await publishSections({ sessionId: w.sessionId, sectionIds: [w.secB.id] })).toMatchObject({ success: true });
    const combined = await makeClassGroup({
      courseId: w.intake.electives[1].id,
      programLevelId: w.level,
      sessionId: w.sessionId,
      sectionIds: [w.secA.id, w.secB.id],
      facultyId: w.Y.faculty.id,
    });
    // A's draft puts teacher X at P1, where B's published class already has X
    await save(w, [pl(w.compB.id, w.P2.id, w.r2.id), pl(w.compA.id, w.P1.id, w.r1.id), pl(combined.id, w.P3.id, w.r1.id)]);
    // C (no shared classes) publishes in the same request, A is refused: B must not be reported
    const secC = await makeSection({ programLevelId: w.level, disciplineId: w.intake.discipline.id });
    const Z = await createFaculty({ label: "teacher-z" });
    const compC = await makeClassGroup({ courseId: w.intake.compulsory.id, programLevelId: w.level, sessionId: w.sessionId, sectionIds: [secC.id], facultyId: Z.faculty.id });
    await makePlacementRows({ groupId: compC.id, sessionId: w.sessionId, period: w.P3, roomId: w.lab.id, days: MON_SAT });
    const res = await publishSections({ sessionId: w.sessionId, sectionIds: [w.secA.id, secC.id], acknowledgeCombined: true });
    expect(res).toMatchObject({ success: true, data: { published: [secC.name], alsoPublishedSections: [] } });
    if (res.success) expect(res.data.refused.map((r) => r.section)).toEqual([w.secA.name]);
  });

  it("refuses FACULTY", async () => {
    const w = await world();
    signInAs(await createUser("FACULTY", "faculty"));
    expect(await getMasterGrid(w.query)).toMatchObject({ code: "FORBIDDEN" });
    expect(await saveMasterGrid({ ...w.query, version: "0", placements: [] })).toMatchObject({ code: "FORBIDDEN" });
    expect(await publishSections({ sessionId: w.sessionId, sectionIds: [w.secA.id] })).toMatchObject({ code: "FORBIDDEN" });
  });
});
