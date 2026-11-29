// ============================================
// T021 (004-academic-setup): approved elective combination (FR-017, research D8)
// For an APPROVED application, the `isApproved = true` selections are the combination
// that enrollment registers (FR-018).
// ============================================

import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { validateElectiveSelection, type ElectiveCourse } from "./electives";

/**
 * Ops for array-style transactions (bulk approve, reprocess, merit approvals):
 * approve exactly what the student requested.
 */
export function markRequestedApprovedOps(applicationIds: string[]) {
  return [
    prisma.applicationCourseSelection.updateMany({
      where: { applicationId: { in: applicationIds }, isRequested: true },
      data: { isApproved: true },
    }),
    prisma.applicationCourseSelection.updateMany({
      where: { applicationId: { in: applicationIds }, isRequested: false },
      data: { isApproved: false },
    }),
  ];
}

export type ApprovedElective = { courseId: number; name: string; addedByApprover: boolean };

export type CombinationResult =
  | { ok: true; approvedElectives: ApprovedElective[]; changed: boolean }
  | { ok: false; error: string };

/**
 * Sets the approved combination of one application inside a transaction.
 * `electiveCourseIds` = the final elective set chosen by the approver.
 */
export async function applyApprovedCombination(
  tx: Prisma.TransactionClient,
  applicationId: string,
  electiveCourseIds: number[]
): Promise<CombinationResult> {
  const app = await tx.admissionApplication.findUnique({
    where: { id: applicationId },
    select: {
      admissionWindow: { select: { programId: true, disciplineId: true } },
      courseSelections: {
        select: {
          id: true,
          courseId: true,
          isCompulsory: true,
          isRequested: true,
          course: { select: { programLevelId: true } },
        },
      },
    },
  });
  if (!app) return { ok: false, error: "Application not found" };

  const levels = new Set(app.courseSelections.map((s) => s.course.programLevelId));
  if (levels.size !== 1) {
    return { ok: false, error: "The application's courses do not belong to a single level" };
  }
  const [programLevelId] = [...levels];

  const check = await validateElectiveSelection(
    tx,
    { programId: app.admissionWindow.programId, disciplineId: app.admissionWindow.disciplineId, programLevelId },
    electiveCourseIds
  );
  if (!check.ok) return check;

  const chosen = new Set(electiveCourseIds);
  const existing = new Map(app.courseSelections.map((s) => [s.courseId, s]));
  let changed = false;

  for (const sel of app.courseSelections) {
    const approve = sel.isCompulsory || chosen.has(sel.courseId);
    if (!sel.isCompulsory && sel.isRequested !== approve) changed = true;
    await tx.applicationCourseSelection.update({ where: { id: sel.id }, data: { isApproved: approve } });
  }

  const added = check.courses.filter((c: ElectiveCourse) => !existing.has(c.id));
  if (added.length > 0) {
    changed = true;
    await tx.applicationCourseSelection.createMany({
      data: added.map((c) => ({
        applicationId,
        courseId: c.id,
        isCompulsory: false,
        isRequested: false,
        isApproved: true,
      })),
    });
  }

  return {
    ok: true,
    changed,
    approvedElectives: check.courses.map((c) => ({
      courseId: c.id,
      name: c.name,
      addedByApprover: !(existing.get(c.id)?.isRequested ?? false),
    })),
  };
}
