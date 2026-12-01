// ============================================
// 004-academic-setup T063: period sets, shifts and rooms (US6; FR-050–FR-052, FR-056, FR-059)
// ============================================

import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { signInAs } from "../helpers/auth";
import {
  cleanupTag,
  createUser,
  makeClassGroup,
  makeEnrolledIntake,
  makePeriodSet,
  makeRoom,
  makeSection,
  makeShiftFor,
  tagged,
} from "../helpers/factories";
import {
  deletePeriodSet,
  savePeriodSet,
  setProgramDefaultShift,
  setSectionShift,
} from "@/app/(dashboard)/dashboard/admin/academic-setup/periods/actions";
import { deleteRoom, saveRoom } from "@/app/(dashboard)/dashboard/admin/academic-setup/rooms/actions";
import { sectionPeriodSet } from "@/lib/timetable/context";

let staff: Awaited<ReturnType<typeof createUser>>;

beforeAll(async () => {
  staff = await createUser("STAFF", "staff");
});
beforeEach(() => signInAs(staff)); // periods, shifts and rooms are ADMIN + STAFF
afterAll(async () => {
  await cleanupTag();
});

const periodsInput = (over: Partial<{ start2: string; end2: string }> = {}) => [
  { label: "P1", start: "08:00", end: "08:45", isBreak: false },
  { label: "P2", start: over.start2 ?? "08:45", end: over.end2 ?? "09:30", isBreak: false },
];

/** A section with a shift → period set, one class group and one DRAFT entry on P1 Monday in a room. */
async function scheduled() {
  const intake = await makeEnrolledIntake({ students: 1 });
  const section = await makeSection({ programLevelId: intake.level.id, disciplineId: intake.discipline.id });
  const set = await makePeriodSet();
  const shift = await makeShiftFor({ sessionId: intake.session.id, periodSetId: set.id, sectionIds: [section.id] });
  const group = await makeClassGroup({
    courseId: intake.compulsory.id,
    programLevelId: intake.level.id,
    sessionId: intake.session.id,
    sectionIds: [section.id],
  });
  const room = await makeRoom();
  const p1 = set.periods[0];
  const entry = await prisma.timetableEntry.create({
    data: {
      classGroupId: group.id,
      sessionId: intake.session.id,
      day: "MONDAY",
      periodId: p1.id,
      startMinute: p1.startMinute,
      endMinute: p1.endMinute,
      roomId: room.id,
    },
  });
  return { intake, section, set, shift, group, room, entry };
}

describe("savePeriodSet", () => {
  it("refuses overlapping periods with VALIDATION", async () => {
    const r = await savePeriodSet({
      name: tagged("Overlap"),
      days: ["MONDAY"],
      periods: periodsInput({ start2: "08:30", end2: "09:10" }),
    });
    expect(r).toMatchObject({ success: false, code: "VALIDATION" });
    if (!r.success) expect(r.error).toMatch(/overlaps/);
  });

  it("refuses end before start and empty days", async () => {
    const backwards = await savePeriodSet({ name: tagged("Back"), days: ["MONDAY"], periods: periodsInput({ end2: "08:50", start2: "09:00" }) });
    const noDays = await savePeriodSet({ name: tagged("NoDays"), days: [], periods: periodsInput() });
    expect(backwards).toMatchObject({ success: false, code: "VALIDATION" });
    expect(noDays).toMatchObject({ success: false, code: "VALIDATION" });
  });

  it("creates a set, and refuses a duplicate name with CONFLICT", async () => {
    const name = tagged("Morning set");
    const first = await savePeriodSet({ name, days: ["MONDAY", "TUESDAY"], periods: periodsInput() });
    expect(first.success).toBe(true);
    const again = await savePeriodSet({ name, days: ["MONDAY"], periods: periodsInput() });
    expect(again).toMatchObject({ success: false, code: "CONFLICT" });
  });

  it("asks for confirmation before moving entries, then updates their copied minutes", async () => {
    const { set, entry } = await scheduled();
    const periods = set.periods.map((p) => ({
      id: p.id,
      label: p.label,
      start: `${String(Math.floor(p.startMinute / 60)).padStart(2, "0")}:${String(p.startMinute % 60).padStart(2, "0")}`,
      end: `${String(Math.floor(p.endMinute / 60)).padStart(2, "0")}:${String(p.endMinute % 60).padStart(2, "0")}`,
      isBreak: p.isBreak,
    }));
    periods[0] = { ...periods[0], start: "07:50", end: "08:40" }; // P1 used by the entry
    const input = { id: set.id, name: set.name, days: set.days, periods };

    const unconfirmed = await savePeriodSet(input);
    expect(unconfirmed).toMatchObject({ success: false, code: "PRECONDITION" });
    if (!unconfirmed.success) expect(unconfirmed.error).toMatch(/1 timetable entry/);
    expect((await prisma.timetableEntry.findUniqueOrThrow({ where: { id: entry.id } })).startMinute).toBe(480);

    const confirmed = await savePeriodSet({ ...input, confirmAffected: true });
    expect(confirmed).toMatchObject({ success: true, data: { affectedEntries: 1 } });
    const moved = await prisma.timetableEntry.findUniqueOrThrow({ where: { id: entry.id } });
    expect([moved.startMinute, moved.endMinute]).toEqual([470, 520]);
  });

  it("refuses removing a period that holds entries", async () => {
    const { set } = await scheduled();
    const rest = set.periods.slice(1).map((p) => ({
      id: p.id,
      label: p.label,
      start: `${String(Math.floor(p.startMinute / 60)).padStart(2, "0")}:${String(p.startMinute % 60).padStart(2, "0")}`,
      end: `${String(Math.floor(p.endMinute / 60)).padStart(2, "0")}:${String(p.endMinute % 60).padStart(2, "0")}`,
      isBreak: p.isBreak,
    }));
    const r = await savePeriodSet({ id: set.id, name: set.name, days: set.days, periods: rest });
    expect(r).toMatchObject({ success: false, code: "PRECONDITION" });
  });
});

describe("deletePeriodSet", () => {
  it("refuses a set in use with PRECONDITION; deletes an unused one", async () => {
    const { set } = await scheduled();
    expect(await deletePeriodSet({ id: set.id })).toMatchObject({ success: false, code: "PRECONDITION" });
    const unused = await makePeriodSet();
    expect(await deletePeriodSet({ id: unused.id })).toMatchObject({ success: true });
    expect(await prisma.periodSet.findUnique({ where: { id: unused.id } })).toBeNull();
  });
});

describe("rooms", () => {
  it("refuses a duplicate room name in the same building with CONFLICT", async () => {
    const type = await prisma.roomType.upsert({ where: { name: "Classroom" }, create: { name: "Classroom" }, update: {} });
    const building = tagged("Block B");
    const first = await saveRoom({ name: "R-201", building, roomTypeId: type.id, capacity: 40, isActive: true });
    expect(first.success).toBe(true);
    const dup = await saveRoom({ name: "R-201", building, roomTypeId: type.id, isActive: true });
    expect(dup).toMatchObject({ success: false, code: "CONFLICT" });
    const otherBuilding = await saveRoom({ name: "R-201", building: tagged("Block C"), roomTypeId: type.id, isActive: true });
    expect(otherBuilding.success).toBe(true);
  });

  it("refuses deleting a room in use; deactivating it flags its entries", async () => {
    const { room } = await scheduled();
    expect(await deleteRoom({ id: room.id })).toMatchObject({ success: false, code: "PRECONDITION" });
    const r = await saveRoom({
      id: room.id,
      name: room.name,
      building: room.building,
      roomTypeId: room.roomTypeId,
      capacity: room.capacity ?? undefined,
      isActive: false,
    });
    expect(r).toMatchObject({ success: true, data: { flaggedEntries: 1 } });
  });

  it("deletes an unused room", async () => {
    const room = await makeRoom();
    expect(await deleteRoom({ id: room.id })).toMatchObject({ success: true });
  });
});

describe("section period-set resolution", () => {
  it("uses the section's shift, then the program default, then none", async () => {
    const intake = await makeEnrolledIntake({ students: 0 });
    const section = await makeSection({ programLevelId: intake.level.id, disciplineId: intake.discipline.id });
    const sessionId = intake.session.id;
    expect(await sectionPeriodSet(prisma, section.id, sessionId)).toBeNull();

    const programSet = await makePeriodSet();
    const programShift = await makeShiftFor({ sessionId, periodSetId: programSet.id });
    expect(await setProgramDefaultShift({ programId: intake.program.id, shiftId: programShift.id })).toMatchObject({ success: true });
    expect((await sectionPeriodSet(prisma, section.id, sessionId))?.id).toBe(programSet.id);

    const ownSet = await makePeriodSet();
    const ownShift = await makeShiftFor({ sessionId, periodSetId: ownSet.id });
    expect(await setSectionShift({ sectionId: section.id, shiftId: ownShift.id })).toMatchObject({ success: true });
    expect((await sectionPeriodSet(prisma, section.id, sessionId))?.id).toBe(ownSet.id);

    // Back to the program default
    expect(await setSectionShift({ sectionId: section.id, shiftId: null })).toMatchObject({ success: true });
    expect((await sectionPeriodSet(prisma, section.id, sessionId))?.id).toBe(programSet.id);
  });

  it("refuses changing the shift of a section that already has a timetable", async () => {
    const { section, intake } = await scheduled();
    const other = await makeShiftFor({ sessionId: intake.session.id, periodSetId: (await makePeriodSet()).id });
    expect(await setSectionShift({ sectionId: section.id, shiftId: other.id })).toMatchObject({ success: false, code: "PRECONDITION" });
  });
});

describe("permissions", () => {
  it("refuses FACULTY", async () => {
    signInAs(await createUser("FACULTY", "faculty"));
    expect(await savePeriodSet({ name: tagged("X"), days: ["MONDAY"], periods: periodsInput() })).toMatchObject({ code: "FORBIDDEN" });
    expect(await deleteRoom({ id: 1 })).toMatchObject({ code: "FORBIDDEN" });
  });
});

