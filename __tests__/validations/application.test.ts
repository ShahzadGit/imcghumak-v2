// T097: Unit tests — application + admin application validation schemas
import { describe, expect, it } from "vitest";
import { submitApplicationSchema, applicationFormSchema } from "@/lib/validations/application";
import {
  dashboardStatsSchema,
  listApplicationsSchema,
  approveApplicationSchema,
  rejectApplicationSchema,
  bulkApproveSchema,
  bulkRejectSchema,
  reprocessApplicationSchema,
  generateMeritListSchema,
  approveTopNSchema,
  meritOverrideSchema,
} from "@/lib/validations/admin-applications";

const firstError = (r: { success: boolean; error?: { errors: { message: string }[] } }) =>
  r.success ? undefined : r.error!.errors[0].message;

describe("submitApplicationSchema", () => {
  it("defaults selectedElectiveCourseIds to [] and coerces preferenceOrder", () => {
    const r = submitApplicationSchema.safeParse({ admissionWindowId: 1, preferenceOrder: "2" });
    expect(r.success).toBe(true);
    if (r.success) {
      expect(r.data.preferenceOrder).toBe(2);
      expect(r.data.selectedElectiveCourseIds).toEqual([]);
    }
  });

  it("enforces preference order 1–10", () => {
    expect(submitApplicationSchema.safeParse({ admissionWindowId: 1, preferenceOrder: 10 }).success).toBe(true);
    expect(firstError(submitApplicationSchema.safeParse({ admissionWindowId: 1, preferenceOrder: 0 }))).toBe(
      "Preference order must be at least 1"
    );
    expect(firstError(submitApplicationSchema.safeParse({ admissionWindowId: 1, preferenceOrder: 11 }))).toBe(
      "Preference order must not exceed 10"
    );
  });

  it("requires a window and rejects non-positive elective ids", () => {
    expect(firstError(submitApplicationSchema.safeParse({ admissionWindowId: 0, preferenceOrder: 1 }))).toBe(
      "Admission window is required"
    );
    expect(
      submitApplicationSchema.safeParse({ admissionWindowId: 1, preferenceOrder: 1, selectedElectiveCourseIds: [0] })
        .success
    ).toBe(false);
  });
});

describe("applicationFormSchema", () => {
  it("coerces string ids from form inputs", () => {
    const r = applicationFormSchema.safeParse({
      admissionWindowId: "4",
      preferenceOrder: "1",
      selectedElectiveCourseIds: ["7", "8"],
    });
    expect(r.success && r.data.selectedElectiveCourseIds).toEqual([7, 8]);
  });
});

describe("listApplicationsSchema", () => {
  it("applies defaults for sort and pagination", () => {
    const r = listApplicationsSchema.safeParse({});
    expect(r.success).toBe(true);
    if (r.success) {
      expect(r.data).toMatchObject({ sortBy: "applicationDate", sortOrder: "desc", page: 1, pageSize: 25 });
    }
  });

  it("caps pageSize at 100 and search at 100 chars", () => {
    expect(listApplicationsSchema.safeParse({ pageSize: 100 }).success).toBe(true);
    expect(listApplicationsSchema.safeParse({ pageSize: 101 }).success).toBe(false);
    expect(firstError(listApplicationsSchema.safeParse({ search: "x".repeat(101) }))).toBe("Search term too long");
  });

  it("rejects unknown status/source/sort values", () => {
    expect(listApplicationsSchema.safeParse({ status: "WAITLISTED" }).success).toBe(false);
    expect(listApplicationsSchema.safeParse({ source: "EMAIL" }).success).toBe(false);
    expect(listApplicationsSchema.safeParse({ sortBy: "cnic" }).success).toBe(false);
  });
});

describe("dashboardStatsSchema", () => {
  it("accepts empty input and rejects non-positive sessionId", () => {
    expect(dashboardStatsSchema.safeParse({}).success).toBe(true);
    expect(dashboardStatsSchema.safeParse({ sessionId: 0 }).success).toBe(false);
  });
});

describe("approve / reject schemas", () => {
  it("approve: remarks optional, max 1000", () => {
    expect(approveApplicationSchema.safeParse({ applicationId: "a" }).success).toBe(true);
    expect(approveApplicationSchema.safeParse({ applicationId: "a", remarks: "x".repeat(1000) }).success).toBe(true);
    expect(firstError(approveApplicationSchema.safeParse({ applicationId: "a", remarks: "x".repeat(1001) }))).toBe(
      "Remarks must not exceed 1000 characters"
    );
  });

  it("reject: remarks are required", () => {
    expect(firstError(rejectApplicationSchema.safeParse({ applicationId: "a", remarks: "" }))).toBe(
      "Remarks are required for rejection"
    );
    expect(firstError(rejectApplicationSchema.safeParse({ applicationId: "", remarks: "r" }))).toBe(
      "Application ID is required"
    );
  });
});

describe("bulk schemas", () => {
  it("require at least one application", () => {
    expect(firstError(bulkApproveSchema.safeParse({ applicationIds: [] }))).toBe(
      "At least one application must be selected"
    );
    expect(firstError(bulkRejectSchema.safeParse({ applicationIds: [], remarks: "r" }))).toBe(
      "At least one application must be selected"
    );
  });

  it("bulk reject requires remarks", () => {
    expect(bulkRejectSchema.safeParse({ applicationIds: ["a"] }).success).toBe(false);
    expect(bulkRejectSchema.safeParse({ applicationIds: ["a"], remarks: "Incomplete" }).success).toBe(true);
  });
});

describe("reprocessApplicationSchema", () => {
  it("only allows APPROVED/REJECTED as new status", () => {
    expect(reprocessApplicationSchema.safeParse({ applicationId: "a", newStatus: "APPROVED" }).success).toBe(true);
    expect(firstError(reprocessApplicationSchema.safeParse({ applicationId: "a", newStatus: "PENDING" }))).toBe(
      "Please select a valid status"
    );
  });
});

describe("merit schemas", () => {
  it("generateMeritList requires a window", () => {
    expect(firstError(generateMeritListSchema.safeParse({ windowId: 0 }))).toBe("Window is required");
  });

  it("approveTopN coerces count and requires >= 1 whole number", () => {
    const r = approveTopNSchema.safeParse({ windowId: 1, count: "60" });
    expect(r.success && r.data.count).toBe(60);
    expect(firstError(approveTopNSchema.safeParse({ windowId: 1, count: 0 }))).toBe("Count must be at least 1");
    expect(firstError(approveTopNSchema.safeParse({ windowId: 1, count: 2.5 }))).toBe("Count must be a whole number");
  });

  it("meritOverride only allows APPROVED/REJECTED", () => {
    expect(firstError(meritOverrideSchema.safeParse({ applicationId: "a", action: "PENDING" }))).toBe(
      "Please select a valid action"
    );
  });
});
