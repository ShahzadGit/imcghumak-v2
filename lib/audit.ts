// ============================================
// T016 (004-academic-setup): audit trail helper (FR-070, research D6)
// Always call writeAudit(tx, …) inside the same transaction as the change it records.
// New actions need no migration — add a constant here.
// ============================================

import type { Prisma } from "@prisma/client";

export const AUDIT_ACTIONS = {
  ENROLLMENT_CONFIRMED: "ENROLLMENT_CONFIRMED",
  ENROLLMENT_REVERSED: "ENROLLMENT_REVERSED",
  APPLICATION_ELECTIVES_APPROVED: "APPLICATION_ELECTIVES_APPROVED",
  SECTION_ASSIGNED: "SECTION_ASSIGNED",
  STUDENT_MOVED: "STUDENT_MOVED",
  INTAKE_LOCKED: "INTAKE_LOCKED",
  INTAKE_UNLOCKED: "INTAKE_UNLOCKED",
  PENDING_MARKED: "PENDING_MARKED",
  PENDING_RESOLVED: "PENDING_RESOLVED",
  ROLL_NUMBER_ISSUED: "ROLL_NUMBER_ISSUED",
  ROLL_NUMBER_REISSUED: "ROLL_NUMBER_REISSUED",
  ROLL_NUMBER_FORMAT_CHANGED: "ROLL_NUMBER_FORMAT_CHANGED",
  DISCIPLINE_CHANGED: "DISCIPLINE_CHANGED",
  ELECTIVES_CHANGED: "ELECTIVES_CHANGED",
  ASSIGNMENT_CHANGED: "ASSIGNMENT_CHANGED",
  COMBINED_CLASS_CHANGED: "COMBINED_CLASS_CHANGED",
  TIMETABLE_ENTRY_CREATED: "TIMETABLE_ENTRY_CREATED",
  TIMETABLE_ENTRY_UPDATED: "TIMETABLE_ENTRY_UPDATED",
  TIMETABLE_ENTRY_DELETED: "TIMETABLE_ENTRY_DELETED",
  TIMETABLE_PUBLISHED: "TIMETABLE_PUBLISHED",
  TIMETABLE_DISCARDED: "TIMETABLE_DISCARDED",
  PERIOD_SET_CHANGED: "PERIOD_SET_CHANGED",
  SHIFT_CHANGED: "SHIFT_CHANGED",
  ROOM_CHANGED: "ROOM_CHANGED",
} as const;

export type AuditAction = (typeof AUDIT_ACTIONS)[keyof typeof AUDIT_ACTIONS];

export type AuditEntry = {
  actorId: string | null;
  action: AuditAction;
  entityType: string;
  entityId: string | number;
  sessionId?: number | null;
  details?: Prisma.InputJsonValue;
  reason?: string | null;
};

/** Records one audit row using the caller's transaction client. */
export async function writeAudit(tx: Prisma.TransactionClient, entry: AuditEntry): Promise<void> {
  await tx.auditLog.create({
    data: {
      actorId: entry.actorId,
      action: entry.action,
      entityType: entry.entityType,
      entityId: String(entry.entityId),
      sessionId: entry.sessionId ?? null,
      details: entry.details,
      reason: entry.reason ?? null,
    },
  });
}

/** Records several audit rows in one statement (bulk actions such as roll-number generation). */
export async function writeAudits(tx: Prisma.TransactionClient, entries: readonly AuditEntry[]): Promise<void> {
  if (entries.length === 0) return;
  await tx.auditLog.createMany({
    data: entries.map((entry) => ({
      actorId: entry.actorId,
      action: entry.action,
      entityType: entry.entityType,
      entityId: String(entry.entityId),
      sessionId: entry.sessionId ?? null,
      details: entry.details,
      reason: entry.reason ?? null,
    })),
  });
}
