// ============================================
// 004-academic-setup T062: clash engine (US7; FR-055, FR-056, SC-005, SC-006; research D4)
// ============================================

import { describe, expect, it } from "vitest";
import { checkClashes, type CheckOptions, type SlotEntry } from "@/lib/timetable/clash-engine";

let seq = 0;
function entry(over: Partial<SlotEntry> & Pick<SlotEntry, "groupId">): SlotEntry {
  seq += 1;
  return {
    key: `e${seq}`,
    isCombined: false,
    isCompulsory: true,
    day: "MONDAY",
    start: 480, // 08:00
    end: 525, // 08:45
    teacherId: null,
    teacherActive: true,
    roomId: null,
    sectionIds: [1],
    studentIds: [],
    course: `Course ${over.groupId}`,
    teacher: over.teacherId ? `Teacher ${over.teacherId}` : null,
    sections: ["S1"],
    ...over,
  };
}

const baseOpts = (over: Partial<CheckOptions> = {}): CheckOptions => ({
  groups: {},
  rooms: {
    1: { label: "R-101", capacity: 40, isActive: true },
    2: { label: "R-102", capacity: 40, isActive: true },
  },
  maxTeacherPeriodsPerDay: 6,
  ...over,
});

describe("hard clashes", () => {
  it("TEACHER: one teacher in two sections at the same time", () => {
    const mine = entry({ groupId: 1, teacherId: "T1", sectionIds: [1], sections: ["ICS-A"], roomId: 1 });
    const other = entry({ groupId: 2, teacherId: "T1", sectionIds: [2], sections: ["PREMED-A"], roomId: 2 });
    const { clashes } = checkClashes([mine], [other], baseOpts());
    expect(clashes).toHaveLength(1);
    expect(clashes[0].kind).toBe("TEACHER");
    expect(clashes[0].entryKeys).toEqual([mine.key, other.key]);
    expect(clashes[0].message).toBe("Teacher T1 already teaches Course 2 (PREMED-A) Mon 08:00–08:45");
  });

  it("names the other class from each side of a pair (both being edited)", () => {
    const eng = entry({ groupId: 1, course: "English-I", teacherId: "T1", sectionIds: [1], sections: ["B"], roomId: 1 });
    const urdu = entry({ groupId: 2, course: "Urdu-I", teacherId: "T1", sectionIds: [2], sections: ["D"], roomId: 1 });
    const { clashes } = checkClashes([eng, urdu], [], baseOpts());
    const teacher = clashes.find((c) => c.kind === "TEACHER")!;
    const room = clashes.find((c) => c.kind === "ROOM")!;
    expect(teacher.message).toBe("Teacher T1 already teaches Urdu-I (D) Mon 08:00–08:45");
    expect(teacher.otherMessage).toBe("Teacher T1 already teaches English-I (B) Mon 08:00–08:45");
    expect(room.message).toBe("R-101 is already used by Urdu-I (D) Mon 08:00–08:45");
    expect(room.otherMessage).toBe("R-101 is already used by English-I (B) Mon 08:00–08:45");
  });

  it("SECTION: each side names the other course", () => {
    const eng = entry({ groupId: 1, course: "English-I", sectionIds: [1], sections: ["D"] });
    const maths = entry({ groupId: 2, course: "Mathematics-I", sectionIds: [1], sections: ["D"] });
    const [c] = checkClashes([eng, maths], [], baseOpts()).clashes;
    expect(c.message).toBe("D already has Mathematics-I Mon 08:00–08:45");
    expect(c.otherMessage).toBe("D already has English-I Mon 08:00–08:45");
  });

  it("ROOM: one room used by two classes at the same time", () => {
    const mine = entry({ groupId: 1, teacherId: "T1", sectionIds: [1], roomId: 1 });
    const other = entry({ groupId: 2, teacherId: "T2", sectionIds: [2], sections: ["S2"], roomId: 1 });
    const { clashes } = checkClashes([mine], [other], baseOpts());
    expect(clashes.map((c) => c.kind)).toEqual(["ROOM"]);
    expect(clashes[0].message).toContain("R-101");
  });

  it("SECTION: two classes of one section clash when a compulsory course is involved", () => {
    const a = entry({ groupId: 1, isCompulsory: true, sectionIds: [1] });
    const b = entry({ groupId: 2, isCompulsory: false, sectionIds: [1], studentIds: ["s1"] });
    expect(checkClashes([a, b], [], baseOpts()).clashes.map((c) => c.kind)).toEqual(["SECTION"]);
  });

  it("two electives of one section with disjoint students are allowed", () => {
    const a = entry({ groupId: 1, isCompulsory: false, sectionIds: [1], studentIds: ["s1", "s2"] });
    const b = entry({ groupId: 2, isCompulsory: false, sectionIds: [1], studentIds: ["s3"] });
    expect(checkClashes([a, b], [], baseOpts()).clashes).toEqual([]);
  });

  it("STUDENT: electives sharing one student clash with studentCount 1", () => {
    const a = entry({ groupId: 1, isCompulsory: false, sectionIds: [1], studentIds: ["s1", "s2"] });
    const b = entry({ groupId: 2, isCompulsory: false, sectionIds: [1], studentIds: ["s2", "s3"] });
    const { clashes } = checkClashes([a, b], [], baseOpts());
    expect(clashes).toHaveLength(1);
    expect(clashes[0]).toMatchObject({ kind: "STUDENT", studentCount: 1 });
    expect(clashes[0].message).toBe("1 student takes both Course 1 and Course 2 Mon 08:00–08:45");
  });

  it("a combined group never clashes with itself (same teacher, room and sections)", () => {
    const a = entry({ groupId: 7, isCombined: true, teacherId: "T1", roomId: 1, sectionIds: [1, 2] });
    const sameGroupOtherView = entry({ groupId: 7, isCombined: true, teacherId: "T1", roomId: 1, sectionIds: [1, 2] });
    expect(checkClashes([a], [sameGroupOtherView], baseOpts()).clashes).toEqual([]);
  });

  it("overlap is by clock time across period sets (08:00–08:45 vs 08:30–09:10)", () => {
    const mine = entry({ groupId: 1, teacherId: "T1", sectionIds: [1] });
    const other = entry({ groupId: 2, teacherId: "T1", sectionIds: [2], start: 510, end: 550 });
    expect(checkClashes([mine], [other], baseOpts()).clashes.map((c) => c.kind)).toEqual(["TEACHER"]);
  });

  it("touching periods and different days do not clash", () => {
    const mine = entry({ groupId: 1, teacherId: "T1", roomId: 1 });
    const next = entry({ groupId: 2, teacherId: "T1", roomId: 1, sectionIds: [2], start: 525, end: 570 });
    const tuesday = entry({ groupId: 3, teacherId: "T1", roomId: 1, sectionIds: [3], day: "TUESDAY" });
    expect(checkClashes([mine], [next, tuesday], baseOpts()).clashes).toEqual([]);
  });

  it("ignores clashes that involve only context entries (other sections' problems)", () => {
    const mine = entry({ groupId: 1, teacherId: "T9", sectionIds: [1], start: 600, end: 645 });
    const x = entry({ groupId: 2, teacherId: "T1", sectionIds: [2] });
    const y = entry({ groupId: 3, teacherId: "T1", sectionIds: [3] });
    expect(checkClashes([mine], [x, y], baseOpts()).clashes).toEqual([]);
  });

  it("context rows of the candidates' own groups are replaced, not compared", () => {
    const mine = entry({ groupId: 1, teacherId: "T1", roomId: 1 });
    const oldCopy = entry({ groupId: 1, teacherId: "T1", roomId: 1 });
    expect(checkClashes([mine], [oldCopy], baseOpts()).clashes).toEqual([]);
  });

  it("reports teacher and room separately when both clash", () => {
    const mine = entry({ groupId: 1, teacherId: "T1", roomId: 1 });
    const other = entry({ groupId: 2, teacherId: "T1", roomId: 1, sectionIds: [2] });
    expect(checkClashes([mine], [other], baseOpts()).clashes.map((c) => c.kind).sort()).toEqual(["ROOM", "TEACHER"]);
  });
});

describe("warnings", () => {
  it("WEEKLY_TARGET: scheduled count against the course target", () => {
    const entries = [0, 1, 2, 3].map((i) => entry({ groupId: 1, teacherId: "T1", roomId: 1, day: "MONDAY", start: 480 + i * 60, end: 525 + i * 60 }));
    const { warnings } = checkClashes(entries, [], baseOpts({
      groups: { 1: { course: "Physics", weeklyPeriods: 6, needsConsecutivePeriods: false, size: 30 } },
    }));
    const w = warnings.find((x) => x.kind === "WEEKLY_TARGET");
    expect(w?.message).toBe("Physics: 4 of 6");
    expect(w?.entryKeys).toHaveLength(4);
  });

  it("no WEEKLY_TARGET warning when the target is met or not set", () => {
    const e = entry({ groupId: 1, teacherId: "T1", roomId: 1 });
    const met = checkClashes([e], [], baseOpts({ groups: { 1: { course: "X", weeklyPeriods: 1, needsConsecutivePeriods: false, size: 1 } } }));
    const unset = checkClashes([e], [], baseOpts({ groups: { 1: { course: "X", weeklyPeriods: null, needsConsecutivePeriods: false, size: 1 } } }));
    expect(met.warnings.filter((w) => w.kind === "WEEKLY_TARGET")).toEqual([]);
    expect(unset.warnings.filter((w) => w.kind === "WEEKLY_TARGET")).toEqual([]);
  });

  it("TEACHER_DAILY_LIMIT counts the teacher's periods across all sections that day", () => {
    const mine = entry({ groupId: 1, teacherId: "T1", roomId: 1, start: 480, end: 525 });
    const others = [1, 2].map((i) => entry({ groupId: 10 + i, teacherId: "T1", sectionIds: [5 + i], start: 480 + i * 60, end: 525 + i * 60 }));
    const { warnings } = checkClashes([mine], others, baseOpts({ maxTeacherPeriodsPerDay: 2 }));
    const w = warnings.find((x) => x.kind === "TEACHER_DAILY_LIMIT");
    expect(w?.message).toBe("Teacher T1 has 3 periods on Monday (limit 2)");
  });

  it("CONSECUTIVE: a lab course with non-adjacent periods on a day", () => {
    const groups = { 1: { course: "Physics Lab", weeklyPeriods: null, needsConsecutivePeriods: true, size: 10 } };
    const apart = [entry({ groupId: 1, roomId: 1, start: 480, end: 525 }), entry({ groupId: 1, roomId: 1, start: 600, end: 645 })];
    const together = [entry({ groupId: 1, roomId: 1, start: 480, end: 525 }), entry({ groupId: 1, roomId: 1, start: 525, end: 570 })];
    expect(checkClashes(apart, [], baseOpts({ groups })).warnings.some((w) => w.kind === "CONSECUTIVE")).toBe(true);
    expect(checkClashes(together, [], baseOpts({ groups })).warnings.some((w) => w.kind === "CONSECUTIVE")).toBe(false);
  });

  it("ROOM_CAPACITY and ROOM_INACTIVE", () => {
    const groups = { 1: { course: "Big class", weeklyPeriods: null, needsConsecutivePeriods: false, size: 50 } };
    const rooms = { 1: { label: "R-101", capacity: 40, isActive: false } };
    const kinds = checkClashes([entry({ groupId: 1, teacherId: "T1", roomId: 1 })], [], baseOpts({ groups, rooms })).warnings.map((w) => w.kind);
    expect(kinds).toContain("ROOM_CAPACITY");
    expect(kinds).toContain("ROOM_INACTIVE");
  });

  it("NO_TEACHER and TEACHER_INACTIVE (assignment held by a deactivated user, FR-045)", () => {
    const none = checkClashes([entry({ groupId: 1, roomId: 1 })], [], baseOpts()).warnings.map((w) => w.kind);
    const inactive = checkClashes([entry({ groupId: 2, roomId: 1, teacherId: "T1", teacherActive: false })], [], baseOpts()).warnings.map((w) => w.kind);
    expect(none).toEqual(["NO_TEACHER"]);
    expect(inactive).toEqual(["TEACHER_INACTIVE"]);
  });
});

// Timing budgets mean nothing under coverage instrumentation (set in vitest.config.ts)
describe.skipIf(process.env.VITEST_COVERAGE === "1")("benchmark (SC-006)", () => {
  /** 60 sections × ~42 entries: 6 days × 7 periods, teachers and rooms spread with a few real clashes. */
  function session(): { candidates: SlotEntry[]; context: SlotEntry[] } {
    const all: SlotEntry[] = [];
    const days = ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY"] as const;
    let group = 0;
    for (let s = 0; s < 60; s++) {
      const students = Array.from({ length: 40 }, (_, i) => `st${s}-${i}`);
      for (const day of days) {
        for (let p = 0; p < 7; p++) {
          if (all.length >= 2500) break;
          group += 1;
          all.push(
            entry({
              groupId: group,
              day,
              start: 480 + p * 45,
              end: 525 + p * 45,
              sectionIds: [s],
              teacherId: `T${(s * 7 + p) % 90}`,
              roomId: (s + p) % 70,
              isCompulsory: p % 3 !== 0,
              studentIds: p % 3 === 0 ? students.slice(0, 20) : [],
            })
          );
        }
      }
    }
    return { candidates: all.filter((e) => e.sectionIds[0] === 0), context: all.filter((e) => e.sectionIds[0] !== 0) };
  }

  it("checks a 2,500-entry session in under 50 ms (median of 5 runs)", () => {
    const { candidates, context } = session();
    expect(candidates.length + context.length).toBe(2500);
    const opts = baseOpts({ rooms: {} });
    checkClashes(candidates, context, opts); // warm-up
    const times: number[] = [];
    for (let i = 0; i < 5; i++) {
      const t0 = performance.now();
      checkClashes(candidates, context, opts);
      times.push(performance.now() - t0);
    }
    times.sort((a, b) => a - b);
    expect(times[2]).toBeLessThan(50);
  });

  it("also checks every entry against every other in under 50 ms (whole-session re-check)", () => {
    const { candidates, context } = session();
    const all = [...candidates, ...context];
    const opts = baseOpts({ rooms: {} });
    checkClashes(all, [], opts);
    const times: number[] = [];
    for (let i = 0; i < 5; i++) {
      const t0 = performance.now();
      checkClashes(all, [], opts);
      times.push(performance.now() - t0);
    }
    times.sort((a, b) => a - b);
    expect(times[2]).toBeLessThan(50);
  });
});
