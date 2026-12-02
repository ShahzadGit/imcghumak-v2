// ============================================
// T004 (004-academic-setup): permission matrix (FR-001, FR-002, research D7)
// ============================================

import { describe, expect, it } from "vitest";
import type { Role } from "@prisma/client";
import { PERMISSIONS, can, type PermissionKey } from "@/lib/academic-setup/permissions";

const ADMIN_ONLY: PermissionKey[] = [
  "enrollment.reverse",
  "rollNumberFormat.edit",
  "assignment.edit",
  "combinedClass.manage",
  "settings.edit",
  "audit.view", // T090 (FR-070)
];

const ADMIN_AND_STAFF: PermissionKey[] = [
  "enrollment.list",
  "enrollment.confirm",
  "application.approveWithElectives",
  "sectioning.manage",
  "sectioning.lock",
  "pending.manage",
  "rollNumber.generate",
  "student.changeDiscipline",
  "student.changeElectives",
  "rollNumberFormat.view",
  "assignment.view",
  "periods.manage",
  "shifts.manage",
  "rooms.manage",
  "roomTypes.manage",
  "courseTargets.edit",
  "timetable.view",
  "timetable.edit",
  "timetable.publish",
  "timetable.print",
];

const ALL_ROLES: Role[] = ["ADMIN", "STAFF", "FACULTY", "STUDENT", "PARENT"];

describe("permission matrix", () => {
  it("covers every key exactly once across the groups", () => {
    const keys = Object.keys(PERMISSIONS).sort();
    expect(keys).toEqual([...ADMIN_ONLY, ...ADMIN_AND_STAFF, "myTimetable.view"].sort());
  });

  it.each(ADMIN_ONLY)("%s is ADMIN only", (key) => {
    for (const role of ALL_ROLES) {
      expect(can(role, key)).toBe(role === "ADMIN");
    }
  });

  it.each(ADMIN_AND_STAFF)("%s is ADMIN and STAFF", (key) => {
    for (const role of ALL_ROLES) {
      expect(can(role, key)).toBe(role === "ADMIN" || role === "STAFF");
    }
  });

  it("myTimetable.view is FACULTY and STUDENT only", () => {
    for (const role of ALL_ROLES) {
      expect(can(role, "myTimetable.view")).toBe(role === "FACULTY" || role === "STUDENT");
    }
  });

  it("returns false for unknown roles", () => {
    expect(can(undefined, "enrollment.list")).toBe(false);
    expect(can(null, "enrollment.list")).toBe(false);
  });
});
