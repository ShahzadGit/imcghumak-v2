// ============================================
// 004-academic-setup T083: "My timetable" for faculty and students (US8; FR-060, FR-061)
// Reads PUBLISHED entries only, in the active AcademicSession.
//   FACULTY: groups where they hold an ACTIVE assignment (a combined class shows once).
//   STUDENT (status ENROLLED): their section's compulsory groups + the groups of their ACTIVE electives.
// Used by app/(dashboard)/dashboard/faculty/timetable and .../student/timetable (server components).
// ============================================

import type { Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/academic-setup/require-permission";
import type { ActionResult } from "@/lib/academic-setup/types";
import { groupsWeekGrid, teacherGroupIds } from "./views";
import type { WeekGrid } from "./week-grid";

export type MyTimetable = { grid: WeekGrid | null; message?: string };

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
    const grid = await groupsWeekGrid(prisma, title, session.id, groupIds, "PUBLISHED");
    return { success: true, data: grid.cells.length > 0 ? { grid } : { grid: null, message: NOT_PUBLISHED } };
  }
  if (user.role !== "STUDENT") return { success: false, error: "Forbidden", code: "FORBIDDEN" };

  const student = await prisma.student.findUnique({ where: { userId: user.userId }, select: { id: true, status: true } });
  if (!student || student.status !== "ENROLLED") return FORBIDDEN_STUDENT;
  const enrollment = await prisma.studentEnrollment.findFirst({
    where: { studentId: student.id, sessionId: session.id, status: "ACTIVE" },
    select: { sectionId: true, registeredCourses: { where: { status: "ACTIVE" }, select: { courseId: true } } },
  });
  if (!enrollment?.sectionId) {
    return { success: true, data: { grid: null, message: "You have not been placed in a section yet" } };
  }
  const memberships = await prisma.classGroupSection.findMany({
    where: { sectionId: enrollment.sectionId, sessionId: session.id },
    select: { classGroupId: true, courseId: true, classGroup: { select: { course: { select: { isCompulsory: true } } } } },
  });
  const registered = new Set(enrollment.registeredCourses.map((r) => r.courseId));
  const groupIds = memberships
    .filter((m) => m.classGroup.course.isCompulsory || registered.has(m.courseId))
    .map((m) => m.classGroupId);
  const grid = await groupsWeekGrid(prisma, title, session.id, groupIds, "PUBLISHED", { sectionId: enrollment.sectionId });
  return { success: true, data: grid.cells.length > 0 ? { grid } : { grid: null, message: NOT_PUBLISHED } };
}
