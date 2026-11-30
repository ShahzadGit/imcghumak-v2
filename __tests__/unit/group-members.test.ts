// ============================================
// T052 (004-academic-setup P2): derived group members and planned teacher load (research D2, FR-044)
// ============================================

import { describe, expect, it } from "vitest";
import {
  activeKey,
  combinedName,
  computePlannedLoad,
  selectGroupMembers,
  type MemberCandidate,
} from "@/lib/academic-setup/class-groups";

const STATS = 7;
const PHYSICS = 8;

function enrollment(
  id: string,
  sectionId: number | null,
  courses: { courseId: number; status?: "ACTIVE" | "DROPPED" | "COMPLETED" }[] = [],
  status: MemberCandidate["status"] = "ACTIVE"
): MemberCandidate {
  return {
    id,
    sectionId,
    status,
    registeredCourses: courses.map((c) => ({ courseId: c.courseId, status: c.status ?? "ACTIVE" })),
  };
}

describe("selectGroupMembers", () => {
  const enrollments = [
    enrollment("a1", 1, [{ courseId: STATS }]),
    enrollment("a2", 1, [{ courseId: PHYSICS }]),
    enrollment("b1", 2, [{ courseId: STATS }]),
    enrollment("b2", 2, [{ courseId: STATS, status: "DROPPED" }]),
    enrollment("c1", 3, [{ courseId: STATS }]),
    enrollment("x1", null, [{ courseId: STATS }]),
    enrollment("d1", 1, [{ courseId: STATS }], "DROPPED"),
  ];

  it("takes every ACTIVE enrollment of the member sections for a compulsory course", () => {
    expect(selectGroupMembers({ id: 1, isCompulsory: true }, [1, 2], enrollments).sort()).toEqual([
      "a1",
      "a2",
      "b1",
      "b2",
    ]);
  });

  it("takes only ACTIVE registrations for an elective", () => {
    expect(selectGroupMembers({ id: STATS, isCompulsory: false }, [1, 2], enrollments).sort()).toEqual(["a1", "b1"]);
  });

  it("ignores unsectioned students, other sections and inactive enrollments", () => {
    const members = selectGroupMembers({ id: STATS, isCompulsory: false }, [1], enrollments);
    expect(members).toEqual(["a1"]);
    expect(members).not.toContain("x1");
    expect(members).not.toContain("d1");
    expect(members).not.toContain("c1");
  });

  it("follows an elective change without any stored membership", () => {
    const after = enrollments.map((e) =>
      e.id === "a2" ? enrollment("a2", 1, [{ courseId: PHYSICS, status: "DROPPED" }, { courseId: STATS }]) : e
    );
    expect(selectGroupMembers({ id: STATS, isCompulsory: false }, [1], after).sort()).toEqual(["a1", "a2"]);
  });

  it("returns nothing for an empty section list", () => {
    expect(selectGroupMembers({ id: 1, isCompulsory: true }, [], enrollments)).toEqual([]);
  });
});

describe("computePlannedLoad", () => {
  it("counts a combined group once and sums separate classes", () => {
    const load = computePlannedLoad(
      [
        // combined group 10 (two ACTIVE rows, one per section)
        { facultyId: "z", assignmentId: 1, classGroupId: 10, weeklyPeriods: 6 },
        { facultyId: "z", assignmentId: 2, classGroupId: 10, weeklyPeriods: 6 },
        { facultyId: "z", assignmentId: 3, classGroupId: 11, weeklyPeriods: 5 },
        { facultyId: "y", assignmentId: 4, classGroupId: 12, weeklyPeriods: 4 },
      ],
      30
    );
    expect(load.get("z")).toEqual({ facultyId: "z", plannedPeriods: 11, overWeeklyLimit: false });
    expect(load.get("y")?.plannedPeriods).toBe(4);
  });

  it("treats a missing target as 0 and rows without a group separately", () => {
    const load = computePlannedLoad(
      [
        { facultyId: "z", assignmentId: 1, classGroupId: null, weeklyPeriods: 3 },
        { facultyId: "z", assignmentId: 2, classGroupId: null, weeklyPeriods: 3 },
        { facultyId: "z", assignmentId: 3, classGroupId: 5, weeklyPeriods: null },
      ],
      30
    );
    expect(load.get("z")?.plannedPeriods).toBe(6);
  });

  it("flags only loads above the limit", () => {
    const rows = [
      { facultyId: "z", assignmentId: 1, classGroupId: 1, weeklyPeriods: 6 },
      { facultyId: "z", assignmentId: 2, classGroupId: 2, weeklyPeriods: 6 },
    ];
    expect(computePlannedLoad(rows, 12).get("z")?.overWeeklyLimit).toBe(false);
    expect(computePlannedLoad(rows, 11).get("z")?.overWeeklyLimit).toBe(true);
  });
});

describe("activeKey and combinedName", () => {
  it("builds the per course-section key", () => {
    expect(activeKey(3, 14, 1)).toBe("3:14:1");
  });

  it("lists section names in order", () => {
    expect(combinedName("Statistics", ["ICS-B", "ICS-A"])).toBe("Statistics (ICS-A + ICS-B)");
  });
});
