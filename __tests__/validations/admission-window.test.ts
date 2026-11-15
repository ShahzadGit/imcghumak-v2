// T097: Unit tests — admission window validation schemas
import { describe, expect, it } from "vitest";
import {
  createWindowSchema,
  updateWindowStatusSchema,
  updateWindowSchema,
  listWindowsSchema,
  windowFormSchema,
  validWindowTransitions,
} from "@/lib/validations/admission-window";

const firstError = (r: { success: boolean; error?: { errors: { message: string }[] } }) =>
  r.success ? undefined : r.error!.errors[0].message;

const valid = {
  programId: 1,
  disciplineId: 2,
  sessionId: 3,
  startDate: "2026-12-01",
  endDate: "2026-12-31",
};

describe("createWindowSchema", () => {
  it("accepts valid input with optional/null maxSeats", () => {
    expect(createWindowSchema.safeParse(valid).success).toBe(true);
    expect(createWindowSchema.safeParse({ ...valid, maxSeats: null }).success).toBe(true);
    expect(createWindowSchema.safeParse({ ...valid, maxSeats: 1 }).success).toBe(true);
  });

  it("rejects maxSeats of 0 and fractional seats", () => {
    expect(firstError(createWindowSchema.safeParse({ ...valid, maxSeats: 0 }))).toBe("Seats must be at least 1");
    expect(firstError(createWindowSchema.safeParse({ ...valid, maxSeats: 1.5 }))).toBe(
      "Seats must be a whole number"
    );
  });

  it("rejects endDate not after startDate", () => {
    expect(firstError(createWindowSchema.safeParse({ ...valid, endDate: "2026-12-01" }))).toBe(
      "End date must be after start date"
    );
  });

  it("requires program/discipline/session", () => {
    expect(firstError(createWindowSchema.safeParse({ ...valid, programId: 0 }))).toBe("Program is required");
    expect(firstError(createWindowSchema.safeParse({ ...valid, disciplineId: -1 }))).toBe("Discipline is required");
    expect(firstError(createWindowSchema.safeParse({ ...valid, sessionId: 0 }))).toBe(
      "Academic session is required"
    );
  });
});

describe("updateWindowStatusSchema", () => {
  it("only allows OPEN/CLOSED/CANCELLED targets", () => {
    expect(updateWindowStatusSchema.safeParse({ id: 1, status: "CLOSED" }).success).toBe(true);
    expect(firstError(updateWindowStatusSchema.safeParse({ id: 1, status: "DRAFT" }))).toBe(
      "Please select a valid status"
    );
  });
});

describe("validWindowTransitions", () => {
  it("encodes the DRAFT→OPEN→CLOSED lifecycle with CANCEL from DRAFT/OPEN only", () => {
    expect(validWindowTransitions.DRAFT).toEqual(["OPEN", "CANCELLED"]);
    expect(validWindowTransitions.OPEN).toEqual(["CLOSED", "CANCELLED"]);
    expect(validWindowTransitions.CLOSED).toEqual([]);
    expect(validWindowTransitions.CANCELLED).toEqual([]);
  });
});

describe("updateWindowSchema", () => {
  it("allows partial updates and validates date order when both present", () => {
    expect(updateWindowSchema.safeParse({ id: 1, maxSeats: 50 }).success).toBe(true);
    expect(updateWindowSchema.safeParse({ id: 1, startDate: "2026-12-10", endDate: "2026-12-01" }).success).toBe(false);
  });
});

describe("listWindowsSchema", () => {
  it("accepts empty filters and rejects unknown status", () => {
    expect(listWindowsSchema.safeParse({}).success).toBe(true);
    expect(listWindowsSchema.safeParse({ status: "ARCHIVED" }).success).toBe(false);
  });
});

describe("windowFormSchema", () => {
  it("coerces string ids from form selects", () => {
    const r = windowFormSchema.safeParse({ ...valid, programId: "1", disciplineId: "2", sessionId: "3" });
    expect(r.success).toBe(true);
    if (r.success) expect(r.data.programId).toBe(1);
  });
});
