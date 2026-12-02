// ============================================
// 004-academic-setup T093 (P3b): placements: per-day entries <-> week-long placements (FR-053, research D9)
// ============================================

import { describe, expect, it } from "vitest";
import type { ClashReport, DayName } from "@/lib/timetable/clash-engine";
import {
  expandPlacement,
  formatDays,
  groupClashesByPlacement,
  parallelElectiveKeys,
  placementKey,
  PlacementError,
  toPlacements,
} from "@/lib/timetable/placements";

const MON_SAT: DayName[] = ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY"];
const SET = {
  days: MON_SAT,
  periods: [
    { id: 1, label: "P1", startMinute: 480, endMinute: 525, isBreak: false },
    { id: 2, label: "P2", startMinute: 525, endMinute: 570, isBreak: false },
    { id: 3, label: "Break", startMinute: 570, endMinute: 600, isBreak: true },
  ],
};

const row = (classGroupId: number, day: DayName, periodId: number, roomId: number, status?: "DRAFT" | "PUBLISHED") => ({
  classGroupId,
  day,
  periodId,
  roomId,
  ...(status ? { status } : {}),
});

describe("toPlacements", () => {
  it("merges one group's per-day rows in one period and room into one placement with sorted days", () => {
    const rows = [row(7, "WEDNESDAY", 1, 10), row(7, "MONDAY", 1, 10), row(7, "TUESDAY", 1, 10)];
    expect(toPlacements(rows)).toEqual([
      { key: placementKey(7, 1, 10), classGroupId: 7, periodId: 1, roomId: 10, days: ["MONDAY", "TUESDAY", "WEDNESDAY"] },
    ]);
  });

  it("splits by room, by period and by group", () => {
    const rows = [row(7, "MONDAY", 1, 10), row(7, "FRIDAY", 1, 11), row(7, "MONDAY", 2, 10), row(8, "MONDAY", 1, 10)];
    expect(toPlacements(rows).map((p) => p.key).sort()).toEqual(
      [placementKey(7, 1, 10), placementKey(7, 1, 11), placementKey(7, 2, 10), placementKey(8, 1, 10)].sort()
    );
  });

  it("never merges DRAFT with PUBLISHED rows", () => {
    const rows = [row(7, "MONDAY", 1, 10, "DRAFT"), row(7, "TUESDAY", 1, 10, "PUBLISHED")];
    const out = toPlacements(rows);
    expect(out).toHaveLength(2);
    expect(out.map((p) => p.days)).toEqual([["MONDAY"], ["TUESDAY"]]);
  });
});

describe("expandPlacement", () => {
  it("round-trips: one row per day with the period's minutes", () => {
    const p = { key: placementKey(7, 2, 10), classGroupId: 7, periodId: 2, roomId: 10, days: ["MONDAY", "THURSDAY"] as DayName[] };
    const rows = expandPlacement(p, SET);
    expect(rows).toEqual([
      { classGroupId: 7, day: "MONDAY", periodId: 2, startMinute: 525, endMinute: 570, roomId: 10 },
      { classGroupId: 7, day: "THURSDAY", periodId: 2, startMinute: 525, endMinute: 570, roomId: 10 },
    ]);
    expect(toPlacements(rows)).toEqual([p]);
  });

  it("rejects a day outside the period set, an empty day list, an unknown period and a break", () => {
    const base = { key: "k", classGroupId: 7, periodId: 1, roomId: 10 };
    const sunless = { days: ["MONDAY", "TUESDAY"] as DayName[], periods: SET.periods };
    expect(() => expandPlacement({ ...base, days: ["SATURDAY"] }, sunless)).toThrow(PlacementError);
    expect(() => expandPlacement({ ...base, days: [] }, SET)).toThrow(/at least one day/);
    expect(() => expandPlacement({ ...base, periodId: 99, days: ["MONDAY"] }, SET)).toThrow(PlacementError);
    try {
      expandPlacement({ ...base, periodId: 3, days: ["MONDAY"] }, SET);
      expect.unreachable();
    } catch (e) {
      expect(e).toBeInstanceOf(PlacementError);
      expect((e as PlacementError).code).toBe("PRECONDITION");
    }
  });
});

describe("formatDays", () => {
  it("is null for every day of the set, and names the days otherwise", () => {
    expect(formatDays(MON_SAT, MON_SAT)).toBeNull();
    expect(formatDays(["TUESDAY", "THURSDAY"], MON_SAT)).toBe("Tue, Thu");
    expect(formatDays(["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY"], MON_SAT)).toBe("Mon–Thu");
    expect(formatDays(["MONDAY", "TUESDAY", "THURSDAY"], MON_SAT)).toBe("Mon, Tue, Thu");
    expect(formatDays(["FRIDAY", "SATURDAY"], MON_SAT)).toBe("Fri, Sat");
    expect(formatDays(["THURSDAY", "MONDAY", "WEDNESDAY", "TUESDAY", "SATURDAY"], MON_SAT)).toBe("Mon–Thu, Sat");
  });
});

describe("groupClashesByPlacement", () => {
  it("collects one message per clash with the days it happens on, for both placements involved", () => {
    const a = { key: placementKey(1, 1, 10), classGroupId: 1, periodId: 1, roomId: 10, days: MON_SAT };
    const b = { key: placementKey(2, 1, 11), classGroupId: 2, periodId: 1, roomId: 11, days: ["MONDAY", "TUESDAY"] as DayName[] };
    const report: ClashReport = {
      warnings: [],
      clashes: (["MONDAY", "TUESDAY"] as DayName[]).map((day) => ({
        kind: "TEACHER" as const,
        day,
        start: 480,
        end: 525,
        entryKeys: [`1|${day}|480`, `2|${day}|480`] as [string, string],
        message: `Mr X already teaches Physics (ICS-B) ${day === "MONDAY" ? "Mon" : "Tue"} 08:00–08:45`,
      })),
    };
    const out = groupClashesByPlacement(report, [a, b], SET);
    expect(out[a.key]).toEqual([{ kind: "TEACHER", message: "Mr X already teaches Physics (ICS-B) 08:00–08:45", days: ["MONDAY", "TUESDAY"] }]);
    expect(out[b.key]).toHaveLength(1);
  });

  it("shows the second placement of a pair the message naming the first, never itself", () => {
    const eng = { key: placementKey(1, 1, 10), classGroupId: 1, periodId: 1, roomId: 10, days: ["MONDAY"] as DayName[] };
    const urdu = { key: placementKey(2, 1, 11), classGroupId: 2, periodId: 1, roomId: 11, days: ["MONDAY"] as DayName[] };
    const report: ClashReport = {
      warnings: [],
      clashes: [
        {
          kind: "TEACHER",
          day: "MONDAY",
          start: 480,
          end: 525,
          entryKeys: ["1|MONDAY|480", "2|MONDAY|480"],
          message: "Mr X already teaches Urdu-I (D) Mon 08:00–08:45",
          otherMessage: "Mr X already teaches English-I (B) Mon 08:00–08:45",
        },
      ],
    };
    const out = groupClashesByPlacement(report, [eng, urdu], SET);
    expect(out[eng.key]).toEqual([{ kind: "TEACHER", message: "Mr X already teaches Urdu-I (D) 08:00–08:45", days: ["MONDAY"] }]);
    expect(out[urdu.key]).toEqual([{ kind: "TEACHER", message: "Mr X already teaches English-I (B) 08:00–08:45", days: ["MONDAY"] }]);
  });
});

describe("parallelElectiveKeys", () => {
  const at = (groupId: number) => ({ key: placementKey(groupId, 1, groupId), classGroupId: groupId, periodId: 1, roomId: groupId, days: MON_SAT });
  const elective = new Set([2, 3, 4]); // 1 is compulsory
  const isElective = (id: number) => elective.has(id);

  it("marks two or more electives sharing a cell (e.g. Economics and Statistics for one section)", () => {
    const items = [at(2), at(3)];
    expect(parallelElectiveKeys(items, isElective, new Set())).toEqual([items[0].key, items[1].key]);
  });

  it("does not mark a single elective, a compulsory course, or electives that clash", () => {
    expect(parallelElectiveKeys([at(2)], isElective, new Set())).toEqual([]);
    expect(parallelElectiveKeys([at(1), at(2)], isElective, new Set())).toEqual([]);
    const items = [at(2), at(3), at(4)];
    // 3 clashes (e.g. shares students with 2): only 2 and 4 run in parallel
    expect(parallelElectiveKeys(items, isElective, new Set([items[1].key]))).toEqual([items[0].key, items[2].key]);
    expect(parallelElectiveKeys([at(2), at(3)], isElective, new Set([at(3).key]))).toEqual([]);
  });
});
