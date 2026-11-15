// ============================================
// T095 [US5A]: Integration tests — manual entry + profile claim flow
// Create manual Student+Application, CNIC duplicate detection, claim request
// creation (registration flow), approve claim linking, reject claim → new Student
// ============================================

import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { signInAs } from "../helpers/auth";
import {
  addWindowToFixture,
  cleanupTag,
  createAdmissionFixture,
  createStudent,
  createStudentUser,
  createUser,
  tagged,
  uniqueCnic,
} from "../helpers/factories";
import {
  checkCnicExists,
  createManualEntry,
  createManualApplicationForExisting,
} from "@/app/(dashboard)/dashboard/admin/admissions/manual-entry/actions";
import { approveClaim, rejectClaim } from "@/app/(dashboard)/dashboard/admin/admissions/claims/actions";
import { searchByCnic, submitClaimRequest } from "@/app/(dashboard)/dashboard/student/claim/actions";
import { savePersonalInfo } from "@/app/(dashboard)/dashboard/student/profile/actions";

type Fixture = Awaited<ReturnType<typeof createAdmissionFixture>>;
let fx: Fixture;

beforeAll(async () => {
  fx = await createAdmissionFixture({ minElectives: 1, maxElectives: 2, maxApps: 3 });
});
beforeEach(() => signInAs(fx.admin));
afterAll(async () => {
  await cleanupTag();
});

function manualInput(overrides: Partial<Parameters<typeof createManualEntry>[0]> = {}) {
  return {
    fullName: tagged("Manual Applicant"),
    dob: new Date("2008-02-02"),
    gender: "FEMALE" as const,
    cnic: uniqueCnic(),
    contact: "03001231234",
    guardianName: "Manual Guardian",
    guardianContact: "03004564567",
    academicRecords: [
      { degreeName: "Matric", boardName: "FBISE", passingYear: 2024, totalMarks: 1100, marksObtained: 950 },
    ],
    choices: [
      { admissionWindowId: fx.window.id, preferenceOrder: 1, selectedElectiveCourseIds: [fx.electives[0].id] },
    ],
    ...overrides,
  };
}

describe("createManualEntry", () => {
  it("creates an unlinked Student, academic records, MANUAL application, course selections and history", async () => {
    const input = manualInput();
    const r = await createManualEntry(input);
    expect(r.success).toBe(true);
    if (!r.success) return;
    expect(r.data.applications).toHaveLength(1);

    const student = await prisma.student.findUniqueOrThrow({
      where: { id: r.data.studentId },
      include: {
        academicRecords: true,
        admissionApplications: { include: { courseSelections: true, statusHistory: true } },
      },
    });
    expect(student).toMatchObject({ userId: null, status: "APPLICANT", cnic: input.cnic });
    expect(student.academicRecords).toHaveLength(1);
    const app = student.admissionApplications[0];
    expect(app).toMatchObject({ source: "MANUAL", status: "PENDING", preferenceOrder: 1 });
    expect(app.courseSelections.map((c) => [c.courseId, c.isCompulsory]).sort()).toEqual(
      [
        [fx.compulsory.id, true],
        [fx.electives[0].id, false],
      ].sort()
    );
    expect(app.statusHistory).toMatchObject([
      { fromStatus: null, toStatus: "PENDING", changedById: fx.admin.id, remarks: "Manual entry by admin" },
    ]);
  });

  it("detects duplicate CNIC (P2002) and points admin to the existing-student flow", async () => {
    const existing = await createStudent();
    expect(await createManualEntry(manualInput({ cnic: existing.cnic! }))).toEqual({
      success: false,
      error: "A student with this CNIC already exists. Use 'Add application for existing student' instead.",
    });
  });

  it("rejects duplicate window+preference within the same submission", async () => {
    const choice = { admissionWindowId: fx.window.id, preferenceOrder: 1, selectedElectiveCourseIds: [fx.electives[0].id] };
    expect(await createManualEntry(manualInput({ choices: [choice, { ...choice }] }))).toEqual({
      success: false,
      error: "Duplicate window + preference combination in choices",
    });
  });

  it("applies the same choice validation as online (elective limits, window status)", async () => {
    expect(
      await createManualEntry(
        manualInput({ choices: [{ admissionWindowId: fx.window.id, preferenceOrder: 1, selectedElectiveCourseIds: [] }] })
      )
    ).toEqual({ success: false, error: "Choice 1: Select at least 1 elective(s)" });

    const closed = await addWindowToFixture(fx, { status: "CLOSED" });
    expect(
      await createManualEntry(
        manualInput({ choices: [{ admissionWindowId: closed.window.id, preferenceOrder: 1, selectedElectiveCourseIds: [] }] })
      )
    ).toEqual({ success: false, error: "Choice 1: Window is not open for applications" });
  });

  it("is atomic: a failed manual entry leaves no Student behind", async () => {
    const existing = await createStudent();
    const name = tagged("Atomic Check");
    await createManualEntry(manualInput({ fullName: name, cnic: existing.cnic! }));
    expect(await prisma.student.count({ where: { fullName: name } })).toBe(0);
  });
});

describe("checkCnicExists", () => {
  it("reports existence with linked status and application count", async () => {
    const created = await createManualEntry(manualInput());
    if (!created.success) throw new Error(created.error);
    const student = await prisma.student.findUniqueOrThrow({ where: { id: created.data.studentId } });

    const r = await checkCnicExists(student.cnic!);
    expect(r).toEqual({
      success: true,
      data: {
        exists: true,
        student: { id: student.id, fullName: student.fullName, userId: null, cnic: student.cnic, applicationCount: 1 },
      },
    });
    expect(await checkCnicExists(uniqueCnic())).toEqual({ success: true, data: { exists: false } });
    expect(await checkCnicExists("123")).toEqual({ success: false, error: "CNIC must be exactly 13 digits" });
  });
});

describe("createManualApplicationForExisting", () => {
  it("adds a MANUAL application for an existing student", async () => {
    const second = await addWindowToFixture(fx);
    const student = await createStudent();
    const r = await createManualApplicationForExisting({
      studentId: student.id,
      choices: [{ admissionWindowId: second.window.id, preferenceOrder: 1, selectedElectiveCourseIds: [] }],
    });
    expect(r.success).toBe(true);
    const apps = await prisma.admissionApplication.findMany({ where: { studentId: student.id } });
    expect(apps).toHaveLength(1);
    expect(apps[0].source).toBe("MANUAL");
  });
});

describe("claim flow", () => {
  it("registration flow: CNIC match → CLAIM_AVAILABLE → search → submit claim (one pending at a time)", async () => {
    const manual = await createStudent({ userId: null });
    const { user } = await createStudentUser({ complete: false });
    signInAs(user);

    const save = await savePersonalInfo({ fullName: "Claimant", dob: "2008-01-01", gender: "FEMALE", cnic: manual.cnic });
    expect(save).toMatchObject({ success: false, error: "CLAIM_AVAILABLE", claimable: { studentId: manual.id } });

    const search = await searchByCnic(manual.cnic!);
    expect(search.success && search.data?.studentId).toBe(manual.id);

    const submit = await submitClaimRequest(manual.id);
    expect(submit.success).toBe(true);
    if (!submit.success) return;
    const claim = await prisma.profileClaimRequest.findUniqueOrThrow({ where: { id: submit.data.claimId } });
    expect(claim).toMatchObject({ claimantUserId: user.id, targetStudentId: manual.id, status: "PENDING" });

    expect(await submitClaimRequest(manual.id)).toEqual({
      success: false,
      error: "You already have a pending claim request. Please wait for admin review.",
    });
  });

  it("refuses claims on profiles already linked to an account, and invalid ids", async () => {
    const linked = await createStudentUser();
    const { user } = await createStudentUser({ complete: false });
    signInAs(user);
    expect(await submitClaimRequest(linked.student.id)).toEqual({
      success: false,
      error: "This profile is already linked to another account",
    });
    expect(await submitClaimRequest("not-a-cuid")).toEqual({ success: false, error: "A valid student ID is required" });
  });

  it("approve: links target profile to claimant, removes claimant's placeholder, auto-rejects competing claims", async () => {
    const manual = await createStudent({ userId: null });
    const claimant = await createStudentUser({ complete: false });
    const rival = await createUser("STUDENT", "rival");
    const claim = await prisma.profileClaimRequest.create({
      data: { claimantUserId: claimant.user.id, targetStudentId: manual.id },
    });
    const rivalClaim = await prisma.profileClaimRequest.create({
      data: { claimantUserId: rival.id, targetStudentId: manual.id },
    });

    expect(await approveClaim(claim.id)).toEqual({ success: true, data: { studentId: manual.id } });

    expect((await prisma.student.findUniqueOrThrow({ where: { id: manual.id } })).userId).toBe(claimant.user.id);
    expect(await prisma.student.findUnique({ where: { id: claimant.student.id } })).toBeNull();
    expect(await prisma.profileClaimRequest.findUniqueOrThrow({ where: { id: claim.id } })).toMatchObject({
      status: "APPROVED",
      reviewedById: fx.admin.id,
    });
    expect((await prisma.profileClaimRequest.findUniqueOrThrow({ where: { id: rivalClaim.id } })).status).toBe("REJECTED");

    expect(await approveClaim(claim.id)).toEqual({ success: false, error: "Claim is already approved" });
  });

  it("reject: creates a fresh Student (no CNIC) for a claimant without one", async () => {
    const manual = await createStudent({ userId: null });
    const claimantUser = await createUser("STUDENT", "claimant");
    const claim = await prisma.profileClaimRequest.create({
      data: { claimantUserId: claimantUser.id, targetStudentId: manual.id },
    });

    const r = await rejectClaim(claim.id);
    expect(r.success).toBe(true);
    if (!r.success) return;
    const created = await prisma.student.findUniqueOrThrow({ where: { id: r.data.newStudentId } });
    expect(created).toMatchObject({ userId: claimantUser.id, fullName: claimantUser.name, cnic: null, status: "APPLICANT" });
    expect((await prisma.student.findUniqueOrThrow({ where: { id: manual.id } })).userId).toBeNull();
    expect((await prisma.profileClaimRequest.findUniqueOrThrow({ where: { id: claim.id } })).status).toBe("REJECTED");
  });

  it("reject: reuses the claimant's existing Student record", async () => {
    const manual = await createStudent({ userId: null });
    const claimant = await createStudentUser({ complete: false });
    const claim = await prisma.profileClaimRequest.create({
      data: { claimantUserId: claimant.user.id, targetStudentId: manual.id },
    });
    expect(await rejectClaim(claim.id)).toEqual({ success: true, data: { newStudentId: claimant.student.id } });
  });

  it("admin claim actions validate the claim id and require admin/staff", async () => {
    expect(await approveClaim("bad id")).toEqual({ success: false, error: "A valid claim ID is required" });
    const student = await createUser("STUDENT", "notadmin");
    signInAs(student);
    expect(await rejectClaim("ckabcdefghijklmnopqrstuv")).toEqual({
      success: false,
      error: "Forbidden: Admin/Staff access required",
    });
  });
});
