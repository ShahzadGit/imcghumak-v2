// ============================================
// T008 (004-academic-setup): shared action result types
// Mirrors specs/004-academic-setup/contracts/common.ts
// ============================================

export type ErrorCode =
  | "UNAUTHORIZED" // not signed in
  | "FORBIDDEN" // role lacks the permission (FR-002, FR-003)
  | "VALIDATION" // Zod failure; error = first message
  | "NOT_FOUND"
  | "CONFLICT" // unique violation or state conflict
  | "PRECONDITION" // e.g. intake not locked
  | "CLASH" // hard timetable clash
  | "STALE" // optimistic check failed
  | "INTERNAL";

export type ActionResult<T = void> =
  | { success: true; data: T }
  | { success: false; error: string; code?: ErrorCode };

/** Per-item outcome for bulk actions (FR-015) */
export type BulkResult<TKey = string> = {
  succeeded: TKey[];
  failed: { key: TKey; error: string; code: ErrorCode }[];
  warnings: { key: TKey; message: string }[];
};

export function fail(error: string, code: ErrorCode): { success: false; error: string; code: ErrorCode } {
  return { success: false, error, code };
}

/** Expected failure thrown inside a transaction; the action turns it into an ActionResult. */
export class SetupError extends Error {
  constructor(
    public readonly code: ErrorCode,
    message: string
  ) {
    super(message);
    this.name = "SetupError";
  }
}
