// ============================================
// 004-academic-setup T061: "HH:mm" <-> minutes and overlap (end-exclusive)
// ============================================

import { describe, expect, it } from "vitest";
import { overlaps, toHHmm, toMinutes } from "@/lib/timetable/time";

describe("toMinutes", () => {
  it("parses HH:mm into minutes since midnight", () => {
    expect(toMinutes("00:00")).toBe(0);
    expect(toMinutes("08:00")).toBe(480);
    expect(toMinutes("08:45")).toBe(525);
    expect(toMinutes("23:59")).toBe(1439);
  });

  it("accepts a single-digit hour", () => {
    expect(toMinutes("8:05")).toBe(485);
  });

  it("rejects malformed or out-of-range times", () => {
    for (const bad of ["", "8", "24:00", "12:60", "ab:cd", "12:5", "-1:00"]) {
      expect(() => toMinutes(bad), bad).toThrow();
    }
  });
});

describe("toHHmm", () => {
  it("formats minutes as zero-padded HH:mm", () => {
    expect(toHHmm(0)).toBe("00:00");
    expect(toHHmm(485)).toBe("08:05");
    expect(toHHmm(1439)).toBe("23:59");
  });

  it("round-trips with toMinutes", () => {
    for (const m of [0, 59, 60, 525, 1000, 1439]) expect(toMinutes(toHHmm(m))).toBe(m);
  });
});

describe("overlaps", () => {
  const a = { start: 480, end: 525 }; // 08:00–08:45

  it("detects partial and full overlap", () => {
    expect(overlaps(a, { start: 510, end: 550 })).toBe(true); // 08:30–09:10
    expect(overlaps(a, { start: 490, end: 500 })).toBe(true); // inside
    expect(overlaps(a, { start: 400, end: 600 })).toBe(true); // around
    expect(overlaps(a, a)).toBe(true);
  });

  it("treats touching periods as not overlapping (end-exclusive)", () => {
    expect(overlaps(a, { start: 525, end: 570 })).toBe(false);
    expect(overlaps({ start: 435, end: 480 }, a)).toBe(false);
  });

  it("is false for disjoint periods", () => {
    expect(overlaps(a, { start: 600, end: 645 })).toBe(false);
  });
});
