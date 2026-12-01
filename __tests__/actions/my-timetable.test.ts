// ============================================
// 004-academic-setup T065, T096 (P3b): "My timetable" (US8; FR-060, FR-061)
// Period-wise: a teacher gets a load table (a row per section / combined class, totals); a student gets their
// own section's whole timetable (clarification 2026-12-01).
// The core (myTimetableFor) takes the session explicitly, so tests never touch the real active session.
// ============================================

import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { signInAs } from "../helpers/auth";
import {
  cleanupTag,
  createFaculty,
  createStudentUser,
  createUser,
  makeClassGroup,
  makeEnrolledIntake,
  makePeriodSet,
  makeRoom,
  makeSection,
  makeShiftFor,
} from "../helpers/factories";
import { getMyTimetable, myTimetableFor, NOT_PUBLISHED } from "@/lib/timetable/my-timetable";

afterAll(async () => {
  await cleanupTag();
});

/**
 * Sections A and B; students 0 (A, elective 0), 1 (A, elective 1), 2 (B, elective 0).
 * Teacher X: compulsory in A, and elective 0 combined over A + B. Teacher Y: elective 1 in A.
 * PUBLISHED: compulsory A Mon P1, combined elective 0 Mon P2, elective 1 Mon P2 (other room).
 * DRAFT only: compulsory A Tue P1.
 */
let w: Awaited<ReturnType<typeof setup>>;

async function setup() {
  const intake = await makeEnrolledIntake({ students: 3, electiveMix: [[0], [1], [0]] });
  const sessionId = intake.session.id;
  const level = intake.level.id;
  const secA = await makeSection({ programLevelId: level, disciplineId: intake.discipline.id });
  const secB = await makeSection({ programLevelId: level, disciplineId: intake.discipline.id });
  const placement = [secA, secA, secB];
  const users = [];
  for (let i = 0; i < intake.members.length; i++) {
    const m = intake.members[i];
    await prisma.studentEnrollment.update({ where: { id: m.enrollment.id }, data: { sectionId: placement[i].id } });
    const user = await createUser("STUDENT", `student-${i}`);
    await prisma.student.update({ where: { id: m.student.id }, data: { userId: user.id } });
    users.push(user);
  }
  const set = await makePeriodSet();
  await makeShiftFor({ sessionId, periodSetId: set.id, sectionIds: [secA.id, secB.id] });
  const X = await createFaculty({ label: "teacher-x" });
  const Y = await createFaculty({ label: "teacher-y" });
  const comp = await makeClassGroup({ courseId: intake.compulsory.id, programLevelId: level, sessionId, sectionIds: [secA.id], facultyId: X.faculty.id });
  const e0 = await makeClassGroup({ courseId: intake.electives[0].id, programLevelId: level, sessionId, sectionIds: [secA.id, secB.id], facultyId: X.faculty.id });
  const e1 = await makeClassGroup({ courseId: intake.electives[1].id, programLevelId: level, sessionId, sectionIds: [secA.id], facultyId: Y.faculty.id });
  const r1 = await makeRoom();
  const r2 = await makeRoom();
  const [P1, P2] = set.periods;
  const rows = [
    { g: comp.id, day: "MONDAY" as const, p: P1, room: r1.id },
    { g: e0.id, day: "MONDAY" as const, p: P2, room: r1.id },
    { g: e1.id, day: "MONDAY" as const, p: P2, room: r2.id },
  ];
  for (const r of rows) {
    for (const status of ["DRAFT", "PUBLISHED"] as const) {
      await prisma.timetableEntry.create({
        data: { classGroupId: r.g, sessionId, day: r.day, periodId: r.p.id, startMinute: r.p.startMinute, endMinute: r.p.endMinute, roomId: r.room, status },
      });
    }
  }
  await prisma.timetableEntry.create({
    data: { classGroupId: comp.id, sessionId, day: "TUESDAY", periodId: P1.id, startMinute: P1.startMinute, endMinute: P1.endMinute, roomId: r1.id, status: "DRAFT" },
  });
  return { intake, sessionId, secA, secB, X, Y, users, P1, P2 };
}

beforeAll(async () => {
  w = await setup();
});

const course = (i: "compulsory" | 0 | 1) => (i === "compulsory" ? w.intake.compulsory.name : w.intake.electives[i].name);

type Grid = NonNullable<Extract<Awaited<ReturnType<typeof myTimetableFor>>, { success: true }>["data"]["grid"]>;
const coursesIn = (grid: Grid) =>
  grid.rows.flatMap((r) => Object.values(r.cells).flatMap((items) => items.map((i) => i.course))).sort();

describe("FACULTY", () => {
  it("gets a load table: a row per section, a combined class as one row, with totals", async () => {
    const r = await myTimetableFor({ userId: w.X.user.id, role: "FACULTY" }, w.sessionId);
    expect(r.success).toBe(true);
    if (!r.success || !r.data.grid) throw new Error("no grid");
    const grid = r.data.grid;
    expect(grid.showTotals).toBe(true);
    expect(grid.rows.map((row) => [row.label, row.total])).toEqual([
      [w.secA.name, 1],
      [`${w.secA.name} + ${w.secB.name}`, 1],
    ]);
    expect(grid.rows[0].perCourse).toEqual([{ course: course("compulsory"), periods: 1 }]);
    expect(grid.grandTotal).toBe(2);
    // Monday only, on a Mon–Fri period set: the day is named
    const p1 = grid.columns.find((c) => c.startMinute === w.P1.startMinute)!;
    expect(grid.rows[0].cells[p1.key].map((i) => i.days)).toEqual(["Mon"]);
    // Per-day slots for "today's classes"
    expect(r.data.slots?.map((s) => s.day)).toEqual(["MONDAY", "MONDAY"]);
  });

  it("does not see DRAFT-only changes", async () => {
    const r = await myTimetableFor({ userId: w.X.user.id, role: "FACULTY" }, w.sessionId);
    if (!r.success || !r.data.grid) throw new Error("no grid");
    expect(r.data.grid.grandTotal).toBe(2); // the DRAFT Tuesday class is not counted
    expect(r.data.slots?.some((s) => s.day === "TUESDAY")).toBe(false);
  });

  it("gets the not-published message when nothing is published", async () => {
    const idle = await createFaculty({ label: "idle" });
    const r = await myTimetableFor({ userId: idle.user.id, role: "FACULTY" }, w.sessionId);
    expect(r).toEqual({ success: true, data: { grid: null, message: NOT_PUBLISHED } });
  });
});

describe("STUDENT", () => {
  it("an ENROLLED student sees their own section's whole timetable, including electives they don't take", async () => {
    const s0 = await myTimetableFor({ userId: w.users[0].id, role: "STUDENT" }, w.sessionId);
    const s1 = await myTimetableFor({ userId: w.users[1].id, role: "STUDENT" }, w.sessionId);
    const s2 = await myTimetableFor({ userId: w.users[2].id, role: "STUDENT" }, w.sessionId);
    const courses = (r: typeof s0) => (r.success && r.data.grid ? coursesIn(r.data.grid) : []);
    const sectionA = [course("compulsory"), course(0), course(1)].sort();
    expect(courses(s0)).toEqual(sectionA);
    expect(courses(s1)).toEqual(sectionA);
    // Section B: only the combined elective; never section A's own classes
    expect(courses(s2)).toEqual([course(0)]);
    if (s2.success && s2.data.grid) {
      expect(s2.data.grid.rows.map((r) => r.label)).toEqual([w.secB.name]);
      expect(s2.data.grid.showTotals).toBe(false);
    }
  });

  it("a student who is not ENROLLED is forbidden (getMyTimetable and the core)", async () => {
    const { user } = await createStudentUser({ status: "ADMITTED" });
    signInAs({ id: user.id, role: "STUDENT" });
    expect(await getMyTimetable()).toMatchObject({ success: false, code: "FORBIDDEN" });
    expect(await myTimetableFor({ userId: user.id, role: "STUDENT" }, w.sessionId)).toMatchObject({ success: false, code: "FORBIDDEN" });
  });

  it("STAFF has no My timetable", async () => {
    signInAs(await createUser("STAFF", "staff"));
    expect(await getMyTimetable()).toMatchObject({ success: false, code: "FORBIDDEN" });
  });
});
