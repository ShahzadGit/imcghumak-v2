// ============================================
// 004-academic-setup T032/T034: roll numbers, discipline change and formats (US3, US4)
// FR-025–FR-032, SC-003; guards FR-002
// ============================================

import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { signInAs } from "../helpers/auth";
import {
  TAG,
  cleanupTag,
  createCourse,
  createDiscipline,
  createProgram,
  createUser,
  linkProgramDiscipline,
  makeEnrolledIntake,
  makeSection,
} from "../helpers/factories";
import {
  generateRollNumbers,
  getRollNumberOverview,
  previewRollNumbers,
} from "@/app/(dashboard)/dashboard/admin/academic-setup/roll-numbers/actions";
import { lockIntake, markPending } from "@/app/(dashboard)/dashboard/admin/academic-setup/sectioning/actions";
import { changeDiscipline } from "@/app/(dashboard)/dashboard/admin/academic-setup/students/actions";
import {
  listRollNumberFormats,
  saveRollNumberFormat,
} from "@/app/(dashboard)/dashboard/admin/academic-setup/roll-number-formats/actions";

type Intake = Awaited<ReturnType<typeof makeEnrolledIntake>>;
let staff: Awaited<ReturnType<typeof createUser>>;
let admin: Awaited<ReturnType<typeof createUser>>;

beforeAll(async () => {
  staff = await createUser("STAFF", "staff");
  admin = await createUser("ADMIN", "admin");
});
beforeEach(() => signInAs(staff));
afterAll(async () => {
  await cleanupTag();
});

const yy = (intake: Intake) => String(intake.session.startDate.getFullYear() % 100).padStart(2, "0");
const expected = (intake: Intake, serial: number) =>
  `${yy(intake)}${intake.discipline.code}${String(serial).padStart(3, "0")}`;

/** Puts members (by index) into sections, one section per group. */
async function section(intake: Intake, groups: number[][]) {
  for (const group of groups) {
    const s = await makeSection({ programLevelId: intake.level.id, disciplineId: intake.discipline.id });
    await prisma.studentEnrollment.updateMany({
      where: { id: { in: group.map((i) => intake.members[i].enrollment.id) } },
      data: { sectionId: s.id },
    });
  }
}

async function numberOf(intake: Intake, i: number) {
  return (await prisma.student.findUniqueOrThrow({ where: { id: intake.members[i].student.id } })).rollNumber;
}

describe("generation (FR-025, FR-026, US3-AS8)", () => {
  let intake: Intake;
  // 0 Eve, 1 Bob, 2 Dan, 3 Ann, 4 Cat (pending), 5 Fay (unsectioned)
  beforeAll(async () => {
    intake = await makeEnrolledIntake({ students: 6, names: ["Eve", "Bob", "Dan", "Ann", "Cat", "Fay"] });
    await section(intake, [[0, 1], [2, 3, 4]]);
  });

  it("refuses to preview or generate before the intake is locked", async () => {
    const input = { intake: intake.key, order: "ALPHABETICAL" as const };
    expect(await previewRollNumbers(input)).toMatchObject({ success: false, code: "PRECONDITION" });
    expect(await generateRollNumbers(input)).toMatchObject({ success: false, code: "PRECONDITION" });
  });

  it("numbers alphabetically across all sections and skips pending and unsectioned students", async () => {
    expect((await lockIntake(intake.key)).success).toBe(true);
    const cat = intake.members[4].enrollment.id;
    const fay = intake.members[5].enrollment.id;
    expect((await markPending({ enrollmentIds: [cat], kind: "ROLL_NUMBER", reason: "Fee due" })).success).toBe(true);

    const input = { intake: intake.key, order: "ALPHABETICAL" as const };
    const preview = await previewRollNumbers(input);
    expect(preview.success).toBe(true);
    if (!preview.success) return;
    expect(preview.data.rows.map((r) => r.rollNumber)).toEqual([1, 2, 3, 4].map((n) => expected(intake, n)));
    expect(await numberOf(intake, 3)).toBeNull(); // preview writes nothing

    const r = await generateRollNumbers(input);
    expect(r.success).toBe(true);
    if (!r.success) return;
    expect(r.data.issued).toHaveLength(4);
    expect(r.data.failed).toHaveLength(2);
    expect(r.data.failed).toEqual(
      expect.arrayContaining([
        { key: cat, error: "Pending: Fee due", code: "PRECONDITION" },
        { key: fay, error: "Not in a section", code: "PRECONDITION" },
      ])
    );

    // Ann, Bob, Dan, Eve
    expect(await numberOf(intake, 3)).toBe(expected(intake, 1));
    expect(await numberOf(intake, 1)).toBe(expected(intake, 2));
    expect(await numberOf(intake, 2)).toBe(expected(intake, 3));
    expect(await numberOf(intake, 0)).toBe(expected(intake, 4));

    const enrollment = await prisma.studentEnrollment.findUniqueOrThrow({ where: { id: intake.members[3].enrollment.id } });
    expect(enrollment.rollNumber).toBe(expected(intake, 1)); // per-session copy
    const record = await prisma.rollNumberRecord.findUniqueOrThrow({ where: { rollNumber: expected(intake, 1) } });
    expect(record).toMatchObject({ serial: 1, isLegacy: false, issuedById: staff.id, retiredAt: null });
    expect(await prisma.auditLog.count({ where: { action: "ROLL_NUMBER_ISSUED", sessionId: intake.session.id } })).toBe(4);
    const lock = await prisma.sectioningLock.findFirstOrThrow({ where: { sessionId: intake.session.id } });
    expect(lock.firstRunAt).not.toBeNull();
  });

  it("gives late and released students the next serials without changing anyone else (FR-026, FR-032)", async () => {
    await section(intake, [[5]]);
    const late = await generateRollNumbers({ intake: intake.key, order: "MERIT" });
    expect(late).toMatchObject({ success: true, data: { issued: [{ rollNumber: expected(intake, 5) }] } });
    expect(await numberOf(intake, 5)).toBe(expected(intake, 5));
    expect(await numberOf(intake, 3)).toBe(expected(intake, 1));

    // Picking the pending student explicitly releases them
    const cat = intake.members[4].enrollment.id;
    const released = await generateRollNumbers({ intake: intake.key, order: "ALPHABETICAL", enrollmentIds: [cat] });
    expect(released).toMatchObject({ success: true, data: { issued: [{ enrollmentId: cat, rollNumber: expected(intake, 6) }] } });
    const pending = await prisma.pendingPlacement.findFirstOrThrow({ where: { enrollmentId: cat } });
    expect(pending.openKey).toBeNull();

    // A second full run has nothing to do
    expect(await generateRollNumbers({ intake: intake.key, order: "ALPHABETICAL" })).toMatchObject({
      success: true,
      data: { issued: [] },
    });
    const overview = await getRollNumberOverview(intake.key);
    expect(overview).toMatchObject({ success: true, data: { waiting: 0 } });
  });
});

describe("merit order (FR-025)", () => {
  it("orders by percentage descending, ties alphabetical", async () => {
    const intake = await makeEnrolledIntake({
      students: 4,
      names: ["Zed", "Amy", "Bo", "Cy"],
      marks: [900, 900, 1000, 500],
    });
    await section(intake, [[0, 1, 2, 3]]);
    await lockIntake(intake.key);
    const r = await generateRollNumbers({ intake: intake.key, order: "MERIT" });
    expect(r.success).toBe(true);
    expect(await numberOf(intake, 2)).toBe(expected(intake, 1)); // Bo 1000
    expect(await numberOf(intake, 1)).toBe(expected(intake, 2)); // Amy 900
    expect(await numberOf(intake, 0)).toBe(expected(intake, 3)); // Zed 900
    expect(await numberOf(intake, 3)).toBe(expected(intake, 4)); // Cy 500
  });
});

describe("concurrency (FR-032, SC-003)", () => {
  async function serialsOf(intake: Intake) {
    const records = await prisma.rollNumberRecord.findMany({
      where: { studentId: { in: intake.members.map((m) => m.student.id) } },
      select: { serial: true, rollNumber: true },
    });
    return records.map((r) => r.serial!).sort((a, b) => a - b);
  }

  it("two runs on disjoint students of one scope get contiguous, distinct serials", async () => {
    const intake = await makeEnrolledIntake({ students: 10 });
    await section(intake, [[0, 1, 2, 3, 4, 5, 6, 7, 8, 9]]);
    await lockIntake(intake.key);
    const ids = intake.members.map((m) => m.enrollment.id);
    const [a, b] = await Promise.all([
      generateRollNumbers({ intake: intake.key, order: "ALPHABETICAL", enrollmentIds: ids.slice(0, 5) }),
      generateRollNumbers({ intake: intake.key, order: "ALPHABETICAL", enrollmentIds: ids.slice(5) }),
    ]);
    expect(a.success && b.success).toBe(true);
    expect(await serialsOf(intake)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  });

  it("two full runs at once never number a student twice", async () => {
    const intake = await makeEnrolledIntake({ students: 8 });
    await section(intake, [[0, 1, 2, 3], [4, 5, 6, 7]]);
    await lockIntake(intake.key);
    const [a, b] = await Promise.all([
      generateRollNumbers({ intake: intake.key, order: "ALPHABETICAL" }),
      generateRollNumbers({ intake: intake.key, order: "MERIT" }),
    ]);
    expect(a.success && b.success).toBe(true);
    if (!a.success || !b.success) return;
    expect(a.data.issued.length + b.data.issued.length).toBe(8);
    expect(await serialsOf(intake)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
  });
});

describe("discipline change (FR-031, FR-032)", () => {
  let intake: Intake;
  let premed: Awaited<ReturnType<typeof createDiscipline>>;
  let premedCompulsory: Awaited<ReturnType<typeof createCourse>>;

  beforeAll(async () => {
    intake = await makeEnrolledIntake({ students: 4 });
    await section(intake, [[0, 1, 2, 3]]);
    await lockIntake(intake.key);
    await generateRollNumbers({ intake: intake.key, order: "ALPHABETICAL" });
    premed = await createDiscipline();
    await linkProgramDiscipline(intake.program.id, premed.id, 0, 0);
    premedCompulsory = await createCourse({
      programId: intake.program.id,
      programLevelId: intake.level.id,
      disciplineIds: [premed.id],
      isCompulsory: true,
    });
  });

  it("REISSUE retires the old number and issues the next serial in the new discipline with the original year", async () => {
    const m = intake.members[0];
    const old = (await numberOf(intake, 0))!;
    // Pretend the student was first admitted in 2024: the new number must keep that year (Q3)
    await prisma.rollNumberRecord.update({ where: { rollNumber: old }, data: { admissionYear: 2024 } });

    expect(
      await changeDiscipline({
        enrollmentId: m.enrollment.id,
        newDisciplineId: intake.discipline.id,
        electiveCourseIds: [],
        rollNumberAction: "KEEP",
        reason: "Same discipline",
      })
    ).toMatchObject({ success: false, code: "VALIDATION" });

    const r = await changeDiscipline({
      enrollmentId: m.enrollment.id,
      newDisciplineId: premed.id,
      electiveCourseIds: [],
      rollNumberAction: "REISSUE",
      reason: "Changed to Pre-Medical",
    });
    expect(r).toEqual({ success: true, data: { rollNumber: `24${premed.code}001`, newClashCount: 0 } });

    const enrollment = await prisma.studentEnrollment.findUniqueOrThrow({
      where: { id: m.enrollment.id },
      include: { registeredCourses: true },
    });
    expect(enrollment).toMatchObject({ disciplineId: premed.id, sectionId: null, rollNumber: `24${premed.code}001` });
    const active = enrollment.registeredCourses.filter((c) => c.status === "ACTIVE").map((c) => c.courseId);
    expect(active).toEqual([premedCompulsory.id]);
    expect(await prisma.rollNumberRecord.findUniqueOrThrow({ where: { rollNumber: old } })).toMatchObject({
      retireReason: "DISCIPLINE_CHANGE",
      studentId: m.student.id,
    });
    expect(await prisma.auditLog.count({ where: { entityId: m.student.id, action: "ROLL_NUMBER_REISSUED" } })).toBe(1);

    // The retired serial is never refilled: a late student in the old discipline gets the next one
    const counter = await prisma.rollNumberCounter.findFirstOrThrow({
      where: { programId: intake.program.id, disciplineId: intake.discipline.id },
    });
    expect(counter.lastSerial).toBe(4);
  });

  it("KEEP leaves the number unchanged", async () => {
    const before = await numberOf(intake, 1);
    const r = await changeDiscipline({
      enrollmentId: intake.members[1].enrollment.id,
      newDisciplineId: premed.id,
      electiveCourseIds: [],
      rollNumberAction: "KEEP",
      reason: "Changed to Pre-Medical",
    });
    expect(r).toEqual({ success: true, data: { rollNumber: before, newClashCount: 0 } });
    expect(await numberOf(intake, 1)).toBe(before);
  });
});

describe("formats (FR-028–FR-030, FR-002)", () => {
  it("STAFF can view but not edit", async () => {
    expect((await listRollNumberFormats()).success).toBe(true);
    const intake = await makeEnrolledIntake({ students: 0 });
    expect(
      await saveRollNumberFormat({
        programId: intake.program.id,
        tokens: ["YY", "PROGRAM", "DISCIPLINE", "SERIAL"],
        separator: "",
        serialWidth: 3,
        startSerial: 1,
      })
    ).toMatchObject({ success: false, code: "FORBIDDEN" });
  });

  it("refuses a format that could duplicate another program's numbers, naming the program (US4-AS4)", async () => {
    signInAs(admin);
    const shared = await createDiscipline();
    const a = await createProgram();
    const b = await createProgram();
    await linkProgramDiscipline(a.id, shared.id);
    await linkProgramDiscipline(b.id, shared.id);
    const plain = { tokens: ["YY", "DISCIPLINE", "SERIAL"] as ("YY" | "DISCIPLINE" | "SERIAL")[], separator: "" as const, serialWidth: 3, startSerial: 1 };

    const refused = await saveRollNumberFormat({ programId: a.id, ...plain });
    expect(refused).toMatchObject({ success: false, code: "CONFLICT" });
    if (refused.success) return;
    expect(refused.error).toContain(b.code);
    expect(refused.error).toContain(shared.code);

    expect(
      await saveRollNumberFormat({ programId: a.id, tokens: ["YY", "PROGRAM", "DISCIPLINE", "SERIAL"], separator: "-", serialWidth: 4, startSerial: 1 })
    ).toMatchObject({ success: true, data: { programId: a.id, isDefault: false } });
    expect(await saveRollNumberFormat({ programId: b.id, ...plain })).toMatchObject({ success: true });
    expect(await saveRollNumberFormat({ programId: b.id, ...plain, tokens: ["YY", "SERIAL"] })).toMatchObject({
      success: false,
      code: "VALIDATION",
    });
  });

  it("changing a format needs confirmation once numbers exist and never rewrites issued numbers (FR-030)", async () => {
    const intake = await makeEnrolledIntake({ students: 2 });
    await section(intake, [[0]]);
    await lockIntake(intake.key);
    await generateRollNumbers({ intake: intake.key, order: "ALPHABETICAL" });
    const issued = await numberOf(intake, 0);
    expect(issued).toBe(expected(intake, 1));

    signInAs(admin);
    const next = { programId: intake.program.id, tokens: ["YY", "PROGRAM", "DISCIPLINE", "SERIAL"] as ("YY" | "PROGRAM" | "DISCIPLINE" | "SERIAL")[], separator: "-" as const, serialWidth: 3, startSerial: 1 };
    expect(await saveRollNumberFormat(next)).toMatchObject({ success: false, code: "PRECONDITION" });
    expect((await saveRollNumberFormat({ ...next, acknowledgeIssued: true })).success).toBe(true);
    expect(await numberOf(intake, 0)).toBe(issued);

    signInAs(staff);
    await section(intake, [[1]]);
    await generateRollNumbers({ intake: intake.key, order: "ALPHABETICAL" });
    expect(await numberOf(intake, 1)).toBe(`${yy(intake)}-${intake.program.code}-${intake.discipline.code}-002`);
  });
});

describe("legacy numbers are never reissued (FR-027)", () => {
  it("a retired or legacy number blocks a new record with the same text", async () => {
    const intake = await makeEnrolledIntake({ students: 1 });
    await prisma.rollNumberRecord.create({
      data: { rollNumber: `${TAG}LEGACY`, studentId: intake.members[0].student.id, isLegacy: true, retiredAt: new Date() },
    });
    await expect(
      prisma.rollNumberRecord.create({ data: { rollNumber: `${TAG}LEGACY`, studentId: intake.members[0].student.id } })
    ).rejects.toThrow();
  });
});
