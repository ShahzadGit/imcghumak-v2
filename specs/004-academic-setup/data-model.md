# Data Model: 004 Academic Setup

**Date**: 2026-11-29 | Decisions: [research.md](./research.md) D1–D8

Notation follows `prisma/schema.prisma` (camelCase fields, `@map` snake_case, `@@map` table names). "Existing" models list only the **changed** lines. Field names of existing models were checked against the schema.

## Enums (new)

```prisma
enum TimetableEntryStatus { DRAFT PUBLISHED }        // D3
enum PlacementKind        { SECTION ROLL_NUMBER }    // FR-023a
```

Reused, not changed: `Day`, `AssignmentStatus`, `RegistrationStatus`, `EnrollmentStatus`, `StudentStatus`, `Role`.

## P0 — Enrollment and audit

### ApplicationCourseSelection (existing, changed)

```prisma
  isRequested Boolean @default(true)  @map("is_requested") // false = added by Admin/Staff at approval
  isApproved  Boolean @default(false) @map("is_approved")  // the approved combination (FR-017)
  @@index([applicationId, isApproved])
```

Rule: for an APPROVED application, the `isApproved = true` rows are the approved combination. Elective count must be within `ProgramDiscipline.minElectives..maxElectives`.

### AuditLog (new) — D6

```prisma
model AuditLog {
  id         Int      @id @default(autoincrement())
  actorId    String?  @map("actor_id")
  action     String                       // constant from lib/audit.ts
  entityType String   @map("entity_type") // "StudentEnrollment" | "Section" | "TimetableEntry" | ...
  entityId   String   @map("entity_id")
  sessionId  Int?     @map("session_id")
  details    Json?
  reason     String?  @db.Text
  createdAt  DateTime @default(now()) @map("created_at")

  actor   User?            @relation("AuditActor", fields: [actorId], references: [id], onDelete: SetNull)
  session AcademicSession? @relation(fields: [sessionId], references: [id], onDelete: SetNull)

  @@index([entityType, entityId])
  @@index([actorId])
  @@index([createdAt])
  @@map("audit_logs")
}
```

### StudentEnrollment / RegisteredCourse (existing, no schema change in P0)

Created by confirm enrollment (D8). State: `Student.status` ADMITTED → **ENROLLED** on confirm, back to ADMITTED on reversal (only if no section, roll number, attendance or results).

## P1 — Sectioning and roll numbers

### Student (existing, changed)

```prisma
  rollNumber String? @unique @map("roll_number") // current permanent number (D1)
  rollNumberRecords RollNumberRecord[]
```

### StudentEnrollment (existing, unchanged columns; semantics clarified)

- `rollNumber` = the number the student held during that session (a copy). `@@unique([rollNumber, sessionId])` is kept.
- `sectionId` becomes null when the discipline changes mid-session.
- New relation: `pendingPlacements PendingPlacement[]`.

### RollNumberRecord (new)

```prisma
model RollNumberRecord {
  id            Int       @id @default(autoincrement())
  rollNumber    String    @unique @map("roll_number") // never reissued (FR-027)
  studentId     String    @map("student_id")
  admissionYear Int?      @map("admission_year")   // null for legacy
  programId     Int?      @map("program_id")
  disciplineId  Int?      @map("discipline_id")
  serial        Int?
  isLegacy      Boolean   @default(false) @map("is_legacy")
  issuedAt      DateTime  @default(now()) @map("issued_at")
  issuedById    String?   @map("issued_by_id")
  retiredAt     DateTime? @map("retired_at")
  retireReason  String?   @map("retire_reason")      // "DISCIPLINE_CHANGE" | "WITHDRAWN" | ...

  student    Student     @relation(fields: [studentId], references: [id], onDelete: Restrict)
  program    Program?    @relation(fields: [programId], references: [id], onDelete: Restrict)
  discipline Discipline? @relation(fields: [disciplineId], references: [id], onDelete: Restrict)

  @@index([studentId])
  @@index([admissionYear, programId, disciplineId])
  @@map("roll_number_records")
}
```

Invariant: at most one non-retired record per student, and it equals `Student.rollNumber`.

### RollNumberCounter (new)

```prisma
model RollNumberCounter {
  id            Int      @id @default(autoincrement())
  admissionYear Int      @map("admission_year")
  programId     Int      @map("program_id")
  disciplineId  Int      @map("discipline_id")
  lastSerial    Int      @default(0) @map("last_serial")
  updatedAt     DateTime @updatedAt @map("updated_at")

  @@unique([admissionYear, programId, disciplineId])
  @@map("roll_number_counters")
}
```

Allocation: `upsert … update: { lastSerial: { increment: n } }` inside the issuing transaction. The serials are `max(startSerial, lastSerial-n+1) … lastSerial`. The first allocation sets `lastSerial = startSerial - 1 + n`. Gaps are never refilled (FR-032).

### RollNumberFormat (new)

```prisma
model RollNumberFormat {
  id          Int      @id @default(autoincrement())
  programId   Int      @unique @map("program_id")
  tokens      Json     // ["YY","DISCIPLINE","SERIAL"] — ordered, each once
  separator   String   @default("")
  serialWidth Int      @default(3) @map("serial_width") // 2..6
  startSerial Int      @default(1) @map("start_serial")
  updatedById String?  @map("updated_by_id")
  updatedAt   DateTime @updatedAt @map("updated_at")

  program Program @relation(fields: [programId], references: [id], onDelete: Cascade)
  @@map("roll_number_formats")
}
```

Validation: research D1 (SERIAL, YY and DISCIPLINE required; no PROGRAM token is allowed only if no shared discipline codes with other programs that also lack it). Changing a format never rewrites issued numbers (FR-030).

### SectioningLock (new)

```prisma
model SectioningLock {
  id             Int       @id @default(autoincrement())
  sessionId      Int       @map("session_id")
  programLevelId Int       @map("program_level_id")
  disciplineId   Int       @map("discipline_id")
  lockedById     String?   @map("locked_by_id")
  lockedAt       DateTime  @default(now()) @map("locked_at")
  firstRunAt     DateTime? @map("first_run_at") // set by the first roll-number generation

  @@unique([sessionId, programLevelId, disciplineId])
  @@map("sectioning_locks")
}
```

States: unlocked → **locked** (generation allowed) → **numbered** (`firstRunAt` set). Locking never blocks moves or late additions (FR-024).

### PendingPlacement (new) — FR-023a

```prisma
model PendingPlacement {
  id           Int           @id @default(autoincrement())
  enrollmentId String        @map("enrollment_id")
  kind         PlacementKind
  reason       String        @db.Text
  openKey      String?       @unique @map("open_key") // "{enrollmentId}:{kind}" while open, null when resolved
  createdById  String?       @map("created_by_id")
  createdAt    DateTime      @default(now()) @map("created_at")
  resolvedAt   DateTime?     @map("resolved_at")
  resolvedById String?       @map("resolved_by_id")

  enrollment StudentEnrollment @relation(fields: [enrollmentId], references: [id], onDelete: Cascade)
  @@index([enrollmentId])
  @@map("pending_placements")
}
```

The `openKey` trick allows one open pending item per kind per enrollment and keeps the history of resolved ones.

### Section (existing)

No capacity column (FR-020). Name uniqueness: the existing `@@unique([programLevelId, disciplineId, name])` is **replaced by `name String @unique`** (globally unique, per the user). Preflight checks for duplicate names before migrating; if any exist, the migration stops and lists them.

## P2 — Teacher assignment and combined classes

### ClassGroup (new) — D2

```prisma
model ClassGroup {
  id         Int      @id @default(autoincrement())
  courseId   Int      @map("course_id")
  sessionId  Int      @map("session_id")
  name       String?                         // e.g. "Statistics (ICS-A + ICS-B)"
  isCombined Boolean  @default(false) @map("is_combined")
  createdAt  DateTime @default(now()) @map("created_at")
  updatedAt  DateTime @updatedAt @map("updated_at")

  course           Course              @relation(fields: [courseId], references: [id], onDelete: Restrict)
  session          AcademicSession     @relation(fields: [sessionId], references: [id], onDelete: Restrict)
  sections         ClassGroupSection[]
  assignedCourses  AssignedCourse[]
  timetableEntries TimetableEntry[]

  @@index([courseId, sessionId])
  @@map("class_groups")
}

model ClassGroupSection {
  id           Int @id @default(autoincrement())
  classGroupId Int @map("class_group_id")
  sectionId    Int @map("section_id")
  courseId     Int @map("course_id")   // copy, for the uniqueness below
  sessionId    Int @map("session_id")  // copy

  classGroup ClassGroup @relation(fields: [classGroupId], references: [id], onDelete: Cascade)
  section    Section    @relation(fields: [sectionId], references: [id], onDelete: Restrict)

  @@unique([courseId, sectionId, sessionId]) // one group per course-section per session
  @@index([classGroupId])
  @@map("class_group_sections")
}
```

Rules: `isCombined = sections.length >= 2`. Every member section's `programLevelId` must equal `course.programLevelId`. Members are derived (research D2). Splitting a combined group moves sections to new single-section groups and requires a teacher for each.

### AssignedCourse (existing, changed)

```diff
+ classGroupId Int?    @map("class_group_id")
+ activeKey    String? @unique @map("active_key") // "{courseId}:{sectionId}:{sessionId}" while ACTIVE
+ classGroup   ClassGroup? @relation(fields: [classGroupId], references: [id], onDelete: SetNull)
- @@unique([facultyId, courseId, sectionId, sessionId])
+ @@index([facultyId, sessionId])
```

States: ACTIVE → TRANSFERRED (reassigned; `unassignedAt` set, `activeKey` null) or → INACTIVE (teacher deactivated or migration duplicate). Existing `programLevelId` is kept and must equal `course.programLevelId`.

### AcademicSettings (new)

```prisma
model AcademicSettings {
  id                       Int @id @default(1)
  maxTeacherPeriodsPerWeek Int @default(30) @map("max_teacher_periods_per_week")
  maxTeacherPeriodsPerDay  Int @default(6)  @map("max_teacher_periods_per_day")
  @@map("academic_settings")
}
```

### Course (existing, changed in P2 for load and used in P3)

```prisma
  weeklyPeriods           Int?    @map("weekly_periods")            // FR-057 target
  needsConsecutivePeriods Boolean @default(false) @map("needs_consecutive_periods")
  classGroups ClassGroup[]
```

## P3 — Shifts, periods, rooms, timetable

```prisma
model PeriodSet {
  id       Int      @id @default(autoincrement())
  name     String   @unique
  days     Day[]
  isActive Boolean  @default(true) @map("is_active")
  periods  Period[]
  schedules ShiftSchedule[]
  @@map("period_sets")
}

model Period {
  id          Int     @id @default(autoincrement())
  periodSetId Int     @map("period_set_id")
  sortOrder   Int     @map("sort_order")
  label       String                        // "P1", "Break"
  startMinute Int     @map("start_minute")  // minutes since 00:00
  endMinute   Int     @map("end_minute")
  isBreak     Boolean @default(false) @map("is_break")

  periodSet PeriodSet @relation(fields: [periodSetId], references: [id], onDelete: Cascade)
  timetableEntries TimetableEntry[]
  @@unique([periodSetId, sortOrder])
  @@map("periods")
}

model Shift {
  id        Int      @id @default(autoincrement())
  name      String   @unique                 // "Morning", "Evening"
  isActive  Boolean  @default(true) @map("is_active")
  schedules ShiftSchedule[]
  programs  Program[] @relation("ProgramDefaultShift")
  sections  Section[]
  @@map("shifts")
}

model ShiftSchedule {
  id          Int @id @default(autoincrement())
  shiftId     Int @map("shift_id")
  sessionId   Int @map("session_id")
  periodSetId Int @map("period_set_id")

  shift     Shift           @relation(fields: [shiftId], references: [id], onDelete: Cascade)
  session   AcademicSession @relation(fields: [sessionId], references: [id], onDelete: Restrict)
  periodSet PeriodSet       @relation(fields: [periodSetId], references: [id], onDelete: Restrict)
  @@unique([shiftId, sessionId])
  @@map("shift_schedules")
}

model RoomType {
  id       Int     @id @default(autoincrement())
  name     String  @unique                  // seeded: Classroom, Lab, Hall
  isActive Boolean @default(true) @map("is_active")
  rooms    Room[]
  @@map("room_types")
}

model Room {
  id         Int      @id @default(autoincrement())
  name       String
  building   String
  floor      String?
  roomTypeId Int      @map("room_type_id")
  capacity   Int?
  isActive   Boolean  @default(true) @map("is_active")
  createdAt  DateTime @default(now()) @map("created_at")
  updatedAt  DateTime @updatedAt @map("updated_at")

  roomType         RoomType         @relation(fields: [roomTypeId], references: [id], onDelete: Restrict)
  timetableEntries TimetableEntry[]
  @@unique([building, name])
  @@map("rooms")
}
```

Existing models, changed:

```prisma
// Program
  defaultShiftId Int?   @map("default_shift_id")
  defaultShift   Shift? @relation("ProgramDefaultShift", fields: [defaultShiftId], references: [id], onDelete: SetNull)
// Section
  shiftId Int?   @map("shift_id")
  shift   Shift? @relation(fields: [shiftId], references: [id], onDelete: SetNull)
  classGroupSections ClassGroupSection[]
```

### TimetableEntry (reshaped; the old table is renamed to `timetable_entries_legacy`)

Implemented (T060): the old table is kept as a relation-free `TimetableEntryLegacy` model mapped to `timetable_entries_legacy` (its foreign keys and indexes dropped, pkey and sequence renamed), so later `migrate diff` runs never generate a DROP for it.

```prisma
model TimetableEntry {
  id           Int                  @id @default(autoincrement())
  classGroupId Int                  @map("class_group_id")
  sessionId    Int                  @map("session_id")
  day          Day
  periodId     Int                  @map("period_id")
  startMinute  Int                  @map("start_minute") // copied from Period for clash queries
  endMinute    Int                  @map("end_minute")
  roomId       Int?                 @map("room_id")
  status       TimetableEntryStatus @default(DRAFT)
  updatedById  String?              @map("updated_by_id")
  createdAt    DateTime             @default(now()) @map("created_at")
  updatedAt    DateTime             @updatedAt @map("updated_at")

  classGroup ClassGroup      @relation(fields: [classGroupId], references: [id], onDelete: Cascade)
  session    AcademicSession @relation(fields: [sessionId], references: [id], onDelete: Restrict)
  period     Period          @relation(fields: [periodId], references: [id], onDelete: Restrict)
  room       Room?           @relation(fields: [roomId], references: [id], onDelete: SetNull)

  @@unique([classGroupId, day, startMinute, status])
  @@index([sessionId, day, status])
  @@index([roomId])
  @@map("timetable_entries")
}
```

The teacher is derived: `classGroup.assignedCourses where status = ACTIVE` (all member sections share one faculty). The old relations `Faculty.timetableEntries`, `ProgramLevel.timetableEntries`, `Section.timetableEntries` and `Course.timetableEntries` are removed. `AcademicSession.timetableEntries` stays.

Lifecycle of an entry: created as DRAFT → edited, moved or deleted freely (each change clash-checked and audited) → **publish** copies the group's DRAFT set over its PUBLISHED set → **discard** copies PUBLISHED over DRAFT.

## Derived views (no tables)

| View | Definition |
|------|------------|
| Elective combination of an enrollment | sorted ACTIVE `RegisteredCourse` elective course codes joined by "+" (same key style as 002 `electiveKey`) |
| Group members | research D2 |
| Section's period set | `Section.shift ?? Program.defaultShift` → `ShiftSchedule(sessionId)` → `PeriodSet` |
| Teacher load | Σ `Course.weeklyPeriods` over ACTIVE assignments, a combined group counted once; scheduled = count of DRAFT entries |
| Unpublished changes (section) | difference between the DRAFT and PUBLISHED sets of the section's groups |

## P3b — Period-wise timetable (2026-12-01, research D9)

No schema change and no migration. `TimetableEntry` keeps one row per day. A **placement** (class group + period + room + set of days, per state) is derived in `lib/timetable/placements.ts`; an "all days" placement has one row for each day of the section's period set. Practicals are ordinary courses (e.g. "Physics Practical") with their own `weeklyPeriods` (usually 1–2) and assignment.
