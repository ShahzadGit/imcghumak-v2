// ============================================
// T096 [US7]: Integration tests — merit list actions
// Ranking by marks DESC + applicationDate ASC, N/A marks at bottom, shared ranks,
// approve top N atomicity, manual override
// ============================================

import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { signInAs } from "../helpers/auth";
import {
  cleanupTag,
  createAdmissionFixture,
  createApplication,
  createStudent,
  daysFromNow,
} from "../helpers/factories";
import {
  generateMeritList,
  approveTopN,
  meritOverride,
  getClosedWindows,
} from "@/app/(dashboard)/dashboard/admin/admissions/merit/actions";

let currentAdmin: { id: string; role: "ADMIN" } | null = null;

async function closedFixture(maxSeats: number | null = null) {
  const fx = await createAdmissionFixture({ minElectives: 0, maxElectives: 0, windowStatus: "CLOSED", maxSeats });
  currentAdmin = { id: fx.admin.id, role: "ADMIN" };
  signInAs(currentAdmin);
  return fx;
}

beforeEach(() => {
  if (currentAdmin) signInAs(currentAdmin);
});
afterAll(async () => {
  await cleanupTag();
});

describe("generateMeritList", () => {
  it("ranks by percentage DESC, ties by earlier application date, shared rank for ties, N/A last", async () => {
    const fx = await closedFixture();
    const top = await createStudent({ marks: { obtained: 1045, total: 1100 } }); // 95%
    const tieEarly = await createStudent({ marks: { obtained: 880, total: 1100 } }); // 80%
    const tieLate = await createStudent({ marks: { obtained: 400, total: 500 } }); // 80%
    const lower = await createStudent({ marks: { obtained: 770, total: 1100 } }); // 70%
    const noMarks = await createStudent({ marks: { obtained: null, total: null } }); // N/A

    const w = fx.window.id;
    await createApplication({ studentId: noMarks.id, admissionWindowId: w, applicationDate: daysFromNow(-10) });
    await createApplication({ studentId: tieLate.id, admissionWindowId: w, applicationDate: daysFromNow(-1) });
    await createApplication({ studentId: lower.id, admissionWindowId: w, applicationDate: daysFromNow(-2), status: "REJECTED" });
    await createApplication({ studentId: tieEarly.id, admissionWindowId: w, applicationDate: daysFromNow(-5) });
    await createApplication({ studentId: top.id, admissionWindowId: w, applicationDate: daysFromNow(-3) });

    const r = await generateMeritList({ windowId: w });
    expect(r.success).toBe(true);
    if (!r.success) return;

    expect(r.data.entries.map((e) => [e.studentId, e.rank])).toEqual([
      [top.id, 1],
      [tieEarly.id, 2],
      [tieLate.id, 2], // shared rank
      [lower.id, 4],
      [noMarks.id, 5],
    ]);
    expect(r.data.entries[0].percentage).toBeCloseTo(95, 5);
    expect(r.data.entries[4]).toMatchObject({ percentage: null, marksObtained: null });
    expect(r.data).toMatchObject({ totalPending: 4, totalApproved: 0, totalRejected: 1 });
  });

  it("uses the student's best academic record", async () => {
    const fx = await closedFixture();
    const s = await createStudent({ marks: { obtained: 600, total: 1100 } });
    await prisma.academicRecord.create({
      data: { studentId: s.id, degreeName: "HSSC", totalMarks: 1100, marksObtained: 990 },
    });
    await createApplication({ studentId: s.id, admissionWindowId: fx.window.id });
    const r = await generateMeritList({ windowId: fx.window.id });
    expect(r.success && r.data.entries[0]).toMatchObject({ marksObtained: 990, degreeName: "HSSC" });
  });

  it("only works for CLOSED windows", async () => {
    const fx = await createAdmissionFixture({ minElectives: 0, maxElectives: 0, windowStatus: "OPEN" });
    currentAdmin = { id: fx.admin.id, role: "ADMIN" };
    signInAs(currentAdmin);
    expect(await generateMeritList({ windowId: fx.window.id })).toEqual({
      success: false,
      error: "Merit list can only be generated for CLOSED windows",
    });
    expect(await generateMeritList({ windowId: 2_000_000_000 })).toEqual({ success: false, error: "Window not found" });
  });

  it("getClosedWindows lists the fixture's CLOSED window", async () => {
    const fx = await closedFixture();
    const r = await getClosedWindows();
    expect(r.success && r.data.some((w) => w.id === fx.window.id)).toBe(true);
  });
});

describe("approveTopN", () => {
  // spec.md US7 #3: "the top N PENDING applications are approved and the rest remain PENDING"
  it("approves the top N PENDING apps in rank order (skipping decided ones) atomically with history", async () => {
    const fx = await closedFixture();
    const first = await createStudent({ marks: { obtained: 1000, total: 1100 } });
    const second = await createStudent({ marks: { obtained: 900, total: 1100 } });
    const third = await createStudent({ marks: { obtained: 800, total: 1100 } });
    const fourth = await createStudent({ marks: { obtained: 700, total: 1100 } });
    const alreadyApproved = await createApplication({ studentId: first.id, admissionWindowId: fx.window.id, status: "APPROVED" });
    const p2 = await createApplication({ studentId: second.id, admissionWindowId: fx.window.id });
    const p3 = await createApplication({ studentId: third.id, admissionWindowId: fx.window.id });
    const p4 = await createApplication({ studentId: fourth.id, admissionWindowId: fx.window.id });

    const r = await approveTopN({ windowId: fx.window.id, count: 2, remarks: "Round 1" });
    expect(r).toEqual({ success: true, data: { processed: 2, skipped: 1, warning: undefined } });

    const apps = await prisma.admissionApplication.findMany({
      where: { id: { in: [alreadyApproved.id, p2.id, p3.id, p4.id] } },
      include: { statusHistory: true },
    });
    const byId = Object.fromEntries(apps.map((a) => [a.id, a]));
    expect(byId[p2.id].status).toBe("APPROVED");
    expect(byId[p3.id].status).toBe("APPROVED");
    expect(byId[p2.id].statusHistory).toMatchObject([
      { fromStatus: "PENDING", toStatus: "APPROVED", changedById: fx.admin.id, remarks: "[Merit Top 2] Round 1" },
    ]);
    // Rest remain PENDING — not auto-rejected
    expect(byId[p4.id].status).toBe("PENDING");
    expect(byId[p4.id].statusHistory).toHaveLength(0);
    expect(byId[alreadyApproved.id].statusHistory).toHaveLength(0);
  });

  it("count=1 approves only the highest-ranked PENDING application", async () => {
    const fx = await closedFixture();
    const a = await createStudent({ marks: { obtained: 1000, total: 1100 } });
    const b = await createStudent({ marks: { obtained: 900, total: 1100 } });
    const top = await createApplication({ studentId: a.id, admissionWindowId: fx.window.id });
    const next = await createApplication({ studentId: b.id, admissionWindowId: fx.window.id });
    expect(await approveTopN({ windowId: fx.window.id, count: 1 })).toEqual({
      success: true,
      data: { processed: 1, skipped: 0, warning: undefined },
    });
    expect((await prisma.admissionApplication.findUniqueOrThrow({ where: { id: top.id } })).status).toBe("APPROVED");
    expect((await prisma.admissionApplication.findUniqueOrThrow({ where: { id: next.id } })).status).toBe("PENDING");
  });

  it("warns when approvals exceed maxSeats", async () => {
    const fx = await closedFixture(1);
    const a = await createStudent({ marks: { obtained: 1000, total: 1100 } });
    const b = await createStudent({ marks: { obtained: 900, total: 1100 } });
    await createApplication({ studentId: a.id, admissionWindowId: fx.window.id });
    await createApplication({ studentId: b.id, admissionWindowId: fx.window.id });
    expect(await approveTopN({ windowId: fx.window.id, count: 2 })).toEqual({
      success: true,
      data: { processed: 2, skipped: 0, warning: "This will result in 2 approvals, exceeding the seat limit of 1." },
    });
  });

  it("reports when no PENDING applications are in the top ranks", async () => {
    const fx = await closedFixture();
    const s = await createStudent();
    await createApplication({ studentId: s.id, admissionWindowId: fx.window.id, status: "REJECTED" });
    expect(await approveTopN({ windowId: fx.window.id, count: 5 })).toEqual({
      success: true,
      data: { processed: 0, skipped: 1, warning: "No PENDING applications found in the top ranks." },
    });
  });
});

describe("meritOverride", () => {
  it("approves/rejects an individual entry with [Merit Override] history", async () => {
    const fx = await closedFixture();
    const s = await createStudent();
    const app = await createApplication({ studentId: s.id, admissionWindowId: fx.window.id });

    const r = await meritOverride({ applicationId: app.id, action: "REJECTED", remarks: "Documents missing" });
    expect(r.success).toBe(true);
    const db = await prisma.admissionApplication.findUniqueOrThrow({
      where: { id: app.id },
      include: { statusHistory: true },
    });
    expect(db.status).toBe("REJECTED");
    expect(db.statusHistory).toMatchObject([
      { fromStatus: "PENDING", toStatus: "REJECTED", remarks: "[Merit Override] Documents missing" },
    ]);
  });

  it("is only allowed on CLOSED windows", async () => {
    const fx = await createAdmissionFixture({ minElectives: 0, maxElectives: 0, windowStatus: "OPEN" });
    currentAdmin = { id: fx.admin.id, role: "ADMIN" };
    signInAs(currentAdmin);
    const s = await createStudent();
    const app = await createApplication({ studentId: s.id, admissionWindowId: fx.window.id });
    expect(await meritOverride({ applicationId: app.id, action: "APPROVED" })).toEqual({
      success: false,
      error: "Merit overrides only allowed on CLOSED windows",
    });
  });
});
