// ============================================
// 004-academic-setup T088: shared action error mapping and notices (coverage gaps)
// ============================================

import { Prisma } from "@prisma/client";
import { describe, expect, it, vi } from "vitest";
import { SetupError } from "@/lib/academic-setup/types";
import { failFrom, plural } from "@/lib/timetable/action-utils";
import { clashNotice, droppedNotice, formatRange } from "@/lib/timetable/time";

const prismaError = (code: string) => new Prisma.PrismaClientKnownRequestError("x", { code, clientVersion: "test" });

describe("failFrom", () => {
  it("passes a SetupError through with its code", () => {
    expect(failFrom(new SetupError("PRECONDITION", "No shift"), "Could not save")).toEqual({
      success: false,
      error: "No shift",
      code: "PRECONDITION",
    });
  });

  it("maps the known Prisma codes to user-facing failures", () => {
    expect(failFrom(prismaError("P2002"), "f")).toMatchObject({ code: "CONFLICT", error: "That name is already taken" });
    expect(failFrom(prismaError("P2002"), "f", "Room name taken")).toMatchObject({ code: "CONFLICT", error: "Room name taken" });
    expect(failFrom(prismaError("P2034"), "f")).toMatchObject({ code: "STALE" });
    expect(failFrom(prismaError("P2003"), "f")).toMatchObject({ code: "PRECONDITION" });
  });

  it("hides anything else behind the fallback message and logs it", () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(failFrom(new Error("connection reset"), "Could not save")).toEqual({
      success: false,
      error: "Could not save",
      code: "INTERNAL",
    });
    expect(failFrom(prismaError("P2025"), "Could not save")).toMatchObject({ code: "INTERNAL" });
    expect(log).toHaveBeenCalledTimes(2);
    log.mockRestore();
  });
});

describe("plural", () => {
  it("picks the singular for 1 and the plural otherwise", () => {
    expect(plural(1, "entry", "entries")).toBe("1 entry");
    expect(plural(3, "entry", "entries")).toBe("3 entries");
    expect(plural(0, "room")).toBe("0 rooms");
  });
});

describe("notices", () => {
  it("formatRange gives HH:mm–HH:mm", () => {
    expect(formatRange(480, 525)).toBe("08:00–08:45");
  });

  it("clashNotice and droppedNotice are empty for 0 and agree in number otherwise", () => {
    expect(clashNotice(0)).toBe("");
    expect(clashNotice(1)).toBe(" 1 timetable clash now needs attention.");
    expect(clashNotice(2)).toBe(" 2 timetable clashes now need attention.");
    expect(droppedNotice(0)).toBe("");
    expect(droppedNotice(1)).toContain("1 draft timetable entry of the merged classes was removed");
    expect(droppedNotice(3)).toContain("3 draft timetable entries of the merged classes were removed");
  });
});
