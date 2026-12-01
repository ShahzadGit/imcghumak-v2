// ============================================
// 004-academic-setup T094 (P3b): period-wise read-only grids (FR-058, FR-060, research D9)
// ============================================

import { describe, expect, it } from "vitest";
import type { DayName } from "@/lib/timetable/clash-engine";
import { roomPeriodGrid, sectionPeriodGrid, teacherLoadGrid, type GridPlacement } from "@/lib/timetable/period-grid";

const MON_SAT: DayName[] = ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY"];
const PERIODS = [
  { id: 1, label: "P1", startMinute: 480, endMinute: 525, isBreak: false },
  { id: 2, label: "P2", startMinute: 525, endMinute: 570, isBreak: false },
  { id: 3, label: "Break", startMinute: 570, endMinute: 600, isBreak: true },
  { id: 4, label: "P3", startMinute: 600, endMinute: 645, isBreak: false },
];

const item = (over: Partial<GridPlacement> & Pick<GridPlacement, "groupId" | "course" | "sections">): GridPlacement => ({
  startMinute: 480,
  endMinute: 525,
  teacher: "Mr X",
  room: "R-101 (Block A)",
  days: MON_SAT,
  setDays: MON_SAT,
  ...over,
});

describe("sectionPeriodGrid", () => {
  it("has one row, the set's periods as columns (with breaks), and shared cells", () => {
    const grid = sectionPeriodGrid("Section ICS-A", "ICS-A", [
      item({ groupId: 1, course: "Physics", sections: ["ICS-A"], days: ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY"] }),
      item({ groupId: 2, course: "Physics Practical", sections: ["ICS-A"], days: ["FRIDAY", "SATURDAY"], room: "Lab-1 (Block A)" }),
      item({ groupId: 3, course: "Statistics", sections: ["ICS-A"], startMinute: 525, endMinute: 570, teacher: "Ms Y" }),
      item({ groupId: 4, course: "Economics", sections: ["ICS-A"], startMinute: 525, endMinute: 570, teacher: "Mr Z", room: "R-102 (Block A)" }),
    ], PERIODS);
    expect(grid.columns.map((c) => c.label)).toEqual(["P1", "P2", "Break", "P3"]);
    expect(grid.columns[2].isBreak).toBe(true);
    expect(grid.rows).toHaveLength(1);
    const row = grid.rows[0];
    expect(row.label).toBe("ICS-A");
    const p1 = row.cells[grid.columns[0].key];
    expect(p1.map((i) => [i.course, i.days])).toEqual([
      ["Physics", "Mon–Thu"],
      ["Physics Practical", "Fri, Sat"],
    ]);
    expect(row.cells[grid.columns[1].key].map((i) => [i.course, i.days])).toEqual([
      ["Economics", null],
      ["Statistics", null],
    ]);
    expect(grid.showTotals).toBe(false);
  });
});

describe("teacherLoadGrid", () => {
  const load = teacherLoadGrid("Mr X", [
    item({ groupId: 1, course: "Physics", sections: ["ICS-A"] }),
    item({ groupId: 2, course: "Physics Practical", sections: ["ICS-A"], startMinute: 600, endMinute: 645, days: ["TUESDAY", "THURSDAY"] }),
    item({ groupId: 3, course: "Physics", sections: ["ICS-B"], startMinute: 525, endMinute: 570 }),
    item({ groupId: 4, course: "Statistics", sections: ["ICS-A", "ICS-B"], startMinute: 600, endMinute: 645, days: ["MONDAY"] }),
  ], PERIODS);

  it("has one row per section and one for a combined class, with per-course, row and grand totals", () => {
    expect(load.rows.map((r) => r.label)).toEqual(["ICS-A", "ICS-A + ICS-B", "ICS-B"]);
    const a = load.rows[0];
    expect(a.perCourse).toEqual([
      { course: "Physics", periods: 6 },
      { course: "Physics Practical", periods: 2 },
    ]);
    expect(a.total).toBe(8);
    expect(load.rows[1].total).toBe(1);
    expect(load.rows[2].total).toBe(6);
    expect(load.grandTotal).toBe(15);
    expect(load.showTotals).toBe(true);
  });

  it("shows day names only on part-week placements", () => {
    const a = load.rows[0];
    const p3 = load.columns.find((c) => c.label === "P3")!;
    expect(a.cells[p3.key].map((i) => i.days)).toEqual(["Tue, Thu"]);
    const p1 = load.columns.find((c) => c.label === "P1")!;
    expect(a.cells[p1.key].map((i) => i.days)).toEqual([null]);
  });

  it("uses clock-range columns when no period list is given (sections on two period sets)", () => {
    const g = teacherLoadGrid("Mr X", [
      item({ groupId: 1, course: "Physics", sections: ["ICS-A"], startMinute: 480, endMinute: 525 }),
      item({ groupId: 2, course: "Physics", sections: ["BS-CS"], startMinute: 840, endMinute: 900 }),
      item({ groupId: 3, course: "Physics", sections: ["ICS-B"], startMinute: 480, endMinute: 525 }),
    ]);
    expect(g.columns.map((c) => c.label)).toEqual(["08:00–08:45", "14:00–15:00"]);
    expect(g.grandTotal).toBe(18);
  });
});

describe("roomPeriodGrid", () => {
  it("has one row per section or class using the room", () => {
    const g = roomPeriodGrid("Lab-1", [
      item({ groupId: 2, course: "Physics Practical", sections: ["ICS-A"], days: ["TUESDAY", "THURSDAY"] }),
      item({ groupId: 5, course: "Chemistry Practical", sections: ["PREMED-A"], days: ["MONDAY"] }),
    ], PERIODS);
    expect(g.rows.map((r) => [r.label, r.total])).toEqual([
      ["ICS-A", 2],
      ["PREMED-A", 1],
    ]);
  });
});
