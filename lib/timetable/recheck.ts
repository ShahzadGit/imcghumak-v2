// ============================================
// 004-academic-setup T082: re-check triggers (FR-059; research D4)
// Reassignment, period time changes, room deactivation and elective/discipline changes can create clashes
// in already-saved entries. Nothing is stored: clashes are always computed live, so this only counts them
// so the action can tell the user ("2 timetable clashes now need attention").
// ============================================

import type { Prisma } from "@prisma/client";
import { checkClashes } from "./clash-engine";
import { buildContext } from "./context";

type Db = Prisma.TransactionClient;

/** Hard clashes among the session's DRAFT entries. */
export async function recheckSession(db: Db, sessionId: number): Promise<number> {
  const any = await db.timetableEntry.findFirst({ where: { sessionId, status: "DRAFT" }, select: { id: true } });
  if (!any) return 0;
  const sectionRows = await db.classGroupSection.findMany({ where: { sessionId }, select: { sectionId: true } });
  const { entries } = await buildContext(db, sessionId, {
    state: "DRAFT",
    focusSectionIds: [...new Set(sectionRows.map((r) => r.sectionId))],
  });
  // Every entry is a candidate, so each clashing pair is reported once
  const { clashes } = checkClashes(entries, [], { groups: {}, rooms: {}, maxTeacherPeriodsPerDay: Number.MAX_SAFE_INTEGER });
  return clashes.length;
}

/** recheckSession for each session (deduplicated). */
export async function recheckSessions(db: Db, sessionIds: readonly number[]): Promise<number> {
  let total = 0;
  for (const id of new Set(sessionIds)) total += await recheckSession(db, id);
  return total;
}
