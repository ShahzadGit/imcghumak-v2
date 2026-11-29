// ============================================
// 004-academic-setup T018: enrollment confirmation and reversal (US1; FR-010–FR-016, FR-018)
// ============================================

import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { signInAs, signOutUser } from "../helpers/auth";
import {
  addWindowToFixture,
  cleanupTag,
  createCourse,
  createStudent,
  createUser,
  makeApprovedApplication,
  makeIntake,
  makeSection,
} from "../helpers/factories";
import {
  confirmEnrollment,
  listEnrollableApplicants,
  reverseEnrollment,
} from "@/app/(dashboard)/dashboard/admin/academic-setup/enrollment/actions";

type Intake = Awaited<ReturnType<typeof makeIntake>>;
let intake: Intake;
let staff: Awaited<ReturnType<typeof createUser>>;

beforeAll(async () => {
  intake = await makeIntake({ students: 4, electiveMix: [[0], [1, 2]] });
  staff = await createUser("STAFF", "staff");
});
beforeEach(() => signInAs(staff));
afterAll(async () => {
  await cleanupTag();
});

function itemFor(i: number) {
  const m = intake.members[i];
  return { studentId: m.student.id, applicationId: m.application.id };
}

describe("access control (FR-003)", () => {
  it("refuses unauthenticated users and FACULTY", async () => {
    signOutUser();
    expect(await listEnrollableApplicants({})).toMatchObject({ success: false, code: "UNAUTHORIZED" });
    signInAs(await createUser("FACULTY", "faculty"));
    expect(await confirmEnrollment({ items: [itemFor(0)] })).toMatchObject({ success: false, code: "FORBIDDEN" });
  });
});

describe("listEnrollableApplicants (FR-010, FR-014)", () => {
  it("lists approved, unenrolled applicants with their approved electives", async () => {
    const r = await listEnrollableApplicants({ sessionId: intake.session.id });
    expect(r.success).toBe(true);
    if (!r.success) return;
    const ids = r.data.items.map((i) => i.studentId);
    for (const m of intake.members) expect(ids).toContain(m.student.id);
    const first = r.data.items.find((i) => i.studentId === intake.members[1].student.id)!;
    expect(first.approvedApplications).toHaveLength(1);
    expect(first.approvedApplications[0].electives.sort()).toEqual(
      [intake.electives[1].name, intake.electives[2].name].sort()
    );
    expect(first.approvedApplications[0].session.id).toBe(intake.session.id);
  });

  it("offers every approved application when a student has more than one", async () => {
    const student = await createStudent({ status: "ADMITTED" });
    const second = await addWindowToFixture(intake);
    await makeApprovedApplication({
      studentId: student.id,
      windowId: intake.window.id,
      compulsoryIds: [intake.compulsory.id],
      electiveIds: [intake.electives[0].id],
    });
    await makeApprovedApplication({
      studentId: student.id,
      windowId: second.window.id,
      compulsoryIds: [intake.compulsory.id],
      electiveIds: [],
      preferenceOrder: 2,
    });
    const r = await listEnrollableApplicants({ sessionId: intake.session.id, search: student.fullName });
    expect(r.success && r.data.items[0].approvedApplications).toHaveLength(2);
  });
});

describe("confirmEnrollment (FR-011–FR-013, FR-015, FR-018)", () => {
  it("enrolls in the window's session with the approved combination and sets ENROLLED", async () => {
    const r = await confirmEnrollment({ items: [itemFor(1)] });
    expect(r).toMatchObject({ success: true, data: { succeeded: [intake.members[1].student.id], failed: [] } });

    const enrollment = await prisma.studentEnrollment.findUniqueOrThrow({
      where: { studentId_sessionId: { studentId: intake.members[1].student.id, sessionId: intake.session.id } },
      include: { registeredCourses: true, student: true },
    });
    expect(enrollment).toMatchObject({
      programLevelId: intake.level.id,
      disciplineId: intake.discipline.id,
      sectionId: null,
      rollNumber: null,
    });
    expect(enrollment.registeredCourses.map((c) => c.courseId).sort()).toEqual(
      [intake.compulsory.id, intake.electives[1].id, intake.electives[2].id].sort()
    );
    expect(enrollment.student.status).toBe("ENROLLED");

    const audit = await prisma.auditLog.findFirst({ where: { entityType: "StudentEnrollment", entityId: enrollment.id } });
    expect(audit).toMatchObject({ action: "ENROLLMENT_CONFIRMED", actorId: staff.id, sessionId: intake.session.id });
  });

  it("registers the approved electives, not the originally requested ones", async () => {
    const student = await createStudent({ status: "ADMITTED" });
    const app = await makeApprovedApplication({
      studentId: student.id,
      windowId: intake.window.id,
      compulsoryIds: [intake.compulsory.id],
      electiveIds: [intake.electives[0].id, intake.electives[1].id],
    });
    // Approver dropped elective 0
    await prisma.applicationCourseSelection.updateMany({
      where: { applicationId: app.id, courseId: intake.electives[0].id },
      data: { isApproved: false },
    });
    await confirmEnrollment({ items: [{ studentId: student.id, applicationId: app.id }] });
    const regs = await prisma.registeredCourse.findMany({ where: { enrollment: { studentId: student.id } } });
    expect(regs.map((c) => c.courseId).sort()).toEqual([intake.compulsory.id, intake.electives[1].id].sort());
  });

  it("includes a compulsory course added after the application, with a warning", async () => {
    const student = await createStudent({ status: "ADMITTED" });
    const app = await makeApprovedApplication({
      studentId: student.id,
      windowId: intake.window.id,
      compulsoryIds: [intake.compulsory.id],
      electiveIds: [intake.electives[0].id],
    });
    const added = await createCourse({
      programId: intake.program.id,
      programLevelId: intake.level.id,
      disciplineIds: [intake.discipline.id],
      isCompulsory: true,
    });
    const r = await confirmEnrollment({ items: [{ studentId: student.id, applicationId: app.id }] });
    expect(r.success && r.data.warnings.map((w) => w.key)).toContain(student.id);
    const regs = await prisma.registeredCourse.findMany({ where: { enrollment: { studentId: student.id } } });
    expect(regs.map((c) => c.courseId)).toContain(added.id);
    // keep later tests independent of the extra compulsory course
    await prisma.registeredCourse.deleteMany({ where: { courseId: added.id } });
    await prisma.course.delete({ where: { id: added.id } });
  });

  it("refuses a second enrollment in the same session and keeps the batch going", async () => {
    const r = await confirmEnrollment({ items: [itemFor(1), itemFor(2)] });
    expect(r.success).toBe(true);
    if (!r.success) return;
    expect(r.data.succeeded).toEqual([intake.members[2].student.id]);
    expect(r.data.failed).toMatchObject([{ key: intake.members[1].student.id, code: "CONFLICT" }]);
  });

  it("refuses a non-approved application and an application of another student", async () => {
    const student = await createStudent({ status: "APPLICANT" });
    const pending = await makeApprovedApplication({
      studentId: student.id,
      windowId: intake.window.id,
      compulsoryIds: [intake.compulsory.id],
      electiveIds: [],
      status: "PENDING",
    });
    const notApproved = await confirmEnrollment({ items: [{ studentId: student.id, applicationId: pending.id }] });
    expect(notApproved.success && notApproved.data.failed.map((f) => f.code)).toEqual(["PRECONDITION"]);
    const someoneElses = await confirmEnrollment({
      items: [{ studentId: student.id, applicationId: intake.members[3].application.id }],
    });
    expect(someoneElses.success && someoneElses.data.failed.map((f) => f.code)).toEqual(["NOT_FOUND"]);
    // the same student twice in one batch is refused up front
    expect(
      await confirmEnrollment({
        items: [
          { studentId: student.id, applicationId: pending.id },
          { studentId: student.id, applicationId: pending.id },
        ],
      })
    ).toMatchObject({ success: false, code: "VALIDATION" });
  });

  it("fails on inactive courses unless skipInactiveCourses is set (then warns)", async () => {
    const student = await createStudent({ status: "ADMITTED" });
    const inactive = await createCourse({
      programId: intake.program.id,
      programLevelId: intake.level.id,
      disciplineIds: [intake.discipline.id],
      isCompulsory: false,
    });
    const app = await makeApprovedApplication({
      studentId: student.id,
      windowId: intake.window.id,
      compulsoryIds: [intake.compulsory.id],
      electiveIds: [inactive.id],
    });
    await prisma.course.update({ where: { id: inactive.id }, data: { isActive: false } });
    const item = { studentId: student.id, applicationId: app.id };

    const blocked = await confirmEnrollment({ items: [item] });
    expect(blocked.success && blocked.data.failed).toMatchObject([{ code: "PRECONDITION" }]);

    const skipped = await confirmEnrollment({ items: [item], skipInactiveCourses: true });
    expect(skipped.success && skipped.data.succeeded).toEqual([student.id]);
    expect(skipped.success && skipped.data.warnings.length).toBeGreaterThan(0);
    const regs = await prisma.registeredCourse.findMany({ where: { enrollment: { studentId: student.id } } });
    expect(regs.map((c) => c.courseId)).toEqual([intake.compulsory.id]);
  });

  it("validates the input", async () => {
    expect(await confirmEnrollment({ items: [] })).toMatchObject({ success: false, code: "VALIDATION" });
  });
});

describe("reverseEnrollment (FR-016)", () => {
  async function enrollmentOf(i: number) {
    return prisma.studentEnrollment.findUniqueOrThrow({
      where: { studentId_sessionId: { studentId: intake.members[i].student.id, sessionId: intake.session.id } },
    });
  }

  it("is ADMIN only", async () => {
    const e = await enrollmentOf(2);
    expect(await reverseEnrollment({ enrollmentId: e.id, reason: "Mistake" })).toMatchObject({
      success: false,
      code: "FORBIDDEN",
    });
  });

  it("refuses once the student has a section", async () => {
    signInAs(intake.admin);
    const e = await enrollmentOf(2);
    const section = await makeSection({ programLevelId: intake.level.id, disciplineId: intake.discipline.id });
    await prisma.studentEnrollment.update({ where: { id: e.id }, data: { sectionId: section.id } });
    expect(await reverseEnrollment({ enrollmentId: e.id, reason: "Mistake" })).toMatchObject({
      success: false,
      code: "PRECONDITION",
    });
    await prisma.studentEnrollment.update({ where: { id: e.id }, data: { sectionId: null } });
  });

  it("refuses once a roll number is issued", async () => {
    signInAs(intake.admin);
    const e = await enrollmentOf(2);
    await prisma.studentEnrollment.update({ where: { id: e.id }, data: { rollNumber: `${e.id}-R` } });
    expect(await reverseEnrollment({ enrollmentId: e.id, reason: "Mistake" })).toMatchObject({
      success: false,
      code: "PRECONDITION",
    });
    await prisma.studentEnrollment.update({ where: { id: e.id }, data: { rollNumber: null } });
  });

  it("requires a reason, then deletes the enrollment and restores ADMITTED", async () => {
    signInAs(intake.admin);
    const e = await enrollmentOf(2);
    expect(await reverseEnrollment({ enrollmentId: e.id, reason: "" })).toMatchObject({
      success: false,
      code: "VALIDATION",
    });
    expect(await reverseEnrollment({ enrollmentId: e.id, reason: "Enrolled by mistake" })).toEqual({
      success: true,
      data: { studentStatus: "ADMITTED" },
    });
    expect(await prisma.studentEnrollment.findUnique({ where: { id: e.id } })).toBeNull();
    expect(await prisma.registeredCourse.count({ where: { enrollmentId: e.id } })).toBe(0);
    const student = await prisma.student.findUniqueOrThrow({ where: { id: intake.members[2].student.id } });
    expect(student.status).toBe("ADMITTED");
    const audit = await prisma.auditLog.findFirst({ where: { entityId: e.id, action: "ENROLLMENT_REVERSED" } });
    expect(audit?.reason).toBe("Enrolled by mistake");
  });

  it("returns NOT_FOUND for an unknown enrollment", async () => {
    signInAs(intake.admin);
    expect(await reverseEnrollment({ enrollmentId: "nope", reason: "x y z" })).toMatchObject({
      success: false,
      code: "NOT_FOUND",
    });
  });
});
