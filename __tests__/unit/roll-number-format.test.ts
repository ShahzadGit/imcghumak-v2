// ============================================
// 004-academic-setup T031: roll-number rendering and the duplicate-proof format check (FR-028, FR-029)
// ============================================

import { describe, expect, it } from "vitest";
import {
  DEFAULT_FORMAT,
  parseFormat,
  renderRollNumber,
  validateFormat,
  type ProgramFormat,
  type RollNumberFormatSpec,
} from "@/lib/academic-setup/roll-number";
import { combinationKey, groupByCombination } from "@/lib/academic-setup/combinations";

const parts = { admissionYear: 2026, programCode: "BS", disciplineCode: "CS", serial: 7 };
const fmt = (over: Partial<RollNumberFormatSpec>): RollNumberFormatSpec => ({ ...DEFAULT_FORMAT, ...over });

describe("renderRollNumber", () => {
  it("renders the default format as YY + discipline + 3-digit serial", () => {
    expect(renderRollNumber(DEFAULT_FORMAT, { ...parts, disciplineCode: "ICS", serial: 1 })).toBe("26ICS001");
  });

  it("follows token order and separator", () => {
    expect(renderRollNumber(fmt({ tokens: ["YY", "PROGRAM", "DISCIPLINE", "SERIAL"] }), parts)).toBe("26BSCS007");
    expect(renderRollNumber(fmt({ tokens: ["PROGRAM", "DISCIPLINE", "YY", "SERIAL"], separator: "-" }), parts)).toBe(
      "BS-CS-26-007"
    );
    expect(renderRollNumber(fmt({ tokens: ["SERIAL", "DISCIPLINE", "YY"], separator: "/" }), parts)).toBe("007/CS/26");
  });

  it.each([2, 3, 4, 5, 6])("pads the serial to width %i", (serialWidth) => {
    const out = renderRollNumber(fmt({ tokens: ["SERIAL"], serialWidth }), parts);
    expect(out).toHaveLength(serialWidth);
    expect(Number(out)).toBe(7);
  });

  it("keeps two digits for years ending in 0x", () => {
    expect(renderRollNumber(DEFAULT_FORMAT, { ...parts, admissionYear: 2005 })).toBe("05CS007");
  });
});

describe("validateFormat (research D1)", () => {
  const codes = { 1: ["ICS", "PREMED"], 2: ["CS", "MATH"], 3: ["CS", "ENG"] };
  const hssc: ProgramFormat = { programId: 1, programCode: "HSSC", format: fmt({}) };
  const adp = (format: RollNumberFormatSpec): ProgramFormat => ({ programId: 2, programCode: "ADP", format });
  const bs = (format: RollNumberFormatSpec): ProgramFormat => ({ programId: 3, programCode: "BS", format });
  const withProgram = fmt({ tokens: ["YY", "PROGRAM", "DISCIPLINE", "SERIAL"] });

  it("accepts the default format when no other program shares a code", () => {
    expect(validateFormat(hssc, [adp(withProgram), bs(withProgram)], codes)).toEqual({ problems: [], conflicts: [] });
  });

  it.each([
    ["SERIAL", ["YY", "DISCIPLINE"], "the serial"],
    ["YY", ["DISCIPLINE", "SERIAL"], "the admission year (YY)"],
    ["DISCIPLINE", ["YY", "PROGRAM", "SERIAL"], "the discipline code"],
  ] as const)("refuses a format without %s", (_, tokens, label) => {
    const r = validateFormat({ ...hssc, format: fmt({ tokens: [...tokens] }) }, [], codes);
    expect(r.problems).toContain(`The format must include ${label}`);
  });

  it("refuses a repeated token", () => {
    const r = validateFormat({ ...hssc, format: fmt({ tokens: ["YY", "DISCIPLINE", "SERIAL", "SERIAL"] }) }, [], codes);
    expect(r.problems).toContain("The serial can appear only once");
  });

  it.each([1, 7, 2.5])("refuses serial width %s", (serialWidth) => {
    expect(validateFormat({ ...hssc, format: fmt({ serialWidth }) }, [], codes).problems).toContain(
      "Serial width must be between 2 and 6"
    );
  });

  it("refuses a start serial below 1 and an unknown separator", () => {
    const r = validateFormat({ ...hssc, format: fmt({ startSerial: 0, separator: "_" }) }, [], codes);
    expect(r.problems).toEqual(["Starting serial must be 1 or more", "Separator must be none, '-' or '/'"]);
  });

  it("refuses ADP and BS both using CS without PROGRAM, naming the program and code (US4-AS4)", () => {
    const r = validateFormat(adp(fmt({})), [hssc, bs(fmt({}))], codes);
    expect(r.problems).toEqual([]);
    expect(r.conflicts).toHaveLength(1);
    expect(r.conflicts[0]).toContain("BS");
    expect(r.conflicts[0]).toContain("CS");
  });

  it("passes once PROGRAM is added to either program", () => {
    expect(validateFormat(adp(withProgram), [hssc, bs(fmt({}))], codes).conflicts).toEqual([]);
    expect(validateFormat(adp(fmt({})), [hssc, bs(withProgram)], codes).conflicts).toEqual([]);
  });
});

describe("parseFormat", () => {
  it("returns the default when there is no row", () => {
    expect(parseFormat(null)).toEqual(DEFAULT_FORMAT);
  });
  it("reads a stored row", () => {
    expect(parseFormat({ tokens: ["YY", "PROGRAM", "DISCIPLINE", "SERIAL"], separator: "-", serialWidth: 4, startSerial: 5 })).toEqual({
      tokens: ["YY", "PROGRAM", "DISCIPLINE", "SERIAL"],
      separator: "-",
      serialWidth: 4,
      startSerial: 5,
    });
  });
});

describe("combinations (FR-021)", () => {
  it("builds an order-independent key", () => {
    expect(combinationKey(["PHY", "CS"])).toBe("CS+PHY");
    expect(combinationKey(["CS", "PHY"])).toBe("CS+PHY");
    expect(combinationKey([])).toBe("");
  });
  it("groups by combination with members in input order", () => {
    const groups = groupByCombination([
      { id: "a", electiveCodes: ["PHY", "CS"] },
      { id: "b", electiveCodes: ["STAT", "CS"] },
      { id: "c", electiveCodes: ["CS", "PHY"] },
    ]);
    expect(groups.map((g) => [g.key, g.members.map((m) => m.id)])).toEqual([
      ["CS+PHY", ["a", "c"]],
      ["CS+STAT", ["b"]],
    ]);
  });
});
