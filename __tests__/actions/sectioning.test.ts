// ============================================
// 004-academic-setup T033/T034: sectioning, pending list, lock, electives change (US2)
// FR-020–FR-024, FR-023a, FR-033; guards FR-002/FR-003
// ============================================

import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { signInAs, signOutUser } from "../helpers/auth";
import { TAG, cleanupTag, createUser, makeEnrolledIntake, makeSection } from "../helpers/factories";
import {
  applySectionAssignment,
  getSectioningBoard,
  lockIntake,
  markPending,
  moveStudents,
  previewSectionAssignment,
  resolvePending,
  unlockIntake,
} from "@/app/(dashboard)/dashboard/admin/academic-setup/sectioning/actions";
import { changeElectives } from "@/app/(dashboard)/dashboard/admin/academic-setup/students/actions";

type Intake = Awaited<ReturnType<typeof makeEnrolledIntake>>;
let staff: Awaited<ReturnType<typeof createUser>>;

beforeAll(async () => {
  staff = await createUser("STAFF", "staff");
});
beforeEach(() => signInAs(staff));
afterAll(async () => {
  await cleanupTag();
});

let nameCounter = 0;
const sectionName = () => `${TAG}-S${++nameCounter}`;

async function board(intake: Intake) {
  const r = await getSectioningBoard(intake.key);
  if (!r.success) throw new Error(r.error);
  return r.data;
}

async function sectionOf(enrollmentId: string) {
  return (await prisma.studentEnrollment.findUniqueOrThrow({ where: { id: enrollmentId } })).sectionId;
}

describe("access control (FR-002, FR-003)", () => {
  it("refuses unauthenticated users and FACULTY; allows STAFF", async () => {
    const intake = await makeEnrolledIntake({ students: 1 });
    signOutUser();
    expect(await getSectioningBoard(intake.key)).toMatchObject({ success: false, code: "UNAUTHORIZED" });
    signInAs(await createUser("FACULTY", "faculty"));
    expect(await getSectioningBoard(intake.key)).toMatchObject({ success: false, code: "FORBIDDEN" });
    expect(await lockIntake(intake.key)).toMatchObject({ success: false, code: "FORBIDDEN" });
    expect(
      await markPending({ enrollmentIds: [intake.members[0].enrollment.id], kind: "SECTION", reason: "Fee due" })
    ).toMatchObject({ success: false, code: "FORBIDDEN" });
    signInAs(staff);
    expect((await getSectioningBoard(intake.key)).success).toBe(true);
  });
});

describe("board (FR-021)", () => {
  it("groups unsectioned students by elective combination with counts", async () => {
    const intake = await makeEnrolledIntake({ students: 5, electiveMix: [[0], [1, 2]] });
    const b = await board(intake);
    expect(b.lock).toBeNull();
    expect(b.sections).toEqual([]);
    const counts = b.unsectioned.map((g) => g.students.length).sort();
    expect(counts).toEqual([2, 3]);
    const pair = b.unsectioned.find((g) => g.electives.length === 2)!;
    expect(pair.key).toBe([intake.electives[1].code, intake.electives[2].code].sort().join("+"));
  });
});

describe("assigning sections (FR-022, FR-020)", () => {
  let intake: Intake;
  let comboA: string;
  let comboB: string;

  beforeAll(async () => {
    // Students 0,2,4,6 take elective 0; 1,3,5 take electives 1+2. Marks rise with the index.
    intake = await makeEnrolledIntake({
      students: 7,
      electiveMix: [[0], [1, 2]],
      marks: [500, 600, 700, 800, 900, 1000, 1050],
    });
    const b = await board(intake);
    comboA = b.unsectioned.find((g) => g.electives.length === 1)!.key;
    comboB = b.unsectioned.find((g) => g.electives.length === 2)!.key;
  });

  it("previews FIRST_N by merit without writing, then applies to a new section", async () => {
    const name = sectionName();
    const input = {
      intake: intake.key,
      selection: { mode: "FIRST_N" as const, combinationKey: comboA, n: 2, order: "MERIT" as const },
      target: { newSectionName: name },
    };
    const preview = await previewSectionAssignment(input);
    expect(preview).toEqual({
      success: true,
      data: {
        sectionName: name,
        enrollmentIds: [intake.members[6].enrollment.id, intake.members[4].enrollment.id], // highest marks first
        resultingCount: 2,
      },
    });
    expect(await prisma.section.findUnique({ where: { name } })).toBeNull();

    const applied = await applySectionAssignment(input);
    expect(applied).toMatchObject({ success: true, data: { assigned: 2 } });
    if (!applied.success) return;
    expect(await sectionOf(intake.members[6].enrollment.id)).toBe(applied.data.sectionId);
    expect(await sectionOf(intake.members[0].enrollment.id)).toBeNull();

    const audit = await prisma.auditLog.findFirst({
      where: { action: "SECTION_ASSIGNED", entityId: String(applied.data.sectionId) },
    });
    expect(audit?.actorId).toBe(staff.id);
  });

  it("assigns the rest of a combination to an existing section and shows the mix breakdown", async () => {
    const b = await board(intake);
    const target = b.sections[0];
    const r = await applySectionAssignment({
      intake: intake.key,
      selection: { mode: "COMBINATION", combinationKey: comboA },
      target: { sectionId: target.id },
    });
    expect(r).toMatchObject({ success: true, data: { assigned: 2 } });
    const after = await board(intake);
    expect(after.sections[0]).toMatchObject({ count: 4, combinations: [{ key: comboA, count: 4 }] });
    expect(after.unsectioned.map((g) => g.key)).toEqual([comboB]);
  });

  it("FIRST_N alphabetical and PICK; n above the available count is refused", async () => {
    expect(
      await previewSectionAssignment({
        intake: intake.key,
        selection: { mode: "FIRST_N", combinationKey: comboB, n: 9, order: "ALPHABETICAL" },
        target: { newSectionName: sectionName() },
      })
    ).toMatchObject({ success: false, code: "VALIDATION" });

    const pick = await applySectionAssignment({
      intake: intake.key,
      selection: { mode: "PICK", enrollmentIds: [intake.members[1].enrollment.id] },
      target: { newSectionName: sectionName() },
    });
    expect(pick).toMatchObject({ success: true, data: { assigned: 1 } });
    // Picking a student who already has a section is refused
    expect(
      await previewSectionAssignment({
        intake: intake.key,
        selection: { mode: "PICK", enrollmentIds: [intake.members[1].enrollment.id] },
        target: { newSectionName: sectionName() },
      })
    ).toMatchObject({ success: false, code: "VALIDATION" });
  });

  it("refuses a section name already used anywhere (CONFLICT)", async () => {
    const other = await makeEnrolledIntake({ students: 0 });
    const existing = await makeSection({ programLevelId: other.level.id, disciplineId: other.discipline.id, name: sectionName() });
    const r = await applySectionAssignment({
      intake: intake.key,
      selection: { mode: "COMBINATION", combinationKey: comboB },
      target: { newSectionName: existing.name },
    });
    expect(r).toMatchObject({ success: false, code: "CONFLICT" });
  });

  it("moves students only within the same level and discipline, keeping roll numbers (US2-AS4)", async () => {
    const b = await board(intake);
    const [first, second] = b.sections;
    const mover = first.students[0].enrollmentId;
    const student = (await prisma.studentEnrollment.findUniqueOrThrow({ where: { id: mover } })).studentId;
    await prisma.student.update({ where: { id: student }, data: { rollNumber: `${TAG}R1` } });

    expect(await moveStudents({ enrollmentIds: [mover], toSectionId: second.id })).toEqual({
      success: true,
      data: { moved: 1 },
    });
    expect(await sectionOf(mover)).toBe(second.id);
    expect((await prisma.student.findUniqueOrThrow({ where: { id: student } })).rollNumber).toBe(`${TAG}R1`);

    const other = await makeEnrolledIntake({ students: 0 });
    const foreign = await makeSection({ programLevelId: other.level.id, disciplineId: other.discipline.id, name: sectionName() });
    expect(await moveStudents({ enrollmentIds: [mover], toSectionId: foreign.id })).toMatchObject({
      success: false,
      code: "VALIDATION",
    });
    await prisma.student.update({ where: { id: student }, data: { rollNumber: null } });
  });
});

describe("pending list (FR-023a)", () => {
  it("requires a reason, refuses a second open item, hides the student from groups, and releases on PICK", async () => {
    const intake = await makeEnrolledIntake({ students: 3 });
    const id = intake.members[0].enrollment.id;

    expect(await markPending({ enrollmentIds: [id], kind: "SECTION", reason: "" })).toMatchObject({
      success: false,
      code: "VALIDATION",
    });
    expect(await markPending({ enrollmentIds: [id], kind: "SECTION", reason: "Documents missing" })).toMatchObject({
      success: true,
      data: { succeeded: [id], failed: [] },
    });
    expect(await markPending({ enrollmentIds: [id], kind: "SECTION", reason: "Again" })).toMatchObject({
      success: true,
      data: { succeeded: [], failed: [{ key: id, code: "CONFLICT" }] },
    });

    let b = await board(intake);
    expect(b.pending).toMatchObject([{ enrollmentId: id, kind: "SECTION", reason: "Documents missing" }]);
    expect(b.unsectioned.flatMap((g) => g.students.map((s) => s.enrollmentId))).not.toContain(id);

    // A whole-combination assignment skips the pending student
    const combo = b.unsectioned[0].key;
    const r = await applySectionAssignment({
      intake: intake.key,
      selection: { mode: "COMBINATION", combinationKey: combo },
      target: { newSectionName: sectionName() },
    });
    expect(r).toMatchObject({ success: true, data: { assigned: 2 } });
    if (!r.success) return;

    // Later cycle: picking the pending student assigns and resolves them
    expect(
      await applySectionAssignment({
        intake: intake.key,
        selection: { mode: "PICK", enrollmentIds: [id] },
        target: { sectionId: r.data.sectionId },
      })
    ).toMatchObject({ success: true, data: { assigned: 1 } });
    b = await board(intake);
    expect(b.pending).toEqual([]);
    const row = await prisma.pendingPlacement.findFirstOrThrow({ where: { enrollmentId: id } });
    expect(row).toMatchObject({ openKey: null, resolvedById: staff.id });

    // Marking a sectioned student pending for SECTION is refused; ROLL_NUMBER works, then resolve
    expect(await markPending({ enrollmentIds: [id], kind: "SECTION", reason: "Late fee" })).toMatchObject({
      data: { failed: [{ key: id, code: "PRECONDITION" }] },
    });
    const marked = await markPending({ enrollmentIds: [id], kind: "ROLL_NUMBER", reason: "Fee due" });
    expect(marked).toMatchObject({ data: { succeeded: [id] } });
    const open = await prisma.pendingPlacement.findFirstOrThrow({ where: { enrollmentId: id, openKey: { not: null } } });
    expect(await resolvePending({ pendingIds: [open.id], reason: "Paid" })).toEqual({
      success: true,
      data: { resolved: 1 },
    });
  });
});

describe("lock (FR-024)", () => {
  it("locks, unlocks before the first run, refuses unlock after it, and still allows late additions", async () => {
    const intake = await makeEnrolledIntake({ students: 2 });
    expect(await unlockIntake(intake.key)).toMatchObject({ success: false, code: "NOT_FOUND" });
    expect((await lockIntake(intake.key)).success).toBe(true);
    expect(await lockIntake(intake.key)).toMatchObject({ success: false, code: "CONFLICT" });
    expect(await unlockIntake(intake.key)).toEqual({ success: true, data: { unlocked: true } });
    expect((await lockIntake(intake.key)).success).toBe(true);

    await prisma.sectioningLock.updateMany({
      where: { sessionId: intake.key.sessionId, disciplineId: intake.key.disciplineId },
      data: { firstRunAt: new Date() },
    });
    expect(await unlockIntake(intake.key)).toMatchObject({ success: false, code: "PRECONDITION" });
    expect((await board(intake)).lock?.firstRunAt).not.toBeNull();

    // After locking: late students can still be sectioned and moved
    const first = await applySectionAssignment({
      intake: intake.key,
      selection: { mode: "PICK", enrollmentIds: [intake.members[0].enrollment.id] },
      target: { newSectionName: sectionName() },
    });
    const second = await applySectionAssignment({
      intake: intake.key,
      selection: { mode: "PICK", enrollmentIds: [intake.members[1].enrollment.id] },
      target: { newSectionName: sectionName() },
    });
    expect(first.success && second.success).toBe(true);
    if (!second.success) return;
    expect(
      await moveStudents({ enrollmentIds: [intake.members[0].enrollment.id], toSectionId: second.data.sectionId })
    ).toEqual({ success: true, data: { moved: 1 } });
  });
});

describe("changeElectives (FR-033)", () => {
  it("updates registered courses and keeps section and roll number", async () => {
    const intake = await makeEnrolledIntake({ students: 1, electiveMix: [[0]], minElectives: 1, maxElectives: 2 });
    const { enrollment, student } = intake.members[0];
    const section = await makeSection({ programLevelId: intake.level.id, disciplineId: intake.discipline.id });
    await prisma.studentEnrollment.update({ where: { id: enrollment.id }, data: { sectionId: section.id } });
    await prisma.student.update({ where: { id: student.id }, data: { rollNumber: `${TAG}R9` } });

    // Out of range (3 > max 2) and unchanged selections are refused
    expect(
      await changeElectives({
        enrollmentId: enrollment.id,
        electiveCourseIds: intake.electives.map((e) => e.id),
        reason: "Student request",
      })
    ).toMatchObject({ success: false, code: "VALIDATION" });
    expect(
      await changeElectives({ enrollmentId: enrollment.id, electiveCourseIds: [intake.electives[0].id], reason: "Same" })
    ).toMatchObject({ success: false, code: "VALIDATION" });

    const r = await changeElectives({
      enrollmentId: enrollment.id,
      electiveCourseIds: [intake.electives[1].id, intake.electives[2].id],
      reason: "Student request",
    });
    expect(r).toEqual({ success: true, data: { newClashCount: 0 } });

    const courses = await prisma.registeredCourse.findMany({ where: { enrollmentId: enrollment.id } });
    const status = new Map(courses.map((c) => [c.courseId, c.status]));
    expect(status.get(intake.compulsory.id)).toBe("ACTIVE");
    expect(status.get(intake.electives[0].id)).toBe("DROPPED");
    expect(status.get(intake.electives[1].id)).toBe("ACTIVE");
    expect(status.get(intake.electives[2].id)).toBe("ACTIVE");
    expect(await sectionOf(enrollment.id)).toBe(section.id);
    expect((await prisma.student.findUniqueOrThrow({ where: { id: student.id } })).rollNumber).toBe(`${TAG}R9`);

    // Switching back re-activates the dropped row instead of duplicating it
    expect(
      (await changeElectives({ enrollmentId: enrollment.id, electiveCourseIds: [intake.electives[0].id], reason: "Back" }))
        .success
    ).toBe(true);
    expect(await prisma.registeredCourse.count({ where: { enrollmentId: enrollment.id } })).toBe(4);
    await prisma.student.update({ where: { id: student.id }, data: { rollNumber: null } });
  });
});
