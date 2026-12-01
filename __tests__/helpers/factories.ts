// ============================================
// T089: Seed data factories + tag-scoped cleanup
//
// SAFETY: Tests run against the shared DATABASE_URL database. Every record created
// here (or by an action under test using names/emails from here) carries a per-file
// TAG prefix. `cleanupTag()` deletes ONLY rows carrying that tag. Never truncate.
// ============================================

import type {
  AdmissionWindowStatus,
  ApplicationSource,
  ApplicationStatus,
  Role,
  StudentStatus,
} from "@prisma/client";
import { prisma } from "@/lib/prisma";

// Uppercase so it survives `.toUpperCase()` transforms on codes; short for 20-char code limits.
export const TAG = `ZT${Math.random().toString(36).slice(2, 7).toUpperCase()}`;
const tagLower = TAG.toLowerCase();

let counter = 0;
/** Unique short suffix within this test file */
export function uid(): string {
  counter += 1;
  return `${counter}`;
}

/** Unique 13-digit CNIC (starts with 9 to avoid colliding with realistic sample data) */
export function uniqueCnic(): string {
  counter += 1;
  const base = `9${Date.now().toString().slice(-8)}${String(counter).padStart(4, "0")}`;
  return base.slice(0, 13);
}

export function tagged(name: string): string {
  return `${TAG} ${name}`;
}

export function taggedEmail(label: string): string {
  return `${tagLower}-${label}-${uid()}@test.local`;
}

const DAY = 24 * 60 * 60 * 1000;
export const daysFromNow = (n: number) => new Date(Date.now() + n * DAY);

// --------------------------------------------
// Users & students
// --------------------------------------------

export async function createUser(role: Role, label = role.toLowerCase()) {
  return prisma.user.create({
    data: {
      email: taggedEmail(label),
      name: tagged(label),
      role,
      isActive: true,
    },
  });
}

/** 004 P2: a FACULTY user with a faculty profile. `active: false` makes a deactivated teacher. */
export async function createFaculty(opts: { active?: boolean; label?: string } = {}) {
  const user = await createUser("FACULTY", opts.label ?? `faculty-${uid()}`);
  if (opts.active === false) await prisma.user.update({ where: { id: user.id }, data: { isActive: false } });
  const faculty = await prisma.faculty.create({ data: { userId: user.id } });
  return { user, faculty };
}

type StudentOpts = {
  status?: StudentStatus;
  complete?: boolean;
  /** Marks for the single academic record created when complete=true */
  marks?: { obtained: number | null; total: number | null };
  userId?: string | null;
  fullName?: string;
  cnic?: string | null;
};

/** Creates a Student (optionally linked to a user) with an optional complete profile */
export async function createStudent(opts: StudentOpts = {}) {
  const complete = opts.complete ?? true;
  const marks = opts.marks ?? { obtained: 900, total: 1100 };
  return prisma.student.create({
    data: {
      userId: opts.userId ?? null,
      fullName: opts.fullName ?? tagged(`Student ${uid()}`),
      status: opts.status ?? "APPLICANT",
      ...(complete && {
        dob: new Date("2008-01-01"),
        gender: "FEMALE" as const,
        cnic: opts.cnic === undefined ? uniqueCnic() : opts.cnic,
        contact: "03001234567",
        guardianName: "Test Guardian",
        guardianContact: "03007654321",
        academicRecords: {
          create: {
            degreeName: "Matric",
            boardName: "FBISE",
            passingYear: 2024,
            totalMarks: marks.total,
            marksObtained: marks.obtained,
          },
        },
      }),
      ...(!complete && opts.cnic !== undefined && { cnic: opts.cnic }),
    },
    include: { academicRecords: true },
  });
}

/** STUDENT-role user with a linked Student record */
export async function createStudentUser(opts: Omit<StudentOpts, "userId"> = {}) {
  const user = await createUser("STUDENT", `student${uid()}`);
  const student = await createStudent({ ...opts, userId: user.id, fullName: opts.fullName ?? user.name! });
  return { user, student };
}

// --------------------------------------------
// Academic structure
// --------------------------------------------

export async function createProgram(opts: { totalLevels?: number; maxApps?: number } = {}) {
  const n = uid();
  const totalLevels = opts.totalLevels ?? 2;
  return prisma.program.create({
    data: {
      name: tagged(`Program ${n}`),
      code: `${TAG}P${n}`,
      academicType: "ANNUAL",
      durationYears: 2,
      totalLevels,
      maxApplicationsPerStudent: opts.maxApps ?? 3,
      levels: {
        create: Array.from({ length: totalLevels }, (_, i) => ({
          levelNumber: i + 1,
          label: ["I", "II", "III", "IV"][i] ?? `${i + 1}`,
        })),
      },
    },
    include: { levels: { orderBy: { levelNumber: "asc" } } },
  });
}

export async function createDiscipline() {
  const n = uid();
  return prisma.discipline.create({
    data: { name: tagged(`Discipline ${n}`), code: `${TAG}D${n}` },
  });
}

export async function linkProgramDiscipline(
  programId: number,
  disciplineId: number,
  minElectives = 0,
  maxElectives = 0
) {
  return prisma.programDiscipline.create({
    data: { programId, disciplineId, minElectives, maxElectives },
  });
}

export async function createSession() {
  return prisma.academicSession.create({
    data: {
      name: tagged(`Session ${uid()}`),
      startDate: daysFromNow(-30),
      endDate: daysFromNow(335),
    },
  });
}

export async function createCourse(opts: {
  programId: number;
  programLevelId: number;
  disciplineIds: number[];
  isCompulsory: boolean;
}) {
  const n = uid();
  return prisma.course.create({
    data: {
      name: tagged(`Course ${n}`),
      code: `${TAG}C${n}`,
      programId: opts.programId,
      programLevelId: opts.programLevelId,
      isCompulsory: opts.isCompulsory,
      courseDisciplines: {
        create: opts.disciplineIds.map((disciplineId) => ({ disciplineId })),
      },
    },
  });
}

export async function createWindow(opts: {
  programId: number;
  disciplineId: number;
  sessionId: number;
  openedById: string;
  status?: AdmissionWindowStatus;
  startDate?: Date;
  endDate?: Date;
  maxSeats?: number | null;
}) {
  return prisma.admissionWindow.create({
    data: {
      programId: opts.programId,
      disciplineId: opts.disciplineId,
      sessionId: opts.sessionId,
      openedById: opts.openedById,
      status: opts.status ?? "OPEN",
      startDate: opts.startDate ?? daysFromNow(-1),
      endDate: opts.endDate ?? daysFromNow(14),
      maxSeats: opts.maxSeats ?? null,
    },
  });
}

export async function createApplication(opts: {
  studentId: string;
  admissionWindowId: number;
  preferenceOrder?: number;
  status?: ApplicationStatus;
  source?: ApplicationSource;
  applicationDate?: Date;
}) {
  return prisma.admissionApplication.create({
    data: {
      studentId: opts.studentId,
      admissionWindowId: opts.admissionWindowId,
      preferenceOrder: opts.preferenceOrder ?? 1,
      status: opts.status ?? "PENDING",
      source: opts.source ?? "ONLINE",
      applicationDate: opts.applicationDate ?? new Date(),
    },
  });
}

/**
 * Full admission fixture: admin, program (2 levels), discipline linked with
 * elective limits, session, 1 compulsory + 3 elective courses on level I, OPEN window.
 */
export async function createAdmissionFixture(opts: {
  minElectives?: number;
  maxElectives?: number;
  maxApps?: number;
  windowStatus?: AdmissionWindowStatus;
  maxSeats?: number | null;
} = {}) {
  const admin = await createUser("ADMIN", "admin");
  const program = await createProgram({ maxApps: opts.maxApps });
  const discipline = await createDiscipline();
  const programDiscipline = await linkProgramDiscipline(
    program.id,
    discipline.id,
    opts.minElectives ?? 1,
    opts.maxElectives ?? 2
  );
  const session = await createSession();
  const level = program.levels[0];
  const compulsory = await createCourse({
    programId: program.id,
    programLevelId: level.id,
    disciplineIds: [discipline.id],
    isCompulsory: true,
  });
  const electives = await Promise.all(
    [0, 1, 2].map(() =>
      createCourse({
        programId: program.id,
        programLevelId: level.id,
        disciplineIds: [discipline.id],
        isCompulsory: false,
      })
    )
  );
  const window = await createWindow({
    programId: program.id,
    disciplineId: discipline.id,
    sessionId: session.id,
    openedById: admin.id,
    status: opts.windowStatus ?? "OPEN",
    maxSeats: opts.maxSeats ?? null,
  });
  return { admin, program, level, discipline, programDiscipline, session, compulsory, electives, window };
}

/** Adds another discipline + window to an existing program/session (for multi-choice tests) */
export async function addWindowToFixture(
  fx: { admin: { id: string }; program: { id: number }; session: { id: number } },
  opts: { status?: AdmissionWindowStatus; maxSeats?: number | null } = {}
) {
  const discipline = await createDiscipline();
  await linkProgramDiscipline(fx.program.id, discipline.id, 0, 0);
  const window = await createWindow({
    programId: fx.program.id,
    disciplineId: discipline.id,
    sessionId: fx.session.id,
    openedById: fx.admin.id,
    status: opts.status ?? "OPEN",
    maxSeats: opts.maxSeats ?? null,
  });
  return { discipline, window };
}

// --------------------------------------------
// 004-academic-setup (T003): intake builders
// --------------------------------------------

/**
 * APPROVED (or other status) application with course selections: the fixture's compulsory
 * course plus the given electives. `approved` marks the rows as the approved combination
 * (default: true when status is APPROVED), matching what the approval actions write.
 */
export async function makeApprovedApplication(opts: {
  studentId: string;
  windowId: number;
  compulsoryIds: number[];
  electiveIds: number[];
  status?: ApplicationStatus;
  preferenceOrder?: number;
  approved?: boolean;
}) {
  const status = opts.status ?? "APPROVED";
  const approved = opts.approved ?? status === "APPROVED";
  return prisma.admissionApplication.create({
    data: {
      studentId: opts.studentId,
      admissionWindowId: opts.windowId,
      preferenceOrder: opts.preferenceOrder ?? 1,
      status,
      decisionDate: status === "PENDING" ? null : new Date(),
      courseSelections: {
        create: [
          ...opts.compulsoryIds.map((courseId) => ({ courseId, isCompulsory: true, isApproved: approved })),
          ...opts.electiveIds.map((courseId) => ({ courseId, isCompulsory: false, isApproved: approved })),
        ],
      },
    },
    include: { courseSelections: true },
  });
}

/**
 * An admission fixture plus `students` ADMITTED students, each with an APPROVED application.
 * `electiveMix` picks elective indexes per student (cycled), e.g. [[0, 1], [2]].
 */
export async function makeIntake(opts: {
  students: number;
  electiveMix?: number[][];
  minElectives?: number;
  maxElectives?: number;
}) {
  const fx = await createAdmissionFixture({
    minElectives: opts.minElectives ?? 1,
    maxElectives: opts.maxElectives ?? 2,
    windowStatus: "CLOSED",
  });
  const mix = opts.electiveMix ?? [[0]];
  const members = [];
  for (let i = 0; i < opts.students; i++) {
    const student = await createStudent({ status: "ADMITTED" });
    const electiveIds = mix[i % mix.length].map((idx) => fx.electives[idx].id);
    const application = await makeApprovedApplication({
      studentId: student.id,
      windowId: fx.window.id,
      compulsoryIds: [fx.compulsory.id],
      electiveIds,
    });
    members.push({ student, application, electiveIds });
  }
  return { ...fx, members };
}

/** A section in the given level/discipline; the name is tagged so it stays unique. */
export async function makeSection(opts: { programLevelId: number; disciplineId: number; name?: string }) {
  return prisma.section.create({
    data: {
      programLevelId: opts.programLevelId,
      disciplineId: opts.disciplineId,
      name: opts.name ?? tagged(`Section ${uid()}`),
    },
  });
}

/**
 * 004 P1: an intake whose students are already ENROLLED (compulsory + electives registered),
 * unsectioned and unnumbered. `marks[i]` sets student i's marks obtained out of 1100 (merit order);
 * `names[i]` sets their full name (alphabetical order). Names are always tagged.
 */
export async function makeEnrolledIntake(opts: {
  students: number;
  electiveMix?: number[][];
  marks?: number[];
  names?: string[];
  minElectives?: number;
  maxElectives?: number;
}) {
  const intake = await makeIntake({
    students: 0,
    minElectives: opts.minElectives,
    maxElectives: opts.maxElectives,
  });
  const mix = opts.electiveMix ?? [[0]];
  const members = [];
  for (let i = 0; i < opts.students; i++) {
    const student = await createStudent({
      status: "ENROLLED",
      fullName: tagged(opts.names?.[i] ?? `Student ${uid()}`),
      marks: { obtained: opts.marks?.[i] ?? 800, total: 1100 },
    });
    const electiveIds = mix[i % mix.length].map((idx) => intake.electives[idx].id);
    const enrollment = await prisma.studentEnrollment.create({
      data: {
        studentId: student.id,
        programLevelId: intake.level.id,
        disciplineId: intake.discipline.id,
        sessionId: intake.session.id,
        registeredCourses: {
          create: [intake.compulsory.id, ...electiveIds].map((courseId) => ({ courseId })),
        },
      },
    });
    members.push({ student, enrollment, electiveIds });
  }
  const key = { sessionId: intake.session.id, programLevelId: intake.level.id, disciplineId: intake.discipline.id };
  return { ...intake, members, key };
}

// --------------------------------------------
// 004 P3: periods, shifts, rooms, class groups (T074)
// --------------------------------------------

type DayName = "MONDAY" | "TUESDAY" | "WEDNESDAY" | "THURSDAY" | "FRIDAY" | "SATURDAY";

/**
 * A period set. `periods` are [label, "HH:mm", "HH:mm", isBreak?]; default: P1 08:00–08:45, P2 08:45–09:30,
 * Break 09:30–10:00, P3 10:00–10:45 on Monday–Friday.
 */
export async function makePeriodSet(
  opts: { periods?: [string, string, string, boolean?][]; days?: DayName[]; isActive?: boolean } = {}
) {
  const toMin = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
  const periods = opts.periods ?? [
    ["P1", "08:00", "08:45"],
    ["P2", "08:45", "09:30"],
    ["Break", "09:30", "10:00", true],
    ["P3", "10:00", "10:45"],
  ];
  return prisma.periodSet.create({
    data: {
      name: tagged(`Periods ${uid()}`),
      days: opts.days ?? ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY"],
      isActive: opts.isActive ?? true,
      periods: {
        create: periods.map(([label, start, end, isBreak], i) => ({
          sortOrder: i + 1,
          label,
          startMinute: toMin(start),
          endMinute: toMin(end),
          isBreak: isBreak ?? false,
        })),
      },
    },
    include: { periods: { orderBy: { sortOrder: "asc" } } },
  });
}

/** A shift linked to the period set for the session; optionally set on sections (override). */
export async function makeShiftFor(opts: { sessionId: number; periodSetId: number; sectionIds?: number[] }) {
  const shift = await prisma.shift.create({ data: { name: tagged(`Shift ${uid()}`) } });
  await prisma.shiftSchedule.create({
    data: { shiftId: shift.id, sessionId: opts.sessionId, periodSetId: opts.periodSetId },
  });
  if (opts.sectionIds?.length) {
    await prisma.section.updateMany({ where: { id: { in: opts.sectionIds } }, data: { shiftId: shift.id } });
  }
  return shift;
}

/** A room in a tagged building (Classroom type unless given). */
export async function makeRoom(opts: { name?: string; capacity?: number | null; isActive?: boolean; roomTypeId?: number } = {}) {
  const roomTypeId =
    opts.roomTypeId ??
    (await prisma.roomType.upsert({ where: { name: "Classroom" }, create: { name: "Classroom" }, update: {} })).id;
  return prisma.room.create({
    data: {
      name: opts.name ?? `R-${uid()}`,
      building: tagged("Block"),
      roomTypeId,
      capacity: opts.capacity === undefined ? 40 : opts.capacity,
      isActive: opts.isActive ?? true,
    },
  });
}

/**
 * A class group for the course over the sections, optionally taught by `facultyId` (ACTIVE assignment per
 * section, as P2 creates them).
 */
export async function makeClassGroup(opts: {
  courseId: number;
  programLevelId: number;
  sessionId: number;
  sectionIds: number[];
  facultyId?: string;
}) {
  const isCombined = opts.sectionIds.length >= 2;
  return prisma.classGroup.create({
    data: {
      courseId: opts.courseId,
      sessionId: opts.sessionId,
      isCombined,
      name: isCombined ? tagged("Combined") : null,
      sections: {
        create: opts.sectionIds.map((sectionId) => ({ sectionId, courseId: opts.courseId, sessionId: opts.sessionId })),
      },
      assignedCourses: opts.facultyId
        ? {
            create: opts.sectionIds.map((sectionId) => ({
              facultyId: opts.facultyId!,
              courseId: opts.courseId,
              programLevelId: opts.programLevelId,
              sectionId,
              sessionId: opts.sessionId,
              status: "ACTIVE" as const,
              activeKey: `${opts.courseId}:${sectionId}:${opts.sessionId}`,
            })),
          }
        : undefined,
    },
  });
}

// --------------------------------------------
// Cleanup — deletes ONLY rows carrying this file's TAG
// --------------------------------------------

export async function cleanupTag(): Promise<void> {
  const programs = await prisma.program.findMany({
    where: { code: { startsWith: TAG } },
    select: { id: true },
  });
  const programIds = programs.map((p) => p.id);
  const disciplines = await prisma.discipline.findMany({
    where: { code: { startsWith: TAG } },
    select: { id: true },
  });
  const disciplineIds = disciplines.map((d) => d.id);
  const sessions = await prisma.academicSession.findMany({
    where: { name: { startsWith: TAG } },
    select: { id: true },
  });
  const sessionIds = sessions.map((s) => s.id);
  const users = await prisma.user.findMany({
    where: { email: { startsWith: tagLower } },
    select: { id: true },
  });
  const userIds = users.map((u) => u.id);
  const students = await prisma.student.findMany({
    where: {
      OR: [{ fullName: { startsWith: TAG } }, { userId: { in: userIds } }],
    },
    select: { id: true },
  });
  const studentIds = students.map((s) => s.id);

  const windows = await prisma.admissionWindow.findMany({
    where: {
      OR: [
        { programId: { in: programIds } },
        { disciplineId: { in: disciplineIds } },
        { sessionId: { in: sessionIds } },
        { openedById: { in: userIds } },
      ],
    },
    select: { id: true },
  });
  const windowIds = windows.map((w) => w.id);

  // 004-academic-setup: audit rows and enrollments (registered courses cascade)
  await prisma.auditLog.deleteMany({
    where: { OR: [{ actorId: { in: userIds } }, { sessionId: { in: sessionIds } }] },
  });
  // 004 P1: roll numbers (Restrict on student/program/discipline), counters, locks
  await prisma.rollNumberRecord.deleteMany({
    where: {
      OR: [
        { studentId: { in: studentIds } },
        { programId: { in: programIds } },
        { disciplineId: { in: disciplineIds } },
      ],
    },
  });
  await prisma.rollNumberCounter.deleteMany({
    where: { OR: [{ programId: { in: programIds } }, { disciplineId: { in: disciplineIds } }] },
  });
  await prisma.sectioningLock.deleteMany({
    where: { OR: [{ sessionId: { in: sessionIds } }, { disciplineId: { in: disciplineIds } }] },
  });
  // 004 P2: teacher assignments and class groups (Restrict on course/section/session)
  await prisma.assignedCourse.deleteMany({
    where: {
      OR: [
        { sessionId: { in: sessionIds } },
        { faculty: { userId: { in: userIds } } },
        { course: { programId: { in: programIds } } },
      ],
    },
  });
  // 004 P3: timetable entries (Restrict on session/period) go first; groups would cascade them anyway
  await prisma.timetableEntry.deleteMany({
    where: { OR: [{ sessionId: { in: sessionIds } }, { classGroup: { course: { programId: { in: programIds } } } }] },
  });
  await prisma.classGroup.deleteMany({
    where: { OR: [{ sessionId: { in: sessionIds } }, { course: { programId: { in: programIds } } }] },
  });
  await prisma.shiftSchedule.deleteMany({
    where: { OR: [{ sessionId: { in: sessionIds } }, { shift: { name: { startsWith: TAG } } }] },
  });
  await prisma.room.deleteMany({ where: { OR: [{ building: { startsWith: TAG } }, { name: { startsWith: TAG } }] } });
  await prisma.roomType.deleteMany({ where: { name: { startsWith: TAG } } });
  await prisma.periodSet.deleteMany({ where: { name: { startsWith: TAG } } });
  await prisma.shift.deleteMany({ where: { name: { startsWith: TAG } } });
  // Enrollments (registered courses and pending placements cascade)
  await prisma.studentEnrollment.deleteMany({
    where: { OR: [{ studentId: { in: studentIds } }, { sessionId: { in: sessionIds } }] },
  });

  // Applications (cascade: course selections, status history)
  await prisma.admissionApplication.deleteMany({
    where: {
      OR: [{ admissionWindowId: { in: windowIds } }, { studentId: { in: studentIds } }],
    },
  });
  await prisma.profileClaimRequest.deleteMany({
    where: {
      OR: [{ targetStudentId: { in: studentIds } }, { claimantUserId: { in: userIds } }],
    },
  });
  await prisma.admissionWindow.deleteMany({ where: { id: { in: windowIds } } });
  await prisma.course.deleteMany({
    where: { OR: [{ code: { startsWith: TAG } }, { programId: { in: programIds } }] },
  });
  await prisma.section.deleteMany({ where: { disciplineId: { in: disciplineIds } } });
  // Program delete cascades ProgramLevel + ProgramDiscipline
  await prisma.program.deleteMany({ where: { id: { in: programIds } } });
  await prisma.discipline.deleteMany({ where: { id: { in: disciplineIds } } });
  await prisma.academicSession.deleteMany({ where: { id: { in: sessionIds } } });
  // Student delete cascades AcademicRecord
  await prisma.student.deleteMany({ where: { id: { in: studentIds } } });
  await prisma.user.deleteMany({ where: { id: { in: userIds } } });
}

/** 004-academic-setup T110 (P3b): one placement as per-day rows (DRAFT unless given). */
export async function makePlacementRows(opts: {
  groupId: number;
  sessionId: number;
  period: { id: number; startMinute: number; endMinute: number };
  roomId: number;
  days: DayName[];
  status?: "DRAFT" | "PUBLISHED";
}) {
  await prisma.timetableEntry.createMany({
    data: opts.days.map((day) => ({
      classGroupId: opts.groupId,
      sessionId: opts.sessionId,
      day,
      periodId: opts.period.id,
      startMinute: opts.period.startMinute,
      endMinute: opts.period.endMinute,
      roomId: opts.roomId,
      status: opts.status ?? "DRAFT",
    })),
  });
}
