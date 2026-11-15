// ============================================
// T092 [US2]: Integration tests — admission window actions
// Create, lifecycle DRAFT→OPEN→CLOSED, CANCEL with auto-rejection + status history,
// uniqueness constraint
// ============================================

import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { signInAs } from "../helpers/auth";
import {
  cleanupTag,
  createApplication,
  createDiscipline,
  createProgram,
  createSession,
  createStudent,
  createUser,
  createWindow,
  daysFromNow,
  linkProgramDiscipline,
} from "../helpers/factories";
import {
  createWindow as createWindowAction,
  updateWindowStatus,
  updateWindowDetails,
  listWindows,
} from "@/app/(dashboard)/dashboard/admin/admissions/windows/actions";

let admin: Awaited<ReturnType<typeof createUser>>;

beforeAll(async () => {
  admin = await createUser("ADMIN", "admin");
});
beforeEach(() => signInAs(admin));
afterAll(async () => {
  await cleanupTag();
});

async function combo() {
  const program = await createProgram();
  const discipline = await createDiscipline();
  await linkProgramDiscipline(program.id, discipline.id);
  const session = await createSession();
  return { programId: program.id, disciplineId: discipline.id, sessionId: session.id };
}

describe("createWindow", () => {
  it("creates a DRAFT window owned by the current admin", async () => {
    const ids = await combo();
    const r = await createWindowAction({ ...ids, maxSeats: 60, startDate: daysFromNow(1), endDate: daysFromNow(20) });
    expect(r.success).toBe(true);
    if (!r.success) return;
    expect(r.data.status).toBe("DRAFT");
    const w = await prisma.admissionWindow.findUniqueOrThrow({ where: { id: r.data.id } });
    expect(w.openedById).toBe(admin.id);
    expect(w.maxSeats).toBe(60);
  });

  it("enforces one window per Program+Discipline+Session", async () => {
    const ids = await combo();
    const input = { ...ids, startDate: daysFromNow(1), endDate: daysFromNow(20) };
    expect((await createWindowAction(input)).success).toBe(true);
    expect(await createWindowAction(input)).toEqual({
      success: false,
      error: "An admission window already exists for this Program, Discipline, and Session combination",
    });
  });

  it("rejects inactive program and missing session", async () => {
    const ids = await combo();
    await prisma.program.update({ where: { id: ids.programId }, data: { isActive: false } });
    expect(await createWindowAction({ ...ids, startDate: daysFromNow(1), endDate: daysFromNow(2) })).toEqual({
      success: false,
      error: "Program is inactive",
    });

    const ids2 = await combo();
    expect(
      await createWindowAction({ ...ids2, sessionId: 2_000_000_000, startDate: daysFromNow(1), endDate: daysFromNow(2) })
    ).toEqual({ success: false, error: "Academic session not found" });
  });

  it("rejects end date before start date (Zod)", async () => {
    const ids = await combo();
    expect(await createWindowAction({ ...ids, startDate: daysFromNow(5), endDate: daysFromNow(1) })).toEqual({
      success: false,
      error: "End date must be after start date",
    });
  });

  it("rejects STAFF (window management is ADMIN only)", async () => {
    const staff = await createUser("STAFF", "staff");
    signInAs(staff);
    const ids = await combo();
    expect(await createWindowAction({ ...ids, startDate: daysFromNow(1), endDate: daysFromNow(2) })).toEqual({
      success: false,
      error: "Forbidden: Admin access required",
    });
  });
});

describe("lifecycle transitions", () => {
  it("DRAFT → OPEN → CLOSED, then refuses any further transition", async () => {
    const ids = await combo();
    const w = await createWindow({ ...ids, openedById: admin.id, status: "DRAFT" });

    expect(await updateWindowStatus({ id: w.id, status: "OPEN" })).toEqual({
      success: true,
      data: { previousStatus: "DRAFT", newStatus: "OPEN" },
    });
    expect(await updateWindowStatus({ id: w.id, status: "CLOSED" })).toEqual({
      success: true,
      data: { previousStatus: "OPEN", newStatus: "CLOSED" },
    });
    expect(await updateWindowStatus({ id: w.id, status: "OPEN" })).toEqual({
      success: false,
      error: "Cannot transition from CLOSED to OPEN",
    });
    expect(await updateWindowStatus({ id: w.id, status: "CANCELLED" })).toEqual({
      success: false,
      error: "Cannot transition from CLOSED to CANCELLED",
    });
  });

  it("refuses DRAFT → CLOSED (must open first)", async () => {
    const ids = await combo();
    const w = await createWindow({ ...ids, openedById: admin.id, status: "DRAFT" });
    expect(await updateWindowStatus({ id: w.id, status: "CLOSED" })).toEqual({
      success: false,
      error: "Cannot transition from DRAFT to CLOSED",
    });
  });

  it("returns not-found for unknown window", async () => {
    expect(await updateWindowStatus({ id: 2_000_000_000, status: "OPEN" })).toEqual({
      success: false,
      error: "Admission window not found",
    });
  });
});

describe("CANCEL with auto-rejection", () => {
  it("rejects all PENDING applications, writes status history, keeps APPROVED, warns", async () => {
    const ids = await combo();
    const w = await createWindow({ ...ids, openedById: admin.id, status: "OPEN" });
    const [s1, s2, s3] = await Promise.all([createStudent(), createStudent(), createStudent()]);
    const p1 = await createApplication({ studentId: s1.id, admissionWindowId: w.id });
    const p2 = await createApplication({ studentId: s2.id, admissionWindowId: w.id });
    const approved = await createApplication({ studentId: s3.id, admissionWindowId: w.id, status: "APPROVED" });

    const r = await updateWindowStatus({ id: w.id, status: "CANCELLED" });
    expect(r).toEqual({
      success: true,
      data: {
        previousStatus: "OPEN",
        newStatus: "CANCELLED",
        applicationsRejected: 2,
        warning: "This window has 1 approved application(s).",
      },
    });

    const apps = await prisma.admissionApplication.findMany({
      where: { id: { in: [p1.id, p2.id, approved.id] } },
      include: { statusHistory: true },
    });
    const byId = Object.fromEntries(apps.map((a) => [a.id, a]));
    for (const id of [p1.id, p2.id]) {
      expect(byId[id].status).toBe("REJECTED");
      expect(byId[id].remarks).toBe("Admission window cancelled.");
      expect(byId[id].decisionDate).not.toBeNull();
      expect(byId[id].statusHistory).toHaveLength(1);
      expect(byId[id].statusHistory[0]).toMatchObject({
        fromStatus: "PENDING",
        toStatus: "REJECTED",
        changedById: null,
        remarks: "Admission window cancelled.",
      });
    }
    expect(byId[approved.id].status).toBe("APPROVED");
    expect(byId[approved.id].statusHistory).toHaveLength(0);

    expect((await prisma.admissionWindow.findUniqueOrThrow({ where: { id: w.id } })).status).toBe("CANCELLED");
  });

  it("cancels a DRAFT window with no applications without warning", async () => {
    const ids = await combo();
    const w = await createWindow({ ...ids, openedById: admin.id, status: "DRAFT" });
    expect(await updateWindowStatus({ id: w.id, status: "CANCELLED" })).toEqual({
      success: true,
      data: { previousStatus: "DRAFT", newStatus: "CANCELLED", applicationsRejected: 0, warning: undefined },
    });
  });
});

describe("updateWindowDetails", () => {
  it("edits DRAFT windows only and validates merged dates", async () => {
    const ids = await combo();
    const w = await createWindow({
      ...ids,
      openedById: admin.id,
      status: "DRAFT",
      startDate: daysFromNow(2),
      endDate: daysFromNow(10),
    });
    expect((await updateWindowDetails({ id: w.id, maxSeats: 40 })).success).toBe(true);
    expect((await prisma.admissionWindow.findUniqueOrThrow({ where: { id: w.id } })).maxSeats).toBe(40);

    expect(await updateWindowDetails({ id: w.id, endDate: daysFromNow(1) })).toEqual({
      success: false,
      error: "End date must be after start date",
    });

    await prisma.admissionWindow.update({ where: { id: w.id }, data: { status: "OPEN" } });
    expect(await updateWindowDetails({ id: w.id, maxSeats: 10 })).toEqual({
      success: false,
      error: "Only DRAFT windows can be edited",
    });
  });
});

describe("listWindows", () => {
  it("filters by program and status", async () => {
    const ids = await combo();
    const w = await createWindow({ ...ids, openedById: admin.id, status: "OPEN" });
    const r = await listWindows({ programId: ids.programId, status: "OPEN" });
    expect(r.success).toBe(true);
    if (!r.success) return;
    expect(r.data.map((x: { id: number }) => x.id)).toEqual([w.id]);

    const none = await listWindows({ programId: ids.programId, status: "CLOSED" });
    expect(none.success && none.data).toEqual([]);
  });
});
