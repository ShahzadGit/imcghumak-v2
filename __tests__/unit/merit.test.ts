// ============================================
// T006 (004-academic-setup): shared merit calculation (lib/merit.ts)
// ============================================

import { describe, expect, it } from "vitest";
import { bestPercentage, bestRecord } from "@/lib/merit";

describe("bestPercentage", () => {
  it("returns null when there are no usable records", () => {
    expect(bestPercentage([])).toBeNull();
    expect(bestPercentage([{ totalMarks: null, marksObtained: 500 }])).toBeNull();
    expect(bestPercentage([{ totalMarks: 0, marksObtained: 0 }])).toBeNull();
  });

  it("returns the highest percentage", () => {
    expect(
      bestPercentage([
        { totalMarks: 1100, marksObtained: 880 }, // 80
        { totalMarks: 500, marksObtained: 450 }, // 90
        { totalMarks: 1000, marksObtained: 700 }, // 70
      ])
    ).toBeCloseTo(90);
  });
});

describe("bestRecord", () => {
  it("keeps the record fields of the best one", () => {
    const r = bestRecord([
      { degreeName: "Matric", totalMarks: 1100, marksObtained: 880 },
      { degreeName: "HSSC", totalMarks: 1100, marksObtained: 990 },
    ]);
    expect(r?.degreeName).toBe("HSSC");
    expect(r?.percentage).toBeCloseTo(90);
  });
});
