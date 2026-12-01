// ============================================
// 004-academic-setup T083, T111 (P3b): "My timetable" for faculty and students (US8; FR-060, FR-061)
// Reads PUBLISHED entries only, in the active AcademicSession, laid out by period (no day columns).
//   FACULTY: a load table over the groups where they hold an ACTIVE assignment (a combined class is one row).
//   STUDENT (status ENROLLED): their own section's whole timetable (compulsory, every elective, practicals).
// `slots` are the per-day rows, for "today's classes" on the dashboards.
// Used by app/(dashboard)/dashboard/faculty/timetable and .../student/timetable (server components).
// ============================================

import type { Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/academic-setup/require-permission";
import type { ActionResult } from "@/lib/academic-setup/types";
import type { PeriodGrid } from "./period-grid";
import { myPeriodView, teacherGroupIds, type DaySlot } from "./views";

export type MyTimetable = { grid: PeriodGrid | null; message?: string; slots?: DaySlot[] };

export const NOT_PUBLISHED = "Timetable not published yet";

const FORBIDDEN_STUDENT = {
  success: false as const,
  error: "Forbidden: the timetable is available once you are enrolled",
  code: "FORBIDDEN" as const,
};

/** Signed-in FACULTY or ENROLLED STUDENT: their published timetable for the active session. */
export async function getMyTimetable(): Promise<ActionResult<MyTimetable>> {
  const grant = await requirePermission("myTimetable.view");
  if (!grant.ok) return { success: false, error: grant.error, code: grant.code };
  try {
    // Ownership first: a student who is not ENROLLED never gets past here (FR-061)
    if (grant.role === "STUDENT" && !(await isEnrolledStudent(grant.userId))) return FORBIDDEN_STUDENT;
    const session = await prisma.academicSession.findFirst({ where: { isActive: true }, select: { id: true } });
    if (!session) return { success: true, data: { grid: null, message: "There is no active academic session" } };
    return await myTimetableFor({ userId: grant.userId, role: grant.role }, session.id);
  } catch (error) {
    console.error("Failed to load my timetable", error);
    return { success: false, error: "Failed to load your timetable", code: "INTERNAL" };
  }
}

async function isEnrolledStudent(userId: string): Promise<boolean> {
  const student = await prisma.student.findUnique({ where: { userId }, select: { status: true } });
  return student?.status === "ENROLLED";
}

function result(view: { grid: PeriodGrid; slots: DaySlot[] }): ActionResult<MyTimetable> {
  return { success: true, data: view.grid.rows.length > 0 ? view : { grid: null, message: NOT_PUBLISHED } };
}

/** The timetable of one user in one session (callers have checked the permission). */
export async function myTimetableFor(
  user: { userId: string; role: Role },
  sessionId: number
): Promise<ActionResult<MyTimetable>> {
  const session = await prisma.academicSession.findUnique({ where: { id: sessionId }, select: { id: true, name: true } });
  if (!session) return { success: true, data: { grid: null, message: "There is no active academic session" } };
  const title = `My timetable · ${session.name}`;

  if (user.role === "FACULTY") {
    const faculty = await prisma.faculty.findUnique({ where: { userId: user.userId }, select: { id: true } });
    if (!faculty) return { success: true, data: { grid: null, message: NOT_PUBLISHED } };
    const groupIds = await teacherGroupIds(prisma, session.id, faculty.id);
    return result(await myPeriodView(prisma, title, session.id, groupIds, { kind: "teacher" }));
  }
  if (user.role !== "STUDENT") return { success: false, error: "Forbidden", code: "FORBIDDEN" };

  const student = await prisma.student.findUnique({ where: { userId: user.userId }, select: { id: true, status: true } });
  if (!student || student.status !== "ENROLLED") return FORBIDDEN_STUDENT;
  const enrollment = await prisma.studentEnrollment.findFirst({
    where: { studentId: student.id, sessionId: session.id, status: "ACTIVE" },
    select: { sectionId: true, section: { select: { name: true } } },
  });
  if (!enrollment?.sectionId || !enrollment.section) {
    return { success: true, data: { grid: null, message: "You have not been placed in a section yet" } };
  }
  // The whole section: every group it belongs to (clarification 2026-12-01), never another section's
  const memberships = await prisma.classGroupSection.findMany({
    where: { sectionId: enrollment.sectionId, sessionId: session.id },
    select: { classGroupId: true },
  });
  const groupIds = [...new Set(memberships.map((m) => m.classGroupId))];
  return result(
    await myPeriodView(prisma, title, session.id, groupIds, {
      kind: "section",
      sectionId: enrollment.sectionId,
      sectionName: enrollment.section.name,
    })
  );
}
