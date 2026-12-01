// ============================================
// T041/T044 (004-academic-setup P1): discipline and elective changes (FR-031, FR-033)
// Contract: contracts/p1-sectioning-roll-numbers.ts. Both changes alter class-group members, so the
// session's timetable is re-checked and newClashCount reports the clashes that now exist (FR-059, T082).
// ============================================

"use server";

import { Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { AUDIT_ACTIONS, writeAudit } from "@/lib/audit";
import { recheckSession } from "@/lib/timetable/recheck";
import { requirePermission } from "@/lib/academic-setup/require-permission";
import { electiveOptions, validateElectiveSelection } from "@/lib/academic-setup/electives";
import { issueRollNumbers, loadFormat, RollNumberConflict } from "@/lib/academic-setup/roll-number";
import { SetupError, type ActionResult } from "@/lib/academic-setup/types";
import { changeElectivesSchema, type ChangeElectivesInput } from "@/lib/validations/sectioning";
import { changeDisciplineSchema, type ChangeDisciplineInput } from "@/lib/validations/roll-number";

type Tx = Prisma.TransactionClient;

const PATHS = ["/dashboard/admin/academic-setup/sectioning", "/dashboard/admin/academic-setup/roll-numbers"];

export type ElectiveChoice = { id: number; code: string; name: string };

export type StudentChangeOptions = {
  enrollmentId: string;
  fullName: string;
  rollNumber: string | null;
  current: { disciplineId: number; disciplineCode: string; electiveIds: number[] };
  /** Disciplines of the program, each with its electives for this level */
  disciplines: {
    id: number;
    code: string;
    name: string;
    minElectives: number;
    maxElectives: number;
    electives: ElectiveChoice[];
  }[];
};

function failFrom(error: unknown, fallback: string): { success: false; error: string; code: SetupError["code"] } {
  if (error instanceof SetupError) return { success: false, error: error.message, code: error.code };
  if (
    error instanceof RollNumberConflict ||
    (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002")
  ) {
    return { success: false, error: "Roll number collision, retry", code: "CONFLICT" };
  }
  console.error(fallback, error);
  return { success: false, error: fallback, code: "INTERNAL" };
}

async function loadEnrollment(tx: Tx, enrollmentId: string) {
  const enrollment = await tx.studentEnrollment.findUnique({
    where: { id: enrollmentId },
    select: {
      id: true,
      studentId: true,
      sessionId: true,
      sectionId: true,
      status: true,
      programLevelId: true,
      disciplineId: true,
      rollNumber: true,
      programLevel: { select: { programId: true, program: { select: { code: true } } } },
      discipline: { select: { code: true } },
      student: { select: { fullName: true, rollNumber: true } },
      registeredCourses: {
        select: { courseId: true, status: true, course: { select: { isCompulsory: true } } },
      },
    },
  });
  if (!enrollment) throw new SetupError("NOT_FOUND", "Enrollment not found");
  if (enrollment.status !== "ACTIVE") throw new SetupError("PRECONDITION", "Only active enrollments can be changed");
  return enrollment;
}

/**
 * Makes `wanted` the student's ACTIVE courses: others become DROPPED (droppedAt), existing rows
 * are re-activated (unique enrollmentId+courseId), new ones are created. Attendance and results
 * reference the enrollment, so nothing recorded is lost (FR-033).
 */
async function syncRegisteredCourses(
  tx: Tx,
  enrollmentId: string,
  existing: { courseId: number; status: string }[],
  wanted: readonly number[]
): Promise<{ added: number[]; dropped: number[] }> {
  const want = new Set(wanted);
  const now = new Date();
  const dropped = existing.filter((r) => r.status === "ACTIVE" && !want.has(r.courseId)).map((r) => r.courseId);
  if (dropped.length > 0) {
    await tx.registeredCourse.updateMany({
      where: { enrollmentId, courseId: { in: dropped } },
      data: { status: "DROPPED", droppedAt: now },
    });
  }
  const activeNow = new Set(existing.filter((r) => r.status === "ACTIVE").map((r) => r.courseId));
  const added = wanted.filter((id) => !activeNow.has(id));
  const known = new Set(existing.map((r) => r.courseId));
  const reactivate = added.filter((id) => known.has(id));
  if (reactivate.length > 0) {
    await tx.registeredCourse.updateMany({
      where: { enrollmentId, courseId: { in: reactivate } },
      data: { status: "ACTIVE", droppedAt: null, registeredAt: now },
    });
  }
  const create = added.filter((id) => !known.has(id));
  if (create.length > 0) {
    await tx.registeredCourse.createMany({ data: create.map((courseId) => ({ enrollmentId, courseId })) });
  }
  return { added, dropped };
}

async function compulsoryCourseIds(tx: Tx, programLevelId: number, disciplineId: number): Promise<number[]> {
  const rows = await tx.course.findMany({
    where: { programLevelId, isCompulsory: true, isActive: true, courseDisciplines: { some: { disciplineId } } },
    select: { id: true },
  });
  return rows.map((r) => r.id);
}

// ============================================
// getStudentChangeOptions — permission: student.changeElectives (dialog data)
// ============================================

export async function getStudentChangeOptions(input: { enrollmentId: string }): Promise<ActionResult<StudentChangeOptions>> {
  const grant = await requirePermission("student.changeElectives");
  if (!grant.ok) return { success: false, error: grant.error, code: grant.code };
  if (typeof input?.enrollmentId !== "string" || !input.enrollmentId) {
    return { success: false, error: "Enrollment is required", code: "VALIDATION" };
  }

  try {
    const e = await loadEnrollment(prisma, input.enrollmentId);
    const programId = e.programLevel.programId;
    const links = await prisma.programDiscipline.findMany({
      where: { programId, discipline: { isActive: true } },
      select: { minElectives: true, maxElectives: true, discipline: { select: { id: true, code: true, name: true } } },
      orderBy: { discipline: { code: "asc" } },
    });
    const disciplines = await Promise.all(
      links.map(async (l) => ({
        ...l.discipline,
        minElectives: l.minElectives,
        maxElectives: l.maxElectives,
        electives: await electiveOptions(prisma, {
          programId,
          disciplineId: l.discipline.id,
          programLevelId: e.programLevelId,
        }),
      }))
    );
    return {
      success: true,
      data: {
        enrollmentId: e.id,
        fullName: e.student.fullName,
        rollNumber: e.student.rollNumber,
        current: {
          disciplineId: e.disciplineId,
          disciplineCode: e.discipline.code,
          electiveIds: e.registeredCourses
            .filter((r) => r.status === "ACTIVE" && !r.course.isCompulsory)
            .map((r) => r.courseId),
        },
        disciplines,
      },
    };
  } catch (error) {
    return failFrom(error, "Failed to load the student's options");
  }
}

// ============================================
// changeElectives — permission: student.changeElectives (FR-033)
// Roll number and section stay the same.
// ============================================

export async function changeElectives(input: ChangeElectivesInput): Promise<ActionResult<{ newClashCount: number }>> {
  const grant = await requirePermission("student.changeElectives");
  if (!grant.ok) return { success: false, error: grant.error, code: grant.code };

  const parsed = changeElectivesSchema.safeParse(input);
  if (!parsed.success) return { success: false, error: parsed.error.errors[0].message, code: "VALIDATION" };
  const { enrollmentId, electiveCourseIds, reason } = parsed.data;

  try {
    const newClashCount = await prisma.$transaction(async (tx) => {
      const e = await loadEnrollment(tx, enrollmentId);
      const check = await validateElectiveSelection(
        tx,
        { programId: e.programLevel.programId, disciplineId: e.disciplineId, programLevelId: e.programLevelId },
        electiveCourseIds
      );
      if (!check.ok) throw new SetupError("VALIDATION", check.error);

      // Compulsory rows stay as they are; only the elective rows change
      const electiveRows = e.registeredCourses.filter((r) => !r.course.isCompulsory);
      const { added, dropped } = await syncRegisteredCourses(tx, e.id, electiveRows, electiveCourseIds);
      if (added.length === 0 && dropped.length === 0) {
        throw new SetupError("VALIDATION", "The electives are unchanged");
      }
      await writeAudit(tx, {
        actorId: grant.userId,
        action: AUDIT_ACTIONS.ELECTIVES_CHANGED,
        entityType: "StudentEnrollment",
        entityId: e.id,
        sessionId: e.sessionId,
        details: { added, dropped },
        reason,
      });
      return recheckSession(tx, e.sessionId);
    });
    PATHS.forEach((p) => revalidatePath(p));
    return { success: true, data: { newClashCount } };
  } catch (error) {
    return failFrom(error, "Failed to change the electives");
  }
}

// ============================================
// changeDiscipline — permission: student.changeDiscipline (FR-031, FR-032)
// ============================================

export async function changeDiscipline(
  input: ChangeDisciplineInput
): Promise<ActionResult<{ rollNumber: string | null; newClashCount: number }>> {
  const grant = await requirePermission("student.changeDiscipline");
  if (!grant.ok) return { success: false, error: grant.error, code: grant.code };

  const parsed = changeDisciplineSchema.safeParse(input);
  if (!parsed.success) return { success: false, error: parsed.error.errors[0].message, code: "VALIDATION" };
  const { enrollmentId, newDisciplineId, electiveCourseIds, rollNumberAction, reason } = parsed.data;

  try {
    const result = await prisma.$transaction(
      async (tx) => {
        const e = await loadEnrollment(tx, enrollmentId);
        const programId = e.programLevel.programId;
        if (newDisciplineId === e.disciplineId) {
          throw new SetupError("VALIDATION", "Choose a different discipline (use Change electives within the same one)");
        }
        const link = await tx.programDiscipline.findUnique({
          where: { programId_disciplineId: { programId, disciplineId: newDisciplineId } },
          select: { discipline: { select: { code: true, isActive: true } } },
        });
        if (!link || !link.discipline.isActive) {
          throw new SetupError("VALIDATION", "The new discipline is not offered in this program");
        }
        const scope = { programId, disciplineId: newDisciplineId, programLevelId: e.programLevelId };
        const check = await validateElectiveSelection(tx, scope, electiveCourseIds);
        if (!check.ok) throw new SetupError("VALIDATION", check.error);

        // Registered courses: the new discipline's compulsory courses + the chosen electives
        const compulsory = await compulsoryCourseIds(tx, e.programLevelId, newDisciplineId);
        const { added, dropped } = await syncRegisteredCourses(tx, e.id, e.registeredCourses, [
          ...compulsory,
          ...electiveCourseIds,
        ]);

        // The student joins the new discipline's unsectioned list
        await tx.studentEnrollment.update({
          where: { id: e.id },
          data: { disciplineId: newDisciplineId, sectionId: null },
        });
        await writeAudit(tx, {
          actorId: grant.userId,
          action: AUDIT_ACTIONS.DISCIPLINE_CHANGED,
          entityType: "StudentEnrollment",
          entityId: e.id,
          sessionId: e.sessionId,
          details: {
            fromDisciplineId: e.disciplineId,
            toDisciplineId: newDisciplineId,
            fromSectionId: e.sectionId,
            rollNumberAction,
            coursesAdded: added,
            coursesDropped: dropped,
          },
          reason,
        });

        const current = e.student.rollNumber;
        if (rollNumberAction === "KEEP" || !current) {
          return { rollNumber: current, newClashCount: await recheckSession(tx, e.sessionId) };
        }

        // REISSUE: retire the old number, keep the original admission year, next serial in the new scope
        const record = await tx.rollNumberRecord.findUnique({
          where: { rollNumber: current },
          select: { id: true, admissionYear: true },
        });
        let admissionYear = record?.admissionYear ?? null;
        if (admissionYear === null) {
          const first = await tx.studentEnrollment.findFirst({
            where: { studentId: e.studentId },
            orderBy: { session: { startDate: "asc" } },
            select: { session: { select: { startDate: true } } },
          });
          admissionYear = first!.session.startDate.getFullYear();
        }
        if (record) {
          await tx.rollNumberRecord.update({
            where: { id: record.id },
            data: { retiredAt: new Date(), retireReason: "DISCIPLINE_CHANGE" },
          });
        }
        await tx.student.update({ where: { id: e.studentId }, data: { rollNumber: null } });
        // Free the per-session copy so the new number can take its place
        await tx.studentEnrollment.update({ where: { id: e.id }, data: { rollNumber: null } });

        const [issued] = await issueRollNumbers(
          tx,
          {
            programId,
            programCode: e.programLevel.program.code,
            disciplineId: newDisciplineId,
            disciplineCode: link.discipline.code,
            format: await loadFormat(tx, programId),
            actorId: grant.userId,
          },
          [{ enrollmentId: e.id, studentId: e.studentId, admissionYear }]
        );
        await writeAudit(tx, {
          actorId: grant.userId,
          action: AUDIT_ACTIONS.ROLL_NUMBER_REISSUED,
          entityType: "Student",
          entityId: e.studentId,
          sessionId: e.sessionId,
          details: { retired: current, issued: issued.rollNumber, serial: issued.serial, admissionYear },
          reason,
        });
        return { rollNumber: issued.rollNumber, newClashCount: await recheckSession(tx, e.sessionId) };
      },
      { maxWait: 10_000, timeout: 30_000 }
    );
    PATHS.forEach((p) => revalidatePath(p));
    return { success: true, data: result };
  } catch (error) {
    return failFrom(error, "Failed to change the discipline");
  }
}

