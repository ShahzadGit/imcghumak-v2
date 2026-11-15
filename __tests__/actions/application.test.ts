// ============================================
// T093 [US4]: Integration tests — application submission
// Profile completeness, window date/status, duplicate prevention, maxApps,
// elective min/max, preference uniqueness, ApplicationCourseSelection creation,
// initial ApplicationStatusHistory record
// ============================================

import { afterAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { signInAs } from "../helpers/auth";
import {
  addWindowToFixture,
  cleanupTag,
  createAdmissionFixture,
  createApplication,
  createCourse,
  createDiscipline,
  createStudent,
  createStudentUser,
  createUser,
  daysFromNow,
} from "../helpers/factories";
import { submitApplication } from "@/app/(dashboard)/dashboard/student/admissions/apply/actions";

afterAll(async () => {
  await cleanupTag();
});

describe("successful submission", () => {
  it("creates application with compulsory + selected electives and initial status history", async () => {
    const fx = await createAdmissionFixture({ minElectives: 1, maxElectives: 2 });
    const { user, student } = await createStudentUser();
    signInAs(user);

    const electiveIds = [fx.electives[0].id, fx.electives[1].id];
    const r = await submitApplication({
      admissionWindowId: fx.window.id,
      preferenceOrder: 1,
      selectedElectiveCourseIds: electiveIds,
    });
    expect(r.success).toBe(true);
    if (!r.success) return;
    expect(r.data.coursesSelected).toBe(3);
    expect(r.data.referenceId).toBe(`APP-${r.data.applicationId.slice(-8).toUpperCase()}`);

    const app = await prisma.admissionApplication.findUniqueOrThrow({
      where: { id: r.data.applicationId },
      include: { courseSelections: true, statusHistory: true },
    });
    expect(app).toMatchObject({ studentId: student.id, status: "PENDING", source: "ONLINE", preferenceOrder: 1 });
    const compulsory = app.courseSelections.filter((c) => c.isCompulsory).map((c) => c.courseId);
    const electives = app.courseSelections.filter((c) => !c.isCompulsory).map((c) => c.courseId).sort();
    expect(compulsory).toEqual([fx.compulsory.id]);
    expect(electives).toEqual([...electiveIds].sort());
    expect(app.statusHistory).toHaveLength(1);
    expect(app.statusHistory[0]).toMatchObject({
      fromStatus: null,
      toStatus: "PENDING",
      changedById: null,
      remarks: "Application submitted online",
    });
  });
});

describe("profile completeness", () => {
  it("rejects incomplete profiles", async () => {
    const fx = await createAdmissionFixture({ minElectives: 0, maxElectives: 0 });
    const { user } = await createStudentUser({ complete: false });
    signInAs(user);
    const r = await submitApplication({ admissionWindowId: fx.window.id, preferenceOrder: 1, selectedElectiveCourseIds: [] });
    expect(r.success).toBe(false);
    expect(!r.success && r.error).toMatch(/^Please complete your profile before applying/);
  });

  it("rejects profiles without academic records", async () => {
    const fx = await createAdmissionFixture({ minElectives: 0, maxElectives: 0 });
    const { user, student } = await createStudentUser();
    await prisma.academicRecord.deleteMany({ where: { studentId: student.id } });
    signInAs(user);
    expect(
      await submitApplication({ admissionWindowId: fx.window.id, preferenceOrder: 1, selectedElectiveCourseIds: [] })
    ).toEqual({ success: false, error: "Please add at least one academic record before applying." });
  });

  it("blocks applying while a profile claim is pending", async () => {
    const fx = await createAdmissionFixture({ minElectives: 0, maxElectives: 0 });
    const { user } = await createStudentUser();
    const manual = await createStudent({ userId: null });
    await prisma.profileClaimRequest.create({ data: { claimantUserId: user.id, targetStudentId: manual.id } });
    signInAs(user);
    expect(
      await submitApplication({ admissionWindowId: fx.window.id, preferenceOrder: 1, selectedElectiveCourseIds: [] })
    ).toEqual({
      success: false,
      error: "You have a pending profile claim request. Please wait for it to be resolved before applying.",
    });
  });
});

describe("window status, dates and seats", () => {
  it("rejects a window that is not OPEN", async () => {
    const fx = await createAdmissionFixture({ minElectives: 0, maxElectives: 0, windowStatus: "DRAFT" });
    const { user } = await createStudentUser();
    signInAs(user);
    expect(
      await submitApplication({ admissionWindowId: fx.window.id, preferenceOrder: 1, selectedElectiveCourseIds: [] })
    ).toEqual({ success: false, error: "This admission window is not open" });
  });

  it("rejects an OPEN window outside its date range", async () => {
    const fx = await createAdmissionFixture({ minElectives: 0, maxElectives: 0 });
    await prisma.admissionWindow.update({
      where: { id: fx.window.id },
      data: { startDate: daysFromNow(-10), endDate: daysFromNow(-1) },
    });
    const { user } = await createStudentUser();
    signInAs(user);
    expect(
      await submitApplication({ admissionWindowId: fx.window.id, preferenceOrder: 1, selectedElectiveCourseIds: [] })
    ).toEqual({ success: false, error: "This admission window is outside its date range" });
  });

  it("rejects when approved applications have filled maxSeats", async () => {
    const fx = await createAdmissionFixture({ minElectives: 0, maxElectives: 0, maxSeats: 1 });
    const other = await createStudent();
    await createApplication({ studentId: other.id, admissionWindowId: fx.window.id, status: "APPROVED" });
    const { user } = await createStudentUser();
    signInAs(user);
    expect(
      await submitApplication({ admissionWindowId: fx.window.id, preferenceOrder: 1, selectedElectiveCourseIds: [] })
    ).toEqual({ success: false, error: "No seats available in this window" });
  });
});

describe("duplicate prevention and limits", () => {
  it("rejects the same elective combination twice in one window, allows a different combination", async () => {
    const fx = await createAdmissionFixture({ minElectives: 1, maxElectives: 2, maxApps: 3 });
    const { user } = await createStudentUser();
    signInAs(user);
    const [e1, e2, e3] = fx.electives.map((e) => e.id);

    expect((await submitApplication({ admissionWindowId: fx.window.id, preferenceOrder: 1, selectedElectiveCourseIds: [e1, e2] })).success).toBe(true);
    // Same set in a different order is the same combination
    expect(
      await submitApplication({ admissionWindowId: fx.window.id, preferenceOrder: 2, selectedElectiveCourseIds: [e2, e1] })
    ).toEqual({ success: false, error: "Already applied for this Combination" });
    expect((await submitApplication({ admissionWindowId: fx.window.id, preferenceOrder: 2, selectedElectiveCourseIds: [e1, e3] })).success).toBe(true);
  });

  it("enforces maxApplicationsPerStudent across windows of the same program+session", async () => {
    const fx = await createAdmissionFixture({ minElectives: 0, maxElectives: 0, maxApps: 2 });
    const second = await addWindowToFixture(fx);
    const third = await addWindowToFixture(fx);
    const { user } = await createStudentUser();
    signInAs(user);

    expect((await submitApplication({ admissionWindowId: fx.window.id, preferenceOrder: 1, selectedElectiveCourseIds: [] })).success).toBe(true);
    expect((await submitApplication({ admissionWindowId: second.window.id, preferenceOrder: 2, selectedElectiveCourseIds: [] })).success).toBe(true);
    expect(
      await submitApplication({ admissionWindowId: third.window.id, preferenceOrder: 3, selectedElectiveCourseIds: [] })
    ).toEqual({ success: false, error: "Maximum applications (2) reached for this program in this session" });
  });

  it("enforces unique preference order within a program+session", async () => {
    const fx = await createAdmissionFixture({ minElectives: 0, maxElectives: 0, maxApps: 3 });
    const second = await addWindowToFixture(fx);
    const { user } = await createStudentUser();
    signInAs(user);

    expect((await submitApplication({ admissionWindowId: fx.window.id, preferenceOrder: 1, selectedElectiveCourseIds: [] })).success).toBe(true);
    expect(
      await submitApplication({ admissionWindowId: second.window.id, preferenceOrder: 1, selectedElectiveCourseIds: [] })
    ).toEqual({ success: false, error: "Preference order 1 is already used for another application in this program" });
  });
});

describe("elective validation", () => {
  it("enforces min and max elective counts", async () => {
    const fx = await createAdmissionFixture({ minElectives: 1, maxElectives: 2 });
    const { user } = await createStudentUser();
    signInAs(user);
    expect(
      await submitApplication({ admissionWindowId: fx.window.id, preferenceOrder: 1, selectedElectiveCourseIds: [] })
    ).toEqual({ success: false, error: "Please select at least 1 elective course(s)" });
    expect(
      await submitApplication({
        admissionWindowId: fx.window.id,
        preferenceOrder: 1,
        selectedElectiveCourseIds: fx.electives.map((e) => e.id),
      })
    ).toEqual({ success: false, error: "Please select at most 2 elective course(s)" });
  });

  it("rejects compulsory courses or courses from another discipline passed as electives", async () => {
    const fx = await createAdmissionFixture({ minElectives: 1, maxElectives: 2 });
    const otherDiscipline = await createDiscipline();
    const foreign = await createCourse({
      programId: fx.program.id,
      programLevelId: fx.level.id,
      disciplineIds: [otherDiscipline.id],
      isCompulsory: false,
    });
    const { user } = await createStudentUser();
    signInAs(user);
    const invalid = { success: false, error: "Some selected elective courses are not valid for this discipline" };
    expect(
      await submitApplication({ admissionWindowId: fx.window.id, preferenceOrder: 1, selectedElectiveCourseIds: [fx.compulsory.id] })
    ).toEqual(invalid);
    expect(
      await submitApplication({ admissionWindowId: fx.window.id, preferenceOrder: 1, selectedElectiveCourseIds: [foreign.id] })
    ).toEqual(invalid);
  });
});

describe("access control", () => {
  it("rejects non-student roles", async () => {
    const fx = await createAdmissionFixture({ minElectives: 0, maxElectives: 0 });
    signInAs(fx.admin);
    expect(
      await submitApplication({ admissionWindowId: fx.window.id, preferenceOrder: 1, selectedElectiveCourseIds: [] })
    ).toEqual({ success: false, error: "Forbidden: Student access required" });
  });

  it("rejects STUDENT users without a Student record", async () => {
    const fx = await createAdmissionFixture({ minElectives: 0, maxElectives: 0 });
    const user = await createUser("STUDENT", "orphan");
    signInAs(user);
    expect(
      await submitApplication({ admissionWindowId: fx.window.id, preferenceOrder: 1, selectedElectiveCourseIds: [] })
    ).toEqual({ success: false, error: "Student profile not found" });
  });
});
