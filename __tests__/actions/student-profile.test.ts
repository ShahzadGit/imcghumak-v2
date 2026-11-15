// ============================================
// T091 [US3A]: Integration tests — student profile actions
// Per-tab save, profile lock when status ≠ APPLICANT, admin override, CNIC uniqueness
// ============================================

import { afterAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { signInAs, signOutUser } from "../helpers/auth";
import {
  cleanupTag,
  createStudent,
  createStudentUser,
  createUser,
  uniqueCnic,
} from "../helpers/factories";
import {
  getProfile,
  savePersonalInfo,
  saveContact,
  saveGuardian,
  addAcademicRecord,
  updateAcademicRecord,
  deleteAcademicRecord,
  adminEditProfile,
} from "@/app/(dashboard)/dashboard/student/profile/actions";

afterAll(async () => {
  await cleanupTag();
});

const personal = (cnic: string) => ({
  fullName: "Profile Tester",
  dob: "2008-03-15",
  gender: "FEMALE",
  cnic,
});

const record = { degreeName: "Matric", boardName: "FBISE", passingYear: 2024, totalMarks: 1100, marksObtained: 1000 };

describe("per-tab save and completion tracking", () => {
  it("saves each tab independently and reports completion", async () => {
    const { user, student } = await createStudentUser({ complete: false });
    signInAs(user);

    let profile = await getProfile();
    expect(profile.success && profile.data.isComplete).toBe(false);

    const cnic = uniqueCnic();
    expect(await savePersonalInfo(personal(cnic))).toEqual({ success: true, data: undefined });
    profile = await getProfile();
    expect(profile.success && profile.data.tabCompletion).toMatchObject({
      personal: true,
      contact: false,
      guardian: false,
      academicRecords: false,
    });

    expect((await saveContact({ contact: "03001112222", contactWtp: "", presentAddress: "Humak" })).success).toBe(true);
    expect((await saveGuardian({ guardianName: "Guardian One", guardianContact: "03003334444" })).success).toBe(true);
    expect((await addAcademicRecord(record)).success).toBe(true);

    profile = await getProfile();
    expect(profile.success).toBe(true);
    if (!profile.success) return;
    expect(profile.data.isComplete).toBe(true);
    expect(profile.data.cnic).toBe(cnic);

    const db = await prisma.student.findUniqueOrThrow({ where: { id: student.id } });
    expect(db.contactWtp).toBeNull(); // empty string normalized to null
    expect(db.presentAddress).toBe("Humak");
  });

  it("returns Zod error message for invalid tab input", async () => {
    const { user } = await createStudentUser({ complete: false });
    signInAs(user);
    expect(await saveContact({ contact: "12" })).toEqual({
      success: false,
      error: "Phone number must be at least 7 digits",
    });
    expect(await addAcademicRecord({ ...record, marksObtained: 1200 })).toEqual({
      success: false,
      error: "Marks obtained cannot exceed total marks",
    });
  });
});

describe("academic record ownership", () => {
  it("updates/deletes own records and refuses another student's record", async () => {
    const owner = await createStudentUser();
    const other = await createStudentUser();
    const ownRecordId = owner.student.academicRecords[0].id;
    const otherRecordId = other.student.academicRecords[0].id;

    signInAs(owner.user);
    expect((await updateAcademicRecord({ ...record, id: ownRecordId, marksObtained: 1050 })).success).toBe(true);
    expect((await prisma.academicRecord.findUniqueOrThrow({ where: { id: ownRecordId } })).marksObtained).toBe(1050);

    expect(await updateAcademicRecord({ ...record, id: otherRecordId })).toEqual({
      success: false,
      error: "Academic record not found",
    });
    expect(await deleteAcademicRecord({ id: otherRecordId })).toEqual({
      success: false,
      error: "Academic record not found",
    });
    expect(await prisma.academicRecord.findUnique({ where: { id: otherRecordId } })).not.toBeNull();

    expect((await deleteAcademicRecord({ id: ownRecordId })).success).toBe(true);
    expect(await prisma.academicRecord.findUnique({ where: { id: ownRecordId } })).toBeNull();
  });
});

describe("profile lock", () => {
  it.each(["ADMITTED", "ENROLLED", "REJECTED"] as const)(
    "blocks edits when status is %s",
    async (status) => {
      const { user } = await createStudentUser({ status });
      signInAs(user);
      const expected = { success: false, error: "Profile is locked. Only APPLICANT status allows editing." };
      expect(await saveContact({ contact: "03009998888" })).toEqual(expected);
      expect(await savePersonalInfo(personal(uniqueCnic()))).toEqual(expected);
      expect(await addAcademicRecord(record)).toEqual(expected);
    }
  );

  it("blocks edits on an admin-created profile linked via an approved claim", async () => {
    const { user, student } = await createStudentUser();
    const reviewer = await createUser("ADMIN", "reviewer");
    await prisma.profileClaimRequest.create({
      data: {
        claimantUserId: user.id,
        targetStudentId: student.id,
        status: "APPROVED",
        reviewedById: reviewer.id,
        reviewedAt: new Date(),
      },
    });
    signInAs(user);
    expect(await saveContact({ contact: "03009998888" })).toEqual({
      success: false,
      error: "Profile is locked. This profile was created by the administration and cannot be edited.",
    });
    const profile = await getProfile();
    expect(profile.success && profile.data.profileLocked).toBe(true);
  });

  it("returns not-found when the user has no Student record", async () => {
    const user = await createUser("STUDENT", "nostudent");
    signInAs(user);
    expect(await saveContact({ contact: "03001234567" })).toEqual({
      success: false,
      error: "Student profile not found",
    });
  });
});

describe("CNIC uniqueness", () => {
  it("rejects a CNIC owned by another registered student", async () => {
    const taken = await createStudentUser();
    const { user } = await createStudentUser({ complete: false });
    signInAs(user);
    expect(await savePersonalInfo(personal(taken.student.cnic!))).toEqual({
      success: false,
      error: "This CNIC is already registered to another student",
    });
  });

  it("offers CLAIM_AVAILABLE when the CNIC belongs to a manual (unlinked) profile", async () => {
    const manual = await createStudent({ userId: null });
    const { user } = await createStudentUser({ complete: false });
    signInAs(user);
    const r = await savePersonalInfo(personal(manual.cnic!));
    expect(r.success).toBe(false);
    expect(r).toMatchObject({
      error: "CLAIM_AVAILABLE",
      claimable: { studentId: manual.id, cnic: manual.cnic, fullName: manual.fullName, applicationCount: 0 },
    });
  });

  it("allows re-saving the student's own CNIC", async () => {
    const { user, student } = await createStudentUser();
    signInAs(user);
    expect((await savePersonalInfo(personal(student.cnic!))).success).toBe(true);
  });
});

describe("admin override (adminEditProfile)", () => {
  it("lets ADMIN and STAFF edit a locked profile", async () => {
    const { student } = await createStudentUser({ status: "ENROLLED" });
    const staff = await createUser("STAFF", "staff");
    signInAs(staff);
    expect(await adminEditProfile({ studentId: student.id, contact: "03110000000", presentAddress: "" })).toEqual({
      success: true,
      data: undefined,
    });
    const db = await prisma.student.findUniqueOrThrow({ where: { id: student.id } });
    expect(db.contact).toBe("03110000000");
    expect(db.presentAddress).toBeNull();
  });

  it("enforces CNIC uniqueness, requires at least one field, and rejects non-admins", async () => {
    const a = await createStudentUser();
    const b = await createStudentUser();
    const admin = await createUser("ADMIN", "admin");
    signInAs(admin);
    expect(await adminEditProfile({ studentId: a.student.id, cnic: b.student.cnic })).toEqual({
      success: false,
      error: "This CNIC is already registered to another student",
    });
    expect(await adminEditProfile({ studentId: a.student.id })).toEqual({
      success: false,
      error: "No fields to update",
    });
    expect(await adminEditProfile({ studentId: "missing-id", fullName: "Nobody Here" })).toEqual({
      success: false,
      error: "Student not found",
    });

    signInAs(a.user);
    expect(await adminEditProfile({ studentId: b.student.id, fullName: "Hijack Attempt" })).toEqual({
      success: false,
      error: "Unauthorized",
    });
    signOutUser();
    expect(await adminEditProfile({ studentId: b.student.id, fullName: "Anon" })).toEqual({
      success: false,
      error: "Unauthorized",
    });
  });
});
