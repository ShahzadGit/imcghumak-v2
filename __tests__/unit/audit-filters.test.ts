// ============================================
// 004-academic-setup T090: audit-log viewer filters from the URL (FR-070)
// ============================================

import { describe, expect, it } from "vitest";
import { parseAuditFilters } from "@/lib/academic-setup/audit-filters";

describe("parseAuditFilters", () => {
  it("defaults to every entity, no dates, page 1", () => {
    expect(parseAuditFilters({})).toEqual({ entityType: null, from: null, to: null, page: 1 });
  });

  it("reads the entity, an inclusive date range and the page", () => {
    const f = parseAuditFilters({ entity: "StudentEnrollment", from: "2026-12-01", to: "2026-12-02", page: "3" });
    expect(f.entityType).toBe("StudentEnrollment");
    expect(f.from).toEqual(new Date(2026, 11, 1));
    // `to` is exclusive internally: the start of the day after the chosen date
    expect(f.to).toEqual(new Date(2026, 11, 3));
    expect(f.page).toBe(3);
  });

  it("ignores bad values instead of failing", () => {
    expect(
      parseAuditFilters({ entity: "Robert'); DROP", from: "2026-13-45", to: "yesterday", page: "-2" })
    ).toEqual({ entityType: null, from: null, to: null, page: 1 });
    expect(parseAuditFilters({ entity: "", page: "abc" })).toMatchObject({ entityType: null, page: 1 });
    expect(parseAuditFilters({ from: "2026-02-30" }).from).toBeNull();
  });

  it("takes the first value when a parameter repeats", () => {
    expect(parseAuditFilters({ entity: ["Room", "Shift"] }).entityType).toBe("Room");
  });
});
