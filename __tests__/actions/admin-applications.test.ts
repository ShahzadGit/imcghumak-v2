// ============================================
// T094 [US5/US6]: Integration tests — admin application management
// Dashboard stats (unique applicants), filter/sort/pagination (grouped view),
// approve/reject with status history, bulk ops (atomic, PENDING-only), reprocess,
// maxSeats warning, superseded hiding
// ============================================

import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { signInAs } from "../helpers/auth";
import {
  addWindowToFixture,
  cleanupTag,
  createAdmissionFixture,
  createApplication,
  createStudent,
  createUser,
  daysFromNow,
  makeApprovedApplication,
} from "../helpers/factories";
import {
  getDashboardStats,
  listApplications,
  getApplicationDetail,
  approveApplication,
  rejectApplication,
  bulkApprove,
  bulkReject,
  reprocessApplication,
  getApprovalElectiveOptions,
} from "@/app/(dashboard)/dashboard/admin/admissions/applications/actions";

import type { ListApplicationsInput } from "@/lib/validations/admin-applications";

// ListApplicationsInput is the Zod *output* type (defaults required); the action applies
// defaults itself, so tests pass partial filters like the UI does.
const list = (input: Partial<ListApplicationsInput>) => listApplications(input as ListApplicationsInput);

type Fixture = Awaited<ReturnType<typeof createAdmissionFixture>>;
let fx: Fixture;

beforeAll(async () => {
  fx = await createAdmissionFixture({ minElectives: 0, maxElectives: 0 });
});
beforeEach(() => signInAs(fx.admin));
afterAll(async () => {
  await cleanupTag();
});

async function historyFor(applicationId: string) {
  return prisma.applicationStatusHistory.findMany({ where: { applicationId }, orderBy: { id: "asc" } });
}

describe("access control", () => {
  it("allows STAFF and forbids STUDENT", async () => {
    const staff = await createUser("STAFF", "staff");
    signInAs(staff);
    expect((await getDashboardStats({ sessionId: fx.session.id })).success).toBe(true);

    const student = await createUser("STUDENT", "student");
    signInAs(student);
    expect(await getDashboardStats({})).toEqual({ success: false, error: "Forbidden: Admin/Staff access required" });
  });
});

describe("getDashboardStats — counts unique applicants", () => {
  it("derives one status per student: APPROVED > PENDING > REJECTED", async () => {
    const local = await createAdmissionFixture({ minElectives: 0, maxElectives: 0 });
    const second = await addWindowToFixture(local);
    const [a, b, c] = await Promise.all([createStudent(), createStudent(), createStudent()]);
    // A: approved + pending (counts once, as approved)
    await createApplication({ studentId: a.id, admissionWindowId: local.window.id, preferenceOrder: 1, status: "APPROVED" });
    await createApplication({ studentId: a.id, admissionWindowId: second.window.id, preferenceOrder: 2 });
    // B: pending
    await createApplication({ studentId: b.id, admissionWindowId: local.window.id });
    // C: all rejected
    await createApplication({ studentId: c.id, admissionWindowId: local.window.id, preferenceOrder: 1, status: "REJECTED" });
    await createApplication({ studentId: c.id, admissionWindowId: second.window.id, preferenceOrder: 2, status: "REJECTED" });

    const r = await getDashboardStats({ sessionId: local.session.id });
    expect(r.success).toBe(true);
    if (!r.success) return;
    expect(r.data).toMatchObject({ totalApplications: 3, approved: 1, pending: 1, rejected: 1 });
  });
});

describe("listApplications — grouped view", () => {
  it("groups choices per student, computes merit %, sorts by merit with date tie-break, paginates", async () => {
    const local = await createAdmissionFixture({ minElectives: 0, maxElectives: 0 });
    const second = await addWindowToFixture(local);
    const high = await createStudent({ marks: { obtained: 1000, total: 1100 } }); // 90.91%
    const tieEarly = await createStudent({ marks: { obtained: 880, total: 1100 } }); // 80%
    const tieLate = await createStudent({ marks: { obtained: 800, total: 1000 } }); // 80%
    await createApplication({ studentId: high.id, admissionWindowId: local.window.id, preferenceOrder: 1, applicationDate: daysFromNow(-1) });
    await createApplication({ studentId: high.id, admissionWindowId: second.window.id, preferenceOrder: 2, applicationDate: daysFromNow(-1) });
    await createApplication({ studentId: tieEarly.id, admissionWindowId: local.window.id, applicationDate: daysFromNow(-5) });
    await createApplication({ studentId: tieLate.id, admissionWindowId: local.window.id, applicationDate: daysFromNow(-2) });

    const page1 = await list({
      programId: local.program.id,
      sortBy: "marksObtained",
      sortOrder: "desc",
      page: 1,
      pageSize: 2,
    });
    expect(page1.success).toBe(true);
    if (!page1.success) return;
    expect(page1.data.total).toBe(3);
    expect(page1.data.items.map((i) => i.studentId)).toEqual([high.id, tieEarly.id]);
    expect(page1.data.items[0].meritPercentage).toBe(90.91);
    expect(page1.data.items[0].choices.map((c) => c.preferenceOrder)).toEqual([1, 2]);

    const page2 = await list({
      programId: local.program.id,
      sortBy: "marksObtained",
      sortOrder: "desc",
      page: 2,
      pageSize: 2,
    });
    expect(page2.success && page2.data.items.map((i) => i.studentId)).toEqual([tieLate.id]);

    // windowId filter narrows the visible choices to that window
    const byWindow = await list({ windowId: second.window.id });
    expect(byWindow.success && byWindow.data.items.map((i) => i.studentId)).toEqual([high.id]);
    expect(byWindow.success && byWindow.data.items[0].choices.map((c) => c.windowId)).toEqual([second.window.id]);
  });

  it("hides superseded students from PENDING list and flags superseded choices", async () => {
    const local = await createAdmissionFixture({ minElectives: 0, maxElectives: 0 });
    const second = await addWindowToFixture(local);
    const admitted = await createStudent();
    const waiting = await createStudent();
    await createApplication({ studentId: admitted.id, admissionWindowId: local.window.id, preferenceOrder: 1, status: "APPROVED" });
    const supersededApp = await createApplication({ studentId: admitted.id, admissionWindowId: second.window.id, preferenceOrder: 2 });
    await createApplication({ studentId: waiting.id, admissionWindowId: second.window.id });

    const pending = await list({ programId: local.program.id, status: "PENDING" });
    expect(pending.success && pending.data.items.map((i) => i.studentId)).toEqual([waiting.id]);

    const all = await list({ programId: local.program.id });
    expect(all.success).toBe(true);
    if (!all.success) return;
    const admittedRow = all.data.items.find((i) => i.studentId === admitted.id)!;
    expect(admittedRow.derivedStatus).toBe("APPROVED");
    expect(admittedRow.choices.find((c) => c.id === supersededApp.id)!.isSuperseded).toBe(true);

    const detail = await getApplicationDetail(supersededApp.id);
    expect(detail.success).toBe(true);
    if (!detail.success) return;
    expect(detail.data.allApplicationsByStudent.find((a) => a.id === supersededApp.id)!.isSuperseded).toBe(true);
  });

  it("searches by CNIC and filters by source", async () => {
    const local = await createAdmissionFixture({ minElectives: 0, maxElectives: 0 });
    const s1 = await createStudent();
    const s2 = await createStudent();
    await createApplication({ studentId: s1.id, admissionWindowId: local.window.id, source: "MANUAL" });
    await createApplication({ studentId: s2.id, admissionWindowId: local.window.id, source: "ONLINE" });

    const byCnic = await list({ programId: local.program.id, search: s1.cnic! });
    expect(byCnic.success && byCnic.data.items.map((i) => i.studentId)).toEqual([s1.id]);

    const manual = await list({ programId: local.program.id, source: "MANUAL" });
    expect(manual.success && manual.data.items.map((i) => i.studentId)).toEqual([s1.id]);
  });
});

describe("approve / reject with status history", () => {
  it("approves with history, decision date, and admin attribution", async () => {
    const s = await createStudent();
    const app = await createApplication({ studentId: s.id, admissionWindowId: fx.window.id });
    expect(await approveApplication({ applicationId: app.id, remarks: "Merit" })).toEqual({
      success: true,
      data: { status: "APPROVED", warning: undefined },
    });
    const db = await prisma.admissionApplication.findUniqueOrThrow({ where: { id: app.id } });
    expect(db.status).toBe("APPROVED");
    expect(db.decisionDate).not.toBeNull();
    expect(await historyFor(app.id)).toMatchObject([
      { fromStatus: "PENDING", toStatus: "APPROVED", changedById: fx.admin.id, remarks: "Merit" },
    ]);
  });

  it("warns (but still approves) when the window's maxSeats is already filled", async () => {
    const local = await createAdmissionFixture({ minElectives: 0, maxElectives: 0, maxSeats: 1 });
    const [s1, s2] = [await createStudent(), await createStudent()];
    await createApplication({ studentId: s1.id, admissionWindowId: local.window.id, status: "APPROVED" });
    const app = await createApplication({ studentId: s2.id, admissionWindowId: local.window.id });
    expect(await approveApplication({ applicationId: app.id })).toEqual({
      success: true,
      data: { status: "APPROVED", warning: "This will exceed the seat limit by 1." },
    });
  });

  it("rejects with mandatory remarks and history; not-found for unknown id", async () => {
    const s = await createStudent();
    const app = await createApplication({ studentId: s.id, admissionWindowId: fx.window.id });
    expect(await rejectApplication({ applicationId: app.id, remarks: "" })).toEqual({
      success: false,
      error: "Remarks are required for rejection",
    });
    expect(await rejectApplication({ applicationId: app.id, remarks: "Low marks" })).toEqual({
      success: true,
      data: { status: "REJECTED" },
    });
    expect(await historyFor(app.id)).toMatchObject([{ fromStatus: "PENDING", toStatus: "REJECTED", remarks: "Low marks" }]);
    expect(await rejectApplication({ applicationId: "does-not-exist", remarks: "x" })).toEqual({
      success: false,
      error: "Application not found",
    });
  });
});

describe("bulk operations", () => {
  it("bulk approve processes only PENDING apps, skips processed ones, writes one history row each", async () => {
    const [s1, s2, s3] = await Promise.all([createStudent(), createStudent(), createStudent()]);
    const p1 = await createApplication({ studentId: s1.id, admissionWindowId: fx.window.id });
    const p2 = await createApplication({ studentId: s2.id, admissionWindowId: fx.window.id });
    const done = await createApplication({ studentId: s3.id, admissionWindowId: fx.window.id, status: "REJECTED" });

    const r = await bulkApprove({ applicationIds: [p1.id, p2.id, done.id], remarks: "Batch" });
    expect(r).toEqual({ success: true, data: { processed: 2, skipped: 1, warning: undefined } });

    const apps = await prisma.admissionApplication.findMany({ where: { id: { in: [p1.id, p2.id, done.id] } } });
    const statuses = Object.fromEntries(apps.map((a) => [a.id, a.status]));
    expect(statuses).toEqual({ [p1.id]: "APPROVED", [p2.id]: "APPROVED", [done.id]: "REJECTED" });
    expect(await historyFor(p1.id)).toHaveLength(1);
    expect(await historyFor(p2.id)).toHaveLength(1);
    expect(await historyFor(done.id)).toHaveLength(0);
  });

  it("bulk approve warns when approvals would exceed seat limits", async () => {
    const local = await createAdmissionFixture({ minElectives: 0, maxElectives: 0, maxSeats: 1 });
    const [s1, s2] = [await createStudent(), await createStudent()];
    const a1 = await createApplication({ studentId: s1.id, admissionWindowId: local.window.id });
    const a2 = await createApplication({ studentId: s2.id, admissionWindowId: local.window.id });
    expect(await bulkApprove({ applicationIds: [a1.id, a2.id] })).toEqual({
      success: true,
      data: { processed: 2, skipped: 0, warning: "This bulk approve will exceed seat limits in one or more windows." },
    });
  });

  it("bulk approve reports when everything was already processed (concurrency safety)", async () => {
    const s = await createStudent();
    const a = await createApplication({ studentId: s.id, admissionWindowId: fx.window.id, status: "APPROVED" });
    expect(await bulkApprove({ applicationIds: [a.id] })).toEqual({
      success: true,
      data: { processed: 0, skipped: 1, warning: "All selected applications were already processed." },
    });
  });

  it("bulk reject applies shared remarks and skips non-PENDING", async () => {
    const [s1, s2] = [await createStudent(), await createStudent()];
    const p = await createApplication({ studentId: s1.id, admissionWindowId: fx.window.id });
    const approved = await createApplication({ studentId: s2.id, admissionWindowId: fx.window.id, status: "APPROVED" });
    expect(await bulkReject({ applicationIds: [p.id, approved.id], remarks: "Seats full" })).toEqual({
      success: true,
      data: { processed: 1, skipped: 1 },
    });
    expect((await prisma.admissionApplication.findUniqueOrThrow({ where: { id: p.id } })).remarks).toBe("Seats full");
    expect((await prisma.admissionApplication.findUniqueOrThrow({ where: { id: approved.id } })).status).toBe("APPROVED");
    expect(await historyFor(p.id)).toMatchObject([{ fromStatus: "PENDING", toStatus: "REJECTED", remarks: "Seats full" }]);
  });
});

describe("reprocessApplication", () => {
  it("changes a decided application and records the transition with a default remark", async () => {
    const s = await createStudent();
    const app = await createApplication({ studentId: s.id, admissionWindowId: fx.window.id, status: "APPROVED" });
    expect(await reprocessApplication({ applicationId: app.id, newStatus: "REJECTED" })).toEqual({
      success: true,
      data: { status: "REJECTED" },
    });
    expect(await historyFor(app.id)).toMatchObject([
      {
        fromStatus: "APPROVED",
        toStatus: "REJECTED",
        changedById: fx.admin.id,
        remarks: "Reprocessed from APPROVED to REJECTED",
      },
    ]);
  });
});

describe("getApplicationDetail", () => {
  it("returns not-found and validates the id", async () => {
    expect(await getApplicationDetail("missing")).toEqual({ success: false, error: "Application not found" });
    expect(await getApplicationDetail("")).toEqual({ success: false, error: "Application ID is required" });
  });
});

// ============================================
// 004-academic-setup T017: approval fixes the elective combination (FR-017, Risk 1)
// Existing 002 cases above must stay unchanged.
// ============================================
describe("approve with electives (004 FR-017)", () => {
  async function pendingWithSelections(local: Fixture, electiveIdx: number[]) {
    const s = await createStudent();
    return makeApprovedApplication({
      studentId: s.id,
      windowId: local.window.id,
      compulsoryIds: [local.compulsory.id],
      electiveIds: electiveIdx.map((i) => local.electives[i].id),
      status: "PENDING",
    });
  }
  async function selections(applicationId: string) {
    return prisma.applicationCourseSelection.findMany({ where: { applicationId }, orderBy: { courseId: "asc" } });
  }

  it("approving without electiveCourseIds approves the requested courses unchanged", async () => {
    const local = await createAdmissionFixture({ minElectives: 1, maxElectives: 2 });
    const app = await pendingWithSelections(local, [0, 1]);
    const r = await approveApplication({ applicationId: app.id });
    expect(r).toEqual({ success: true, data: { status: "APPROVED", warning: undefined } });
    const rows = await selections(app.id);
    expect(rows.every((row) => row.isApproved && row.isRequested)).toBe(true);
  });

  it("approves an adjusted set: dropped rows unapproved, added rows marked not requested", async () => {
    const local = await createAdmissionFixture({ minElectives: 1, maxElectives: 2 });
    const app = await pendingWithSelections(local, [0, 1]);
    const r = await approveApplication({
      applicationId: app.id,
      electiveCourseIds: [local.electives[1].id, local.electives[2].id],
    });
    expect(r.success).toBe(true);
    if (!r.success) return;
    expect(r.data.approvedElectives?.map((e) => [e.courseId, e.addedByApprover])).toEqual(
      expect.arrayContaining([
        [local.electives[1].id, false],
        [local.electives[2].id, true],
      ])
    );
    const byCourse = Object.fromEntries((await selections(app.id)).map((row) => [row.courseId, row]));
    expect(byCourse[local.compulsory.id]).toMatchObject({ isApproved: true, isRequested: true });
    expect(byCourse[local.electives[0].id]).toMatchObject({ isApproved: false, isRequested: true });
    expect(byCourse[local.electives[1].id]).toMatchObject({ isApproved: true, isRequested: true });
    expect(byCourse[local.electives[2].id]).toMatchObject({ isApproved: true, isRequested: false });

    const audit = await prisma.auditLog.findMany({ where: { entityType: "AdmissionApplication", entityId: app.id } });
    expect(audit.map((a) => a.action)).toContain("APPLICATION_ELECTIVES_APPROVED");
    expect(await historyFor(app.id)).toMatchObject([{ toStatus: "APPROVED" }]);
  });

  it("refuses an elective count outside the discipline's min/max and leaves the application PENDING", async () => {
    const local = await createAdmissionFixture({ minElectives: 1, maxElectives: 2 });
    const app = await pendingWithSelections(local, [0]);
    const tooMany = await approveApplication({
      applicationId: app.id,
      electiveCourseIds: local.electives.map((e) => e.id),
    });
    expect(tooMany).toMatchObject({ success: false, code: "VALIDATION" });
    const none = await approveApplication({ applicationId: app.id, electiveCourseIds: [] });
    expect(none).toMatchObject({ success: false, code: "VALIDATION" });
    const db = await prisma.admissionApplication.findUniqueOrThrow({ where: { id: app.id } });
    expect(db.status).toBe("PENDING");
  });

  it("refuses a course from another discipline or a compulsory course as an elective", async () => {
    const local = await createAdmissionFixture({ minElectives: 1, maxElectives: 2 });
    const other = await createAdmissionFixture({ minElectives: 1, maxElectives: 2 });
    const app = await pendingWithSelections(local, [0]);
    expect(
      await approveApplication({ applicationId: app.id, electiveCourseIds: [other.electives[0].id] })
    ).toMatchObject({ success: false, code: "VALIDATION" });
    expect(
      await approveApplication({ applicationId: app.id, electiveCourseIds: [local.compulsory.id] })
    ).toMatchObject({ success: false, code: "VALIDATION" });
  });

  it("lets STAFF approve with electives and forbids FACULTY", async () => {
    const local = await createAdmissionFixture({ minElectives: 1, maxElectives: 2 });
    const app = await pendingWithSelections(local, [0]);
    signInAs(await createUser("FACULTY", "faculty"));
    expect(await approveApplication({ applicationId: app.id })).toMatchObject({ success: false, code: "FORBIDDEN" });
    signInAs(await createUser("STAFF", "staff"));
    expect(
      await approveApplication({ applicationId: app.id, electiveCourseIds: [local.electives[2].id] })
    ).toMatchObject({ success: true });
  });

  it("bulk approve marks the requested courses as the approved combination", async () => {
    const local = await createAdmissionFixture({ minElectives: 1, maxElectives: 2 });
    const app = await pendingWithSelections(local, [1]);
    expect((await bulkApprove({ applicationIds: [app.id] })).success).toBe(true);
    expect((await selections(app.id)).every((row) => row.isApproved)).toBe(true);
  });

  it("returns the elective options for the approve dialog", async () => {
    const local = await createAdmissionFixture({ minElectives: 1, maxElectives: 2 });
    const app = await pendingWithSelections(local, [0, 2]);
    const r = await getApprovalElectiveOptions(app.id);
    expect(r.success).toBe(true);
    if (!r.success) return;
    expect(r.data).toMatchObject({ minElectives: 1, maxElectives: 2 });
    expect(r.data.options.map((o) => o.courseId).sort()).toEqual(local.electives.map((e) => e.id).sort());
    expect(r.data.requestedIds.sort()).toEqual([local.electives[0].id, local.electives[2].id].sort());
  });
});
