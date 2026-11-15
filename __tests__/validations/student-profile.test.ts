// T097: Unit tests — student profile validation schemas
import { describe, expect, it } from "vitest";
import {
  savePersonalInfoSchema,
  saveContactSchema,
  saveGuardianSchema,
  addAcademicRecordSchema,
  updateAcademicRecordSchema,
  deleteAcademicRecordSchema,
  adminEditProfileSchema,
} from "@/lib/validations/student-profile";

const firstError = (r: { success: boolean; error?: { errors: { message: string }[] } }) =>
  r.success ? undefined : r.error!.errors[0].message;

describe("savePersonalInfoSchema", () => {
  const valid = { fullName: "Ayesha Khan", dob: "2008-05-01", gender: "FEMALE", cnic: "3520112345678" };

  it("accepts valid input and allows empty optional strings", () => {
    expect(savePersonalInfoSchema.safeParse({ ...valid, avatar: "", boardOrUniReg: "" }).success).toBe(true);
  });

  it("requires CNIC to be exactly 13 digits", () => {
    expect(firstError(savePersonalInfoSchema.safeParse({ ...valid, cnic: "352011234567" }))).toBe(
      "CNIC must be exactly 13 digits"
    );
    expect(firstError(savePersonalInfoSchema.safeParse({ ...valid, cnic: "35201-1234567-8" }))).toBe(
      "CNIC must be exactly 13 digits"
    );
  });

  it("rejects invalid gender and short names", () => {
    expect(firstError(savePersonalInfoSchema.safeParse({ ...valid, gender: "X" }))).toBe("Please select a gender");
    expect(firstError(savePersonalInfoSchema.safeParse({ ...valid, fullName: "A" }))).toBe(
      "Full name must be at least 2 characters"
    );
  });

  it("rejects non-URL avatar", () => {
    expect(firstError(savePersonalInfoSchema.safeParse({ ...valid, avatar: "not-a-url" }))).toBe(
      "Avatar must be a valid URL"
    );
  });
});

describe("saveContactSchema", () => {
  it("accepts formatted phone numbers", () => {
    expect(saveContactSchema.safeParse({ contact: "+92 (300) 123-4567" }).success).toBe(true);
  });

  it("enforces 7–20 characters and allowed characters", () => {
    expect(firstError(saveContactSchema.safeParse({ contact: "123456" }))).toBe(
      "Phone number must be at least 7 digits"
    );
    expect(firstError(saveContactSchema.safeParse({ contact: "1".repeat(21) }))).toBe(
      "Phone number must not exceed 20 characters"
    );
    expect(firstError(saveContactSchema.safeParse({ contact: "0300abc4567" }))).toBe(
      "Please enter a valid phone number"
    );
  });
});

describe("saveGuardianSchema", () => {
  it("allows empty guardian CNIC but validates it when provided", () => {
    const base = { guardianName: "Imran Khan", guardianContact: "03001234567" };
    expect(saveGuardianSchema.safeParse({ ...base, guardianCNIC: "" }).success).toBe(true);
    expect(firstError(saveGuardianSchema.safeParse({ ...base, guardianCNIC: "123" }))).toBe(
      "CNIC must be exactly 13 digits"
    );
  });
});

describe("addAcademicRecordSchema", () => {
  const valid = { degreeName: "Matric", boardName: "FBISE", passingYear: 2024, totalMarks: 1100, marksObtained: 950 };

  it("accepts valid record and coerces numeric strings", () => {
    const r = addAcademicRecordSchema.safeParse({ ...valid, passingYear: "2024", totalMarks: "1100" });
    expect(r.success).toBe(true);
  });

  it("accepts marksObtained == totalMarks boundary and rejects marks above total", () => {
    expect(addAcademicRecordSchema.safeParse({ ...valid, marksObtained: 1100 }).success).toBe(true);
    expect(firstError(addAcademicRecordSchema.safeParse({ ...valid, marksObtained: 1101 }))).toBe(
      "Marks obtained cannot exceed total marks"
    );
  });

  it("enforces passing year bounds", () => {
    expect(addAcademicRecordSchema.safeParse({ ...valid, passingYear: 1950 }).success).toBe(true);
    expect(firstError(addAcademicRecordSchema.safeParse({ ...valid, passingYear: 1949 }))).toBe(
      "Year must be 1950 or later"
    );
    expect(
      firstError(addAcademicRecordSchema.safeParse({ ...valid, passingYear: new Date().getFullYear() + 2 }))
    ).toBe("Year cannot be in the future");
  });

  it("rejects non-positive total and negative obtained marks", () => {
    expect(firstError(addAcademicRecordSchema.safeParse({ ...valid, totalMarks: 0, marksObtained: 0 }))).toBe(
      "Total marks must be positive"
    );
    expect(firstError(addAcademicRecordSchema.safeParse({ ...valid, marksObtained: -1 }))).toBe(
      "Marks obtained cannot be negative"
    );
  });
});

describe("updateAcademicRecordSchema / deleteAcademicRecordSchema", () => {
  it("requires a positive record id", () => {
    const rec = { degreeName: "HSSC", boardName: "FBISE", passingYear: 2024, totalMarks: 1100, marksObtained: 900 };
    expect(updateAcademicRecordSchema.safeParse({ ...rec, id: 5 }).success).toBe(true);
    expect(updateAcademicRecordSchema.safeParse(rec).success).toBe(false);
    expect(firstError(deleteAcademicRecordSchema.safeParse({ id: 0 }))).toBe("Record ID is required");
  });
});

describe("adminEditProfileSchema", () => {
  it("requires studentId and allows any subset of fields", () => {
    expect(adminEditProfileSchema.safeParse({ studentId: "abc" }).success).toBe(true);
    expect(firstError(adminEditProfileSchema.safeParse({ studentId: "" }))).toBe("Student ID is required");
    expect(adminEditProfileSchema.safeParse({ studentId: "abc", cnic: "12" }).success).toBe(false);
  });
});
