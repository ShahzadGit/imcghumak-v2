// ============================================
// T023: Prisma Seed Script
// Creates initial Admin user for system operation
// T144+T145: Student records at various statuses + AdmissionApplications
// Following /prisma-expert best practices
// ============================================

import { PrismaClient } from "@prisma/client";
import { hashPassword } from "../lib/auth-utils";

const prisma = new PrismaClient();

async function main() {
  console.log("🌱 Starting database seed...");

  // ============================================
  // Create Initial Admin User
  // ============================================
  const adminEmail = "admin@imcghumak.edu.pk";
  const adminPassword = "Admin@123"; // Default password - MUST be changed on first login

  // Check if admin already exists
  const existingAdmin = await prisma.user.findUnique({
    where: { email: adminEmail },
  });

  if (existingAdmin) {
    console.log(`✓ Admin user already exists: ${adminEmail}`);
  } else {
    // Hash the password using bcrypt with 12 rounds
    const hashedPassword = await hashPassword(adminPassword);

    const admin = await prisma.user.create({
      data: {
        email: adminEmail,
        name: "System Administrator",
        password: hashedPassword,
        role: "ADMIN",
        isActive: true,
        emailVerified: new Date(), // Mark as verified
      },
    });

    console.log(`✓ Admin user created: ${admin.email}`);
    console.log(`  - ID: ${admin.id}`);
    console.log(`  - Role: ${admin.role}`);
    console.log(`  - Default Password: ${adminPassword}`);
    console.log(`  ⚠️  IMPORTANT: Change password after first login!`);
  }

  // ============================================
  // Create Sample Users for Testing (Development Only)
  // T144: Includes Student records at various statuses
  // ============================================
  if (process.env.NODE_ENV === "development") {
    const testUsers = [
      {
        email: "faculty@imcghumak.edu.pk",
        name: "Test Faculty",
        role: "FACULTY" as const,
        password: "Faculty@123",
      },
      {
        email: "student@imcghumak.edu.pk",
        name: "Test Student (Enrolled)",
        role: "STUDENT" as const,
        password: "Student@123",
        studentData: {
          status: "ENROLLED" as const,
          rollNumber: "2025-001",
          class: "10",
          section: "A",
          session: "2025-2026",
          admissionDate: new Date("2025-03-15"),
          applicationDate: new Date("2025-02-01"),
        },
      },
      {
        email: "student.applicant@imcghumak.edu.pk",
        name: "Test Student (Applicant)",
        role: "STUDENT" as const,
        password: "Student@123",
        studentData: {
          status: "APPLICANT" as const,
          applicationDate: new Date("2026-01-10"),
        },
      },
      {
        email: "student.admitted@imcghumak.edu.pk",
        name: "Test Student (Admitted)",
        role: "STUDENT" as const,
        password: "Student@123",
        studentData: {
          status: "ADMITTED" as const,
          admissionDate: new Date("2026-02-01"),
          applicationDate: new Date("2026-01-05"),
        },
      },
      {
        email: "student.graduated@imcghumak.edu.pk",
        name: "Test Student (Graduated)",
        role: "STUDENT" as const,
        password: "Student@123",
        studentData: {
          status: "GRADUATED" as const,
          rollNumber: "2020-015",
          class: "12",
          section: "B",
          session: "2023-2024",
          admissionDate: new Date("2020-04-01"),
          applicationDate: new Date("2020-03-01"),
          graduationDate: new Date("2024-06-30"),
        },
      },
      {
        email: "student.rejected@imcghumak.edu.pk",
        name: "Test Student (Rejected)",
        role: "STUDENT" as const,
        password: "Student@123",
        studentData: {
          status: "REJECTED" as const,
          applicationDate: new Date("2026-01-15"),
        },
      },
      {
        email: "staff@imcghumak.edu.pk",
        name: "Test Staff",
        role: "STAFF" as const,
        password: "Staff@123",
      },
      {
        email: "parent@imcghumak.edu.pk",
        name: "Test Parent",
        role: "PARENT" as const,
        password: "Parent@123",
      },
    ];

    console.log("\n📝 Creating test users (development only)...");

    for (const userData of testUsers) {
      const existing = await prisma.user.findUnique({
        where: { email: userData.email },
      });

      if (existing) {
        console.log(`  ✓ ${userData.role} user already exists: ${userData.email}`);
      } else {
        const hashedPassword = await hashPassword(userData.password);

        const user = await prisma.user.create({
          data: {
            email: userData.email,
            name: userData.name,
            password: hashedPassword,
            role: userData.role,
            isActive: true,
            emailVerified: new Date(),
          },
        });

        // T144: Create Student record if studentData provided
        if ("studentData" in userData && userData.studentData) {
          // Only pass fields that exist on Student. rollNumber/class/section/session
          // now live on StudentEnrollment and applicationDate on AdmissionApplication;
          // seeding those relations is deferred (requires sections, levels, windows).
          const sd = userData.studentData as {
            status: "APPLICANT" | "ADMITTED" | "ENROLLED" | "GRADUATED" | "REJECTED";
            admissionDate?: Date;
            graduationDate?: Date;
          };
          await prisma.student.create({
            data: {
              userId: user.id,
              fullName: userData.name,
              status: sd.status,
              admissionDate: sd.admissionDate,
              graduationDate: sd.graduationDate,
            },
          });
          console.log(`  ✓ ${user.role} user created: ${user.email} (status: ${userData.studentData.status})`);
        } else {
          console.log(`  ✓ ${user.role} user created: ${user.email}`);
        }
      }
    }

    // T145: Create sample AdmissionApplication records
    console.log("\n📋 Creating sample admission applications...");

    // Find applicant and rejected students for applications
    const applicantUser = await prisma.user.findUnique({
      where: { email: "student.applicant@imcghumak.edu.pk" },
      include: { student: true },
    });

    const rejectedUser = await prisma.user.findUnique({
      where: { email: "student.rejected@imcghumak.edu.pk" },
      include: { student: true },
    });

    // TODO: Phase 5 — AdmissionApplication requires admissionWindowId (FK to AdmissionWindow).
    // Seed admission applications after Phase 5 (US2 — Admin Opens Admission Window) is implemented.
    // The "applied class" info is derived via AdmissionWindow → Program → ProgramLevel relation.
    console.log("  ⏭ Admission applications skipped (requires AdmissionWindow — Phase 5)");
  }

  await seedApprovedIcsCohort();
  await seedRollNumberFormats();
  if (process.env.NODE_ENV !== "production") await seedEnrolledIcsIntake();
  if (process.env.NODE_ENV !== "production") await seedTeacherAssignments();
  if (process.env.NODE_ENV !== "production") await seedTimetableSetup();
  if (process.env.NODE_ENV !== "production") await seedPracticalCourse();

  console.log("\n✅ Database seed completed successfully!");
}

// ============================================
// 004-academic-setup T110 (P3b): a practical as a separate course (FR-053a)
// "Physics Practical" next to PHY101: same level, disciplines and compulsory flag, 2 periods a week.
// Development only; idempotent. Assign its teacher on the Teacher assignment page.
// ============================================
async function seedPracticalCourse() {
  const physics = await prisma.course.findUnique({
    where: { code: "PHY101" },
    select: { programId: true, programLevelId: true, isCompulsory: true, courseDisciplines: { select: { disciplineId: true } } },
  });
  if (!physics) {
    console.log("  ⏭ Physics Practical skipped (PHY101 not found)");
    return;
  }
  const practical = await prisma.course.upsert({
    where: { code: "PHY101P" },
    create: {
      code: "PHY101P",
      name: "Physics Practical",
      programId: physics.programId,
      programLevelId: physics.programLevelId,
      isCompulsory: physics.isCompulsory,
      weeklyPeriods: 2,
      needsConsecutivePeriods: false,
    },
    update: {},
    select: { id: true },
  });
  for (const { disciplineId } of physics.courseDisciplines) {
    const exists = await prisma.courseDiscipline.findFirst({ where: { courseId: practical.id, disciplineId }, select: { id: true } });
    if (!exists) await prisma.courseDiscipline.create({ data: { courseId: practical.id, disciplineId } });
  }
  console.log("  ✓ Physics Practical (PHY101P, 2 periods a week) next to PHY101");
}

// ============================================
// 004-academic-setup T027: approved, unenrolled HSSC-I ICS cohort for the enrollment screen
// Needs the HSSC program, ICS discipline, an HSSC/ICS admission window and its courses
// (entered through the admin academic screens). Idempotent: skipped if the cohort exists.
// ============================================
async function seedApprovedIcsCohort() {
  console.log("\n🎓 Seeding approved ICS cohort (004-academic-setup)...");
  const PREFIX = "Sample ICS Applicant";

  const window = await prisma.admissionWindow.findFirst({
    where: { program: { code: "HSSC" }, discipline: { code: "ICS" } },
    orderBy: { createdAt: "desc" },
    select: { id: true, disciplineId: true },
  });
  if (!window) {
    console.log("  ⏭ Skipped: no HSSC/ICS admission window");
    return;
  }
  if (await prisma.student.count({ where: { fullName: { startsWith: PREFIX } } })) {
    console.log("  ✓ Cohort already exists");
    return;
  }

  const courses = await prisma.course.findMany({
    where: { isActive: true, courseDisciplines: { some: { disciplineId: window.disciplineId } } },
    select: { id: true, code: true, isCompulsory: true },
  });
  const byCode = new Map(courses.map((c) => [c.code, c.id]));
  const compulsory = courses.filter((c) => c.isCompulsory).map((c) => c.id);
  const mixes = [
    ["PHY101", "MTH101", "CS101"],
    ["STS101", "MTH101", "CS101"],
  ];
  if (compulsory.length === 0 || mixes.flat().some((code) => !byCode.has(code))) {
    console.log("  ⏭ Skipped: ICS courses (PHY101, MTH101, CS101, STS101) not found");
    return;
  }

  for (let i = 1; i <= 6; i++) {
    const electives = mixes[i <= 4 ? 0 : 1].map((code) => byCode.get(code)!);
    await prisma.student.create({
      data: {
        fullName: `${PREFIX} ${i}`,
        status: "ADMITTED",
        academicRecords: {
          create: { degreeName: "Matric", boardName: "FBISE", passingYear: 2026, totalMarks: 1100, marksObtained: 800 + i * 40 },
        },
        admissionApplications: {
          create: {
            admissionWindowId: window.id,
            preferenceOrder: 1,
            status: "APPROVED",
            decisionDate: new Date(),
            courseSelections: {
              create: [
                ...compulsory.map((courseId) => ({ courseId, isCompulsory: true, isApproved: true })),
                ...electives.map((courseId) => ({ courseId, isCompulsory: false, isApproved: true })),
              ],
            },
          },
        },
      },
    });
  }
  console.log("  ✓ 6 approved ICS applicants (4 × PHY+MTH+CS, 2 × STS+MTH+CS)");
}

// ============================================
// 004-academic-setup T048: roll-number formats (FR-028)
// HSSC keeps the default (YY + discipline + serial). ADP and BS share discipline codes (e.g. URD),
// so they include the program code to stay duplicate-proof. Existing rows are never changed.
// ============================================
async function seedRollNumberFormats() {
  console.log("\n🔢 Seeding roll-number formats (004-academic-setup)...");
  for (const code of ["ADP", "BS"]) {
    const program = await prisma.program.findUnique({ where: { code }, select: { id: true, rollNumberFormat: true } });
    if (!program) continue;
    if (program.rollNumberFormat) {
      console.log(`  ✓ ${code} format already set`);
      continue;
    }
    await prisma.rollNumberFormat.create({
      data: { programId: program.id, tokens: ["YY", "PROGRAM", "DISCIPLINE", "SERIAL"], separator: "", serialWidth: 3, startSerial: 1 },
    });
    console.log(`  ✓ ${code}: YY + PROGRAM + DISCIPLINE + SERIAL`);
  }
  console.log("  ✓ HSSC uses the default (YY + DISCIPLINE + SERIAL)");
}

// ============================================
// 004-academic-setup T048: an enrolled, unsectioned HSSC-I ICS intake for quickstart P1
// 75 students: 50 × PHY+MTH+CS, 25 × STS+MTH+CS, with varied marks for merit ordering.
// Development only; idempotent (skipped if the sample students exist).
// ============================================
async function seedEnrolledIcsIntake() {
  console.log("\n🏫 Seeding enrolled ICS intake for sectioning (004-academic-setup)...");
  const PREFIX = "Sample ICS Student";
  if (await prisma.student.count({ where: { fullName: { startsWith: PREFIX } } })) {
    console.log("  ✓ Intake already exists");
    return;
  }
  const window = await prisma.admissionWindow.findFirst({
    where: { program: { code: "HSSC" }, discipline: { code: "ICS" } },
    orderBy: { createdAt: "desc" },
    select: { sessionId: true, disciplineId: true },
  });
  if (!window) {
    console.log("  ⏭ Skipped: no HSSC/ICS admission window");
    return;
  }
  const courses = await prisma.course.findMany({
    where: { isActive: true, courseDisciplines: { some: { disciplineId: window.disciplineId } } },
    select: { id: true, code: true, isCompulsory: true, programLevelId: true },
  });
  const byCode = new Map(courses.map((c) => [c.code, c]));
  const mixes = [
    ["PHY101", "MTH101", "CS101"],
    ["STS101", "MTH101", "CS101"],
  ];
  const compulsory = courses.filter((c) => c.isCompulsory);
  if (compulsory.length === 0 || mixes.flat().some((code) => !byCode.has(code))) {
    console.log("  ⏭ Skipped: ICS courses (PHY101, MTH101, CS101, STS101) not found");
    return;
  }
  const programLevelId = compulsory[0].programLevelId;

  for (let i = 1; i <= 75; i++) {
    const electives = mixes[i <= 50 ? 0 : 1].map((code) => byCode.get(code)!.id);
    await prisma.student.create({
      data: {
        fullName: `${PREFIX} ${String(i).padStart(2, "0")}`,
        status: "ENROLLED",
        admissionDate: new Date(),
        academicRecords: {
          create: {
            degreeName: "Matric",
            boardName: "FBISE",
            passingYear: 2026,
            totalMarks: 1100,
            marksObtained: 600 + ((i * 37) % 450),
          },
        },
        enrollments: {
          create: {
            programLevelId,
            disciplineId: window.disciplineId,
            sessionId: window.sessionId,
            registeredCourses: {
              create: [...compulsory.map((c) => c.id), ...electives].map((courseId) => ({ courseId })),
            },
          },
        },
      },
    });
  }
  console.log("  ✓ 75 enrolled ICS students (50 × PHY+MTH+CS, 25 × STS+MTH+CS), unsectioned");
}

// ============================================
// 004-academic-setup T057: teachers, weekly targets and assignments for quickstart P2
// Development only; idempotent. Assignments need the ICS intake to be sectioned first (quickstart P1);
// if it is not, only the teachers and targets are seeded — re-run the seed after sectioning.
// ============================================
async function seedTeacherAssignments() {
  console.log("\n👩‍🏫 Seeding teachers and assignments (004-academic-setup P2)...");

  // 1. Weekly targets (FR-057); never overwrite a value already set
  const targets: Record<string, { weeklyPeriods: number; lab?: boolean }> = {
    ENG101: { weeklyPeriods: 4 },
    URD101: { weeklyPeriods: 4 },
    IST101: { weeklyPeriods: 2 },
    PHY101: { weeklyPeriods: 6, lab: true },
    MTH101: { weeklyPeriods: 6 },
    CS101: { weeklyPeriods: 6, lab: true },
    STS101: { weeklyPeriods: 6 },
  };
  for (const [code, t] of Object.entries(targets)) {
    await prisma.course.updateMany({
      where: { code, weeklyPeriods: null },
      data: { weeklyPeriods: t.weeklyPeriods, needsConsecutivePeriods: t.lab ?? false },
    });
  }
  console.log("  ✓ Weekly targets on the ICS courses (PHY101 and CS101 marked as labs)");

  // 2. Teachers (FACULTY users with a faculty profile)
  const teachers = [
    { key: "ENG", email: "teacher.english@imcghumak.edu.pk", name: "Sample Teacher (English)" },
    { key: "IST", email: "teacher.islamiat@imcghumak.edu.pk", name: "Sample Teacher (Islamiat)" },
    { key: "PHY", email: "teacher.physics@imcghumak.edu.pk", name: "Sample Teacher (Physics)" },
    { key: "MTH", email: "teacher.maths@imcghumak.edu.pk", name: "Sample Teacher (Maths)" },
    { key: "CS", email: "teacher.computer@imcghumak.edu.pk", name: "Sample Teacher (Computer)" },
  ];
  const facultyIdByKey = new Map<string, string>();
  for (const t of teachers) {
    const user =
      (await prisma.user.findUnique({ where: { email: t.email } })) ??
      (await prisma.user.create({
        data: {
          email: t.email,
          name: t.name,
          password: await hashPassword("Faculty@123"),
          role: "FACULTY",
          isActive: true,
          emailVerified: new Date(),
        },
      }));
    const faculty =
      (await prisma.faculty.findUnique({ where: { userId: user.id } })) ??
      (await prisma.faculty.create({ data: { userId: user.id } }));
    facultyIdByKey.set(t.key, faculty.id);
  }
  // The existing test faculty account gets a profile too, so it can be picked in the grid
  const testFaculty = await prisma.user.findUnique({ where: { email: "faculty@imcghumak.edu.pk" } });
  if (testFaculty && !(await prisma.faculty.findUnique({ where: { userId: testFaculty.id } }))) {
    await prisma.faculty.create({ data: { userId: testFaculty.id } });
  }
  console.log(`  ✓ ${teachers.length} sample teachers (password Faculty@123)`);

  // 3. Assignments for the sectioned ICS intake
  const window = await prisma.admissionWindow.findFirst({
    where: { program: { code: "HSSC" }, discipline: { code: "ICS" } },
    orderBy: { createdAt: "desc" },
    select: { sessionId: true, disciplineId: true },
  });
  if (!window) {
    console.log("  ⏭ Assignments skipped: no HSSC/ICS admission window");
    return;
  }
  const { sessionId, disciplineId } = window;
  if (await prisma.assignedCourse.count({ where: { sessionId, section: { disciplineId } } })) {
    console.log("  ✓ ICS assignments already exist");
    return;
  }
  const sections = await prisma.section.findMany({
    where: { disciplineId, isActive: true, enrollments: { some: { sessionId } } },
    select: { id: true, name: true, programLevelId: true },
    orderBy: { name: "asc" },
  });
  if (sections.length === 0) {
    console.log("  ⏭ Assignments skipped: section the ICS intake first (quickstart P1), then run the seed again");
    return;
  }
  const programLevelId = sections[0].programLevelId;
  const teacherFor: Record<string, string> = {
    ENG101: "ENG",
    URD101: "ENG",
    IST101: "IST",
    PHY101: "PHY",
    MTH101: "MTH",
    STS101: "MTH",
    CS101: "CS",
  };
  const courses = await prisma.course.findMany({
    where: {
      code: { in: Object.keys(teacherFor) },
      programLevelId,
      isActive: true,
      courseDisciplines: { some: { disciplineId } },
    },
    select: { id: true, code: true, name: true },
  });
  const levelSections = sections.filter((s) => s.programLevelId === programLevelId);
  // One combined class: Statistics for the first two sections (FR-043)
  const combinedSections = levelSections.length >= 2 ? levelSections.slice(0, 2) : [];

  let created = 0;
  for (const course of courses) {
    const facultyId = facultyIdByKey.get(teacherFor[course.code])!;
    const units =
      course.code === "STS101" && combinedSections.length === 2
        ? [
            combinedSections,
            ...levelSections.filter((s) => !combinedSections.includes(s)).map((s) => [s]),
          ]
        : levelSections.map((s) => [s]);
    for (const unit of units) {
      const isCombined = unit.length >= 2;
      await prisma.classGroup.create({
        data: {
          courseId: course.id,
          sessionId,
          isCombined,
          name: isCombined ? `${course.name} (${unit.map((s) => s.name).sort().join(" + ")})` : null,
          sections: {
            create: unit.map((s) => ({ sectionId: s.id, courseId: course.id, sessionId })),
          },
          assignedCourses: {
            create: unit.map((s) => ({
              facultyId,
              courseId: course.id,
              programLevelId,
              sectionId: s.id,
              sessionId,
              status: "ACTIVE" as const,
              activeKey: `${course.id}:${s.id}:${sessionId}`,
            })),
          },
        },
      });
      created += unit.length;
    }
  }
  console.log(
    `  ✓ ${created} course-section assignments across ${levelSections.length} ICS section(s)` +
      (combinedSections.length === 2
        ? `; STS101 combined for ${combinedSections.map((s) => s.name).join(" + ")}`
        : "; no combined class (needs 2 sections)")
  );
}

// ============================================
// 004-academic-setup T074: period sets, shifts and rooms for quickstart P3
// Development only; idempotent (looked up by name, never overwrites admin edits).
// ============================================
async function seedTimetableSetup() {
  console.log("\n🕗 Seeding period sets, shifts and rooms (004-academic-setup P3)...");
  const min = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
  type P = [label: string, start: string, end: string, isBreak?: boolean];
  const sets: { name: string; days: ("MONDAY" | "TUESDAY" | "WEDNESDAY" | "THURSDAY" | "FRIDAY" | "SATURDAY")[]; periods: P[] }[] = [
    {
      name: "HSSC Morning",
      days: ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY"],
      periods: [
        ["P1", "08:00", "08:45"],
        ["P2", "08:45", "09:30"],
        ["P3", "09:30", "10:15"],
        ["Break", "10:15", "10:45", true],
        ["P4", "10:45", "11:30"],
        ["P5", "11:30", "12:15"],
        ["P6", "12:15", "13:00"],
        ["P7", "13:00", "13:45"],
      ],
    },
    {
      name: "BS Evening",
      days: ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY"],
      periods: [
        ["P1", "14:00", "15:00"],
        ["P2", "15:00", "16:00"],
        ["Break", "16:00", "16:15", true],
        ["P3", "16:15", "17:15"],
        ["P4", "17:15", "18:15"],
      ],
    },
  ];
  const setIds = new Map<string, number>();
  for (const set of sets) {
    const existing = await prisma.periodSet.findUnique({ where: { name: set.name }, select: { id: true } });
    const row =
      existing ??
      (await prisma.periodSet.create({
        data: {
          name: set.name,
          days: set.days,
          periods: {
            create: set.periods.map(([label, start, end, isBreak], i) => ({
              sortOrder: i + 1,
              label,
              startMinute: min(start),
              endMinute: min(end),
              isBreak: isBreak ?? false,
            })),
          },
        },
        select: { id: true },
      }));
    setIds.set(set.name, row.id);
  }
  console.log("  ✓ Period sets: HSSC Morning (P1–P7 + break), BS Evening");

  const morning = await prisma.shift.upsert({ where: { name: "Morning" }, create: { name: "Morning" }, update: {} });
  const evening = await prisma.shift.upsert({ where: { name: "Evening" }, create: { name: "Evening" }, update: {} });
  const session =
    (await prisma.academicSession.findFirst({ where: { isActive: true }, select: { id: true, name: true } })) ??
    (await prisma.academicSession.findFirst({ orderBy: { startDate: "desc" }, select: { id: true, name: true } }));
  if (session) {
    for (const [shiftId, setName] of [
      [morning.id, "HSSC Morning"],
      [evening.id, "BS Evening"],
    ] as const) {
      await prisma.shiftSchedule.upsert({
        where: { shiftId_sessionId: { shiftId, sessionId: session.id } },
        create: { shiftId, sessionId: session.id, periodSetId: setIds.get(setName)! },
        update: {},
      });
    }
    console.log(`  ✓ Shifts Morning and Evening linked for session ${session.name}`);
  } else {
    console.log("  ⏭ Shift schedules skipped: no academic session");
  }
  await prisma.program.updateMany({ where: { code: "HSSC", defaultShiftId: null }, data: { defaultShiftId: morning.id } });
  console.log("  ✓ HSSC defaults to the Morning shift");

  for (const name of ["Classroom", "Lab", "Hall"]) {
    await prisma.roomType.upsert({ where: { name }, create: { name }, update: {} });
  }
  const types = new Map((await prisma.roomType.findMany({ select: { id: true, name: true } })).map((t) => [t.name, t.id]));
  const rooms = [
    { name: "R-101", type: "Classroom", capacity: 45 },
    { name: "R-102", type: "Classroom", capacity: 45 },
    { name: "Lab-1", type: "Lab", capacity: 30 },
  ];
  for (const r of rooms) {
    await prisma.room.upsert({
      where: { building_name: { building: "Block A", name: r.name } },
      create: { name: r.name, building: "Block A", floor: "1", roomTypeId: types.get(r.type)!, capacity: r.capacity },
      update: {},
    });
  }
  console.log("  ✓ Rooms R-101, R-102 (classrooms) and Lab-1 in Block A");
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (e) => {
    console.error("❌ Seed failed:", e);
    await prisma.$disconnect();
    process.exit(1);
  });
