// ============================================
// 004-academic-setup P3: shared error handling for the periods, rooms and timetable actions
// ============================================

import { Prisma } from "@prisma/client";
import { SetupError, type ErrorCode } from "@/lib/academic-setup/types";

export const TX_OPTIONS = { maxWait: 10_000, timeout: 30_000 };

export type Failure = { success: false; error: string; code: ErrorCode };

/** Turns a thrown error into a user-facing failure (no internals, Art. VI 6.7). */
export function failFrom(error: unknown, fallback: string, uniqueMessage?: string): Failure {
  if (error instanceof SetupError) return { success: false, error: error.message, code: error.code };
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === "P2002") {
      return { success: false, error: uniqueMessage ?? "That name is already taken", code: "CONFLICT" };
    }
    if (error.code === "P2034") {
      return { success: false, error: "Someone else saved at the same time; refresh and try again", code: "STALE" };
    }
    if (error.code === "P2003") {
      return { success: false, error: "It is still in use; deactivate it instead", code: "PRECONDITION" };
    }
  }
  console.error(fallback, error);
  return { success: false, error: fallback, code: "INTERNAL" };
}

export function plural(n: number, one: string, many = `${one}s`): string {
  return `${n} ${n === 1 ? one : many}`;
}
