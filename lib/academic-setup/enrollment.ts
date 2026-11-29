// ============================================
// T024 (004-academic-setup): enrollment confirm / reverse (FR-012, FR-013, FR-016, FR-018, research D8)
// Each function runs inside the caller's transaction; one student per transaction (FR-015).
// ============================================

import type { Prisma } from "@prisma/client";
import { AUDIT_ACTIONS, writeAudit } from "@/lib/audit";
import type { ErrorCode } from "./types";

type Tx = Prisma.TransactionClient;

/** Expected failure of one item; the action turns it into a BulkResult entry. */
export class EnrollmentError extends Error {
  constructor(
    public readonly code: ErrorCode,
    message: string
  ) {
    super(message);
    this.name = "EnrollmentError";
  }
}

export type ConfirmOneResult = { enrollmentId: string; warnings: string[] };

export async function confirmOne(
  tx: Tx,
  input: { studentId: string; applicationId: string; actorId: string; skipInactiveCourses: boolean }
): Promise<ConfirmOneResult> {
  const app = await tx.admissionApplication.findUnique({
    where: { id: input.applicationId },
    select: {
      id: true,
      studentId: true,
      status: true,
      admissionWindow: {
        select: { sessionId: true, disciplineId: true, session: { select: { name: true } } },
      },
      courseSelections: {
        where: { isApproved: true },
        select: {
          courseId: true,
          isCompulsory: true,
          course: { select: { name: true, isActive: true, programLevelId: true } },
        },
      },
    },
  });
  if (!app || app.studentId !== input.studentId) {
    throw new EnrollmentError("NOT_FOUND", "Application not found for this student");
  }
  if (app.status !== "APPROVED") {
    throw new EnrollmentError("PRECONDITION", "Only approved applications can be enrolled");
  }
  if (app.courseSelections.length === 0) {
    throw new EnrollmentError("PRECONDITION", "The application has no approved courses");
  }

  const levels = new Set(app.courseSelections.map((s) => s.course.programLevelId));
  if (levels.size !== 1) {
    throw new EnrollmentError("PRECONDITION", "The approved courses belong to more than one level");
  }
  const [programLevelId] = [...levels];
  const { sessionId, disciplineId } = app.admissionWindow;

  const existing = await tx.studentEnrollment.findUnique({
    where: { studentId_sessionId: { studentId: input.studentId, sessionId } },
    select: { id: true },
  });
  if (existing) {
    throw new EnrollmentError("CONFLICT", `Already enrolled in ${app.admissionWindow.session.name}`);
  }

  // FR-012: the discipline's CURRENT compulsory courses for the level + the approved electives
  const compulsory = await tx.course.findMany({
    where: {
      programLevelId,
      isCompulsory: true,
      isActive: true,
      courseDisciplines: { some: { disciplineId } },
    },
    select: { id: true, name: true },
  });
  const electives = app.courseSelections.filter((s) => !s.isCompulsory);
  const inactiveElectives = electives.filter((s) => !s.course.isActive);

  const warnings: string[] = [];
  if (inactiveElectives.length > 0) {
    const names = inactiveElectives.map((s) => s.course.name).join(", ");
    if (!input.skipInactiveCourses) {
      throw new EnrollmentError("PRECONDITION", `Courses no longer offered: ${names}`);
    }
    warnings.push(`Enrolled without courses no longer offered: ${names}`);
  }

  const snapshotCompulsory = new Set(app.courseSelections.filter((s) => s.isCompulsory).map((s) => s.courseId));
  const addedCompulsory = compulsory.filter((c) => !snapshotCompulsory.has(c.id));
  if (addedCompulsory.length > 0) {
    warnings.push(`Compulsory courses added since the application: ${addedCompulsory.map((c) => c.name).join(", ")}`);
  }
  const currentCompulsoryIds = new Set(compulsory.map((c) => c.id));
  const droppedCompulsory = app.courseSelections.filter(
    (s) => s.isCompulsory && !currentCompulsoryIds.has(s.courseId)
  );
  if (droppedCompulsory.length > 0) {
    warnings.push(
      `No longer compulsory or offered, not registered: ${droppedCompulsory.map((s) => s.course.name).join(", ")}`
    );
  }

  const courseIds = [
    ...new Set([...compulsory.map((c) => c.id), ...electives.filter((s) => s.course.isActive).map((s) => s.courseId)]),
  ];

  const enrollment = await tx.studentEnrollment.create({
    data: {
      studentId: input.studentId,
      programLevelId,
      disciplineId,
      sessionId,
      registeredCourses: { create: courseIds.map((courseId) => ({ courseId })) },
    },
    select: { id: true },
  });

  const student = await tx.student.findUniqueOrThrow({
    where: { id: input.studentId },
    select: { admissionDate: true },
  });
  await tx.student.update({
    where: { id: input.studentId },
    data: { status: "ENROLLED", ...(student.admissionDate ? {} : { admissionDate: new Date() }) },
  });

  await writeAudit(tx, {
    actorId: input.actorId,
    action: AUDIT_ACTIONS.ENROLLMENT_CONFIRMED,
    entityType: "StudentEnrollment",
    entityId: enrollment.id,
    sessionId,
    details: { studentId: input.studentId, applicationId: app.id, courseIds, warnings },
  });

  return { enrollmentId: enrollment.id, warnings };
}

export async function reverseOne(
  tx: Tx,
  input: { enrollmentId: string; actorId: string; reason: string }
): Promise<{ studentStatus: "ADMITTED" | "ENROLLED" }> {
  const enrollment = await tx.studentEnrollment.findUnique({
    where: { id: input.enrollmentId },
    select: {
      id: true,
      studentId: true,
      sessionId: true,
      sectionId: true,
      rollNumber: true,
      _count: { select: { monthlyAttendance: true, results: true } },
    },
  });
  if (!enrollment) throw new EnrollmentError("NOT_FOUND", "Enrollment not found");

  // FR-016: only while untouched
  if (enrollment.sectionId !== null) {
    throw new EnrollmentError("PRECONDITION", "The student already has a section; use withdrawal instead");
  }
  if (enrollment.rollNumber !== null) {
    throw new EnrollmentError("PRECONDITION", "The student already has a roll number; use withdrawal instead");
  }
  if (enrollment._count.monthlyAttendance > 0 || enrollment._count.results > 0) {
    throw new EnrollmentError("PRECONDITION", "Attendance or results are already recorded; use withdrawal instead");
  }

  // Registered courses cascade with the enrollment
  await tx.studentEnrollment.delete({ where: { id: enrollment.id } });

  const others = await tx.studentEnrollment.count({ where: { studentId: enrollment.studentId } });
  const studentStatus = others > 0 ? "ENROLLED" : "ADMITTED";
  await tx.student.update({ where: { id: enrollment.studentId }, data: { status: studentStatus } });

  await writeAudit(tx, {
    actorId: input.actorId,
    action: AUDIT_ACTIONS.ENROLLMENT_REVERSED,
    entityType: "StudentEnrollment",
    entityId: enrollment.id,
    sessionId: enrollment.sessionId,
    details: { studentId: enrollment.studentId },
    reason: input.reason,
  });

  return { studentStatus };
}
