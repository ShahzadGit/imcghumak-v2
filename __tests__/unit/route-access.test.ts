// ============================================
// T005 (004-academic-setup): dashboard route resolution, longest-prefix match (FR-002, FR-003, D7)
// ============================================

import { describe, expect, it } from "vitest";
import { canAccessRoute, resolveAllowedRoles } from "@/lib/route-access";

describe("resolveAllowedRoles", () => {
  it("picks the longest matching prefix", () => {
    expect(resolveAllowedRoles("/dashboard/admin")).toEqual(["ADMIN"]);
    expect(resolveAllowedRoles("/dashboard/admin/academic-setup/enrollment")).toEqual(["ADMIN", "STAFF"]);
    expect(resolveAllowedRoles("/dashboard/admin/admissions/applications/abc")).toEqual(["ADMIN", "STAFF"]);
    expect(resolveAllowedRoles("/dashboard/admin/admissions/windows")).toEqual(["ADMIN"]);
  });

  it("matches whole path segments only", () => {
    expect(resolveAllowedRoles("/dashboard/admin/academic-setupx")).toEqual(["ADMIN"]);
    expect(resolveAllowedRoles("/dashboard/adminx")).toBeNull();
  });

  it("returns null outside the dashboard map", () => {
    expect(resolveAllowedRoles("/about")).toBeNull();
  });
});

describe("canAccessRoute", () => {
  it("lets STAFF into academic setup and applications only", () => {
    expect(canAccessRoute("STAFF", "/dashboard/admin/academic-setup")).toBe(true);
    expect(canAccessRoute("STAFF", "/dashboard/admin/academic-setup/sectioning")).toBe(true);
    expect(canAccessRoute("STAFF", "/dashboard/admin/admissions/applications")).toBe(true);
    expect(canAccessRoute("STAFF", "/dashboard/admin/admissions/applications/xyz")).toBe(true);
    expect(canAccessRoute("STAFF", "/dashboard/admin")).toBe(false);
    expect(canAccessRoute("STAFF", "/dashboard/admin/academic/sections")).toBe(false);
    expect(canAccessRoute("STAFF", "/dashboard/admin/admissions/merit")).toBe(false);
    expect(canAccessRoute("STAFF", "/dashboard/staff")).toBe(true);
  });

  it("lets ADMIN in everywhere", () => {
    for (const p of [
      "/dashboard/admin",
      "/dashboard/admin/academic-setup",
      "/dashboard/faculty",
      "/dashboard/student",
      "/dashboard/staff",
    ]) {
      expect(canAccessRoute("ADMIN", p)).toBe(true);
    }
  });

  it("keeps FACULTY and STUDENT out of admin routes", () => {
    expect(canAccessRoute("FACULTY", "/dashboard/admin/academic-setup")).toBe(false);
    expect(canAccessRoute("STUDENT", "/dashboard/admin/admissions/applications")).toBe(false);
    expect(canAccessRoute("STUDENT", "/dashboard/student/admissions")).toBe(true);
  });

  it("allows unmapped dashboard paths (handled elsewhere)", () => {
    expect(canAccessRoute("STUDENT", "/dashboard")).toBe(true);
  });
});
