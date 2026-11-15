// T097: Unit tests — academic validation schemas
import { describe, expect, it } from "vitest";
import {
  createProgramSchema,
  updateProgramSchema,
  programFormSchema,
  createDisciplineSchema,
  linkDisciplineSchema,
  updateProgramDisciplineSchema,
  createCourseSchema,
  courseFormSchema,
  manageCourseDisciplinesSchema,
  createSectionSchema,
  createSessionSchema,
  updateSessionSchema,
  toggleSessionActiveSchema,
} from "@/lib/validations/academic";

const firstError = (r: { success: boolean; error?: { errors: { message: string }[] } }) =>
  r.success ? undefined : r.error!.errors[0].message;

describe("createProgramSchema", () => {
  const valid = {
    name: "HSSC",
    code: "hssc",
    academicType: "ANNUAL" as const,
    durationYears: 2,
    totalLevels: 2,
  };

  it("accepts valid input, uppercases code, defaults maxApplicationsPerStudent to 3", () => {
    const r = createProgramSchema.safeParse(valid);
    expect(r.success).toBe(true);
    if (r.success) {
      expect(r.data.code).toBe("HSSC");
      expect(r.data.maxApplicationsPerStudent).toBe(3);
    }
  });

  it("rejects name shorter than 2 characters", () => {
    expect(firstError(createProgramSchema.safeParse({ ...valid, name: "H" }))).toBe(
      "Program name must be at least 2 characters"
    );
  });

  it("rejects code longer than 20 characters", () => {
    expect(firstError(createProgramSchema.safeParse({ ...valid, code: "X".repeat(21) }))).toBe(
      "Program code must not exceed 20 characters"
    );
  });

  it("accepts boundary values durationYears=10, totalLevels=20 and rejects 11/21", () => {
    expect(createProgramSchema.safeParse({ ...valid, durationYears: 10, totalLevels: 20 }).success).toBe(true);
    expect(firstError(createProgramSchema.safeParse({ ...valid, durationYears: 11 }))).toBe(
      "Duration must not exceed 10 years"
    );
    expect(firstError(createProgramSchema.safeParse({ ...valid, totalLevels: 21 }))).toBe(
      "Total levels must not exceed 20"
    );
  });

  it("rejects invalid academic type", () => {
    expect(firstError(createProgramSchema.safeParse({ ...valid, academicType: "QUARTER" }))).toBe(
      "Please select a valid academic type"
    );
  });

  it("rejects non-integer and zero values", () => {
    expect(firstError(createProgramSchema.safeParse({ ...valid, durationYears: 1.5 }))).toBe(
      "Duration must be a whole number"
    );
    expect(firstError(createProgramSchema.safeParse({ ...valid, maxApplicationsPerStudent: 0 }))).toBe(
      "Must be at least 1"
    );
  });
});

describe("updateProgramSchema", () => {
  it("requires a positive id and allows partial updates", () => {
    expect(updateProgramSchema.safeParse({ id: 1 }).success).toBe(true);
    expect(firstError(updateProgramSchema.safeParse({ id: 0 }))).toBe("Program ID is required");
  });
});

describe("programFormSchema", () => {
  it("coerces numeric strings from form inputs", () => {
    const r = programFormSchema.safeParse({
      name: "ADP",
      code: "ADP",
      academicType: "SEMESTER",
      durationYears: "2",
      totalLevels: "4",
    });
    expect(r.success).toBe(true);
    if (r.success) expect(r.data.totalLevels).toBe(4);
  });
});

describe("createDisciplineSchema", () => {
  it("uppercases code and enforces name length", () => {
    const r = createDisciplineSchema.safeParse({ name: "Pre-Medical", code: "premed" });
    expect(r.success && r.data.code).toBe("PREMED");
    expect(firstError(createDisciplineSchema.safeParse({ name: "P", code: "P" }))).toBe(
      "Discipline name must be at least 2 characters"
    );
    expect(firstError(createDisciplineSchema.safeParse({ name: "Pre", code: "" }))).toBe(
      "Discipline code is required"
    );
  });
});

describe("linkDisciplineSchema", () => {
  it("defaults elective limits to 0", () => {
    const r = linkDisciplineSchema.safeParse({ programId: 1, disciplineId: 2 });
    expect(r.success).toBe(true);
    if (r.success) expect([r.data.minElectives, r.data.maxElectives]).toEqual([0, 0]);
  });

  it("accepts max == min boundary and rejects max < min", () => {
    expect(linkDisciplineSchema.safeParse({ programId: 1, disciplineId: 2, minElectives: 2, maxElectives: 2 }).success).toBe(true);
    expect(
      firstError(linkDisciplineSchema.safeParse({ programId: 1, disciplineId: 2, minElectives: 3, maxElectives: 2 }))
    ).toBe("Maximum electives must be greater than or equal to minimum electives");
  });

  it("rejects negative minimum", () => {
    expect(
      firstError(linkDisciplineSchema.safeParse({ programId: 1, disciplineId: 2, minElectives: -1, maxElectives: 2 }))
    ).toBe("Minimum electives cannot be negative");
  });
});

describe("updateProgramDisciplineSchema", () => {
  it("only cross-validates when both limits are supplied", () => {
    expect(updateProgramDisciplineSchema.safeParse({ id: 1, maxElectives: 0 }).success).toBe(true);
    expect(updateProgramDisciplineSchema.safeParse({ id: 1, minElectives: 3, maxElectives: 1 }).success).toBe(false);
  });
});

describe("createCourseSchema", () => {
  const valid = {
    name: "Physics",
    code: "phy101",
    programId: 1,
    programLevelId: 1,
    isCompulsory: false,
    disciplineIds: [1],
  };

  it("accepts valid input and uppercases code", () => {
    const r = createCourseSchema.safeParse(valid);
    expect(r.success && r.data.code).toBe("PHY101");
  });

  it("requires at least one discipline", () => {
    expect(firstError(createCourseSchema.safeParse({ ...valid, disciplineIds: [] }))).toBe(
      "At least one discipline must be selected"
    );
  });

  it("requires isCompulsory to be specified", () => {
    const { isCompulsory: _omit, ...rest } = valid;
    void _omit;
    expect(firstError(createCourseSchema.safeParse(rest))).toBe(
      "Please specify if the course is compulsory"
    );
  });

  it("allows null creditHours, accepts 12 and rejects 13", () => {
    expect(createCourseSchema.safeParse({ ...valid, creditHours: null }).success).toBe(true);
    expect(createCourseSchema.safeParse({ ...valid, creditHours: 12 }).success).toBe(true);
    expect(firstError(createCourseSchema.safeParse({ ...valid, creditHours: 13 }))).toBe(
      "Credit hours must not exceed 12"
    );
  });
});

describe("courseFormSchema", () => {
  it("defaults isCompulsory to true and coerces ids", () => {
    const r = courseFormSchema.safeParse({
      name: "English",
      code: "ENG",
      programId: "1",
      programLevelId: "2",
      disciplineIds: ["3"],
    });
    expect(r.success).toBe(true);
    if (r.success) {
      expect(r.data.isCompulsory).toBe(true);
      expect(r.data.disciplineIds).toEqual([3]);
    }
  });
});

describe("manageCourseDisciplinesSchema", () => {
  it("rejects empty discipline list", () => {
    expect(manageCourseDisciplinesSchema.safeParse({ courseId: 1, disciplineIds: [] }).success).toBe(false);
  });
});

describe("createSectionSchema", () => {
  it("enforces 1–10 character section names", () => {
    expect(createSectionSchema.safeParse({ programLevelId: 1, disciplineId: 1, name: "A" }).success).toBe(true);
    expect(firstError(createSectionSchema.safeParse({ programLevelId: 1, disciplineId: 1, name: "" }))).toBe(
      "Section name is required"
    );
    expect(
      firstError(createSectionSchema.safeParse({ programLevelId: 1, disciplineId: 1, name: "X".repeat(11) }))
    ).toBe("Section name must not exceed 10 characters");
  });
});

describe("createSessionSchema", () => {
  it("coerces date strings and defaults isActive to false", () => {
    const r = createSessionSchema.safeParse({ name: "2026-2027", startDate: "2026-09-01", endDate: "2027-06-30" });
    expect(r.success).toBe(true);
    if (r.success) {
      expect(r.data.startDate).toBeInstanceOf(Date);
      expect(r.data.isActive).toBe(false);
    }
  });

  it("rejects endDate equal to or before startDate", () => {
    expect(
      firstError(createSessionSchema.safeParse({ name: "S", startDate: "2026-09-01", endDate: "2026-09-01" }))
    ).toBe("End date must be after start date");
  });
});

describe("updateSessionSchema / toggleSessionActiveSchema", () => {
  it("validates date order only when both dates provided", () => {
    expect(updateSessionSchema.safeParse({ id: 1, endDate: "2020-01-01" }).success).toBe(true);
    expect(updateSessionSchema.safeParse({ id: 1, startDate: "2026-01-02", endDate: "2026-01-01" }).success).toBe(false);
  });

  it("toggle requires explicit isActive boolean", () => {
    expect(toggleSessionActiveSchema.safeParse({ id: 1 }).success).toBe(false);
    expect(toggleSessionActiveSchema.safeParse({ id: 1, isActive: true }).success).toBe(true);
  });
});
