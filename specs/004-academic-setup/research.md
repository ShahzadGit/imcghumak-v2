# Research: 004 Academic Setup

**Date**: 2026-11-29 | **Spec**: [spec.md](./spec.md) | **Plan**: [plan.md](./plan.md)

Every field name below was checked against `prisma/schema.prisma` on branch `004-academic-setup` (commit a7de48f).

## Facts found in the codebase (affect the design)

| # | Fact | Where | Impact |
|---|------|-------|--------|
| F1 | `middleware.ts` maps `/dashboard/admin` to `["ADMIN"]` only. STAFF cannot open any admin page, even though `admissions/applications/actions.ts` already allows STAFF. | `middleware.ts:39-45` | New screens need a route that STAFF can reach (D7). |
| F2 | `StudentEnrollment.rollNumber` is unique only per session (`@@unique([rollNumber, sessionId])`). `Student` has no roll number. | schema | Roll-number identity must move (D1). |
| F3 | `AssignedCourse` has `@@unique([facultyId, courseId, sectionId, sessionId])`. That blocks reassigning X → Y → X back, and does not stop two ACTIVE teachers on one course-section. | schema | Replace with an "active key" (D2). |
| F4 | `TimetableEntry` stores its own copy of `facultyId`/`courseId`/`sectionId` with free-text `startTime`/`endTime`/`roomNo`. No code reads or writes it (grep finds none). | schema, `app/`, `lib/` | Safe to reshape (D3, D5). |
| F5 | `MonthlyAttendance` references `assignedCourseId` + `enrollmentId`. `Result` references `enrollmentId`. | schema | Keep `AssignedCourse` as the per-section history row, and never delete enrollments (D2, D5). |
| F6 | Approval (`approveApplication`, `bulkApprove`) only changes status and writes `ApplicationStatusHistory`. It cannot adjust electives. `ApplicationCourseSelection` holds the requested courses (compulsory + electives, `isCompulsory`). | `admissions/applications/actions.ts:855` | FR-017 needs an approved-combination marker (D8). |
| F7 | `AdmissionWindow` has `sessionId` but no program level. The class is derived from `courseSelections → course.programLevel`. | schema, memory note | Enrollment level comes from the approved courses' level (D8). |
| F8 | Merit = best `AcademicRecord` percentage (`marksObtained / totalMarks`), already computed in `admissions/merit/actions.ts`. | `merit/actions.ts:115-200` | Pull out a shared `lib/merit.ts` helper and reuse it for roll-number ordering. |
| F9 | Tests are Vitest integration tests against the `DATABASE_URL` sample database, with `auth()` mocked (`__tests__/helpers/auth.ts`) and tagged fixtures (`factories.ts`). Files run one at a time. | `vitest.config.ts`, `__tests__/` | Same pattern here. The clash engine is pure, so it gets plain unit tests. |
| F10 | `tsconfig` includes `specs/**/*.ts`, so contract files must compile. | memory note | Contracts use `export type` only and are type-checked. |
| F11 | `Day` enum = MONDAY…SATURDAY. `AssignmentStatus` = ACTIVE/INACTIVE/TRANSFERRED. `RegistrationStatus` = ACTIVE/DROPPED/COMPLETED. | schema | Reuse them, no new values needed. |

## Decisions

### D1. Roll-number identity, counter and formats (FR-025–FR-032)

**Decision**
- The current roll number lives on **`Student.rollNumber String? @unique`**. It is permanent and globally unique, and it carries forward to every later enrollment automatically.
- Every number ever issued is a row in **`RollNumberRecord`** (`rollNumber @unique`, studentId, admissionYear, programId, disciplineId, serial, issuedAt, retiredAt, retireReason). Retired numbers stay in the table, so the unique index guarantees a number is **never reissued** (FR-027).
- `StudentEnrollment.rollNumber` stays as a **per-session copy** (the number the student held that session), filled when the number is issued and when a later enrollment is created. Its `@@unique([rollNumber, sessionId])` is kept and never conflicts, because it is a subset of global uniqueness.
- **Counter**: `RollNumberCounter` with `@@unique([admissionYear, programId, disciplineId])` and `lastSerial`. Serials are allocated inside an interactive `prisma.$transaction` with `upsert({ update: { lastSerial: { increment: n } } })`. Postgres row-locks the counter row until commit, so two runs on the same scope are serialised, and the returned `lastSerial` gives the block `[last-n+1 … last]`. If two runs create the counter at the same moment, the loser gets a P2002 error and retries once. The `RollNumberRecord.rollNumber` unique index is a final backstop: P2002 there aborts the transaction with "Roll number collision, retry".
- **Admission year** = start year of the session of the student's first enrollment. It is stored on `RollNumberRecord.admissionYear` and reused when reissuing after a discipline change (clarification Q3: original year).
- **Format**: `RollNumberFormat` (programId @unique, `tokens Json` = ordered array of `"YY" | "PROGRAM" | "DISCIPLINE" | "SERIAL"`, `separator String @default("")`, `serialWidth Int @default(3)`, `startSerial Int @default(1)`). No row means the default `["YY","DISCIPLINE","SERIAL"]`.
- **Duplicate-proof check** (pure function `validateFormat(format, allFormats, disciplineCodesByProgram)`):
  1. `SERIAL`, `YY` and `DISCIPLINE` are required. The counter scope is year + program + discipline, and leaving out any of these lets two scopes produce the same string.
  2. If `PROGRAM` is missing, the format is refused when any other program whose format also lacks `PROGRAM` shares a discipline code with this program (e.g. ADP and BS both use `CS`). The error names the program and the code (US4-AS4).
  3. Each token appears at most once, and `serialWidth` is between 2 and 6.
  The rule is conservative, and the database unique index backstops anything it misses.

**Rationale**: The roll number belongs to the person, not the session, so `Student` is the natural home. A record table makes "never reissued" a database guarantee instead of something code has to remember. Row-locked counters are the simplest correct way to serialise allocation in Postgres without advisory locks or SERIALIZABLE transactions.

**Alternatives rejected**:
- Roll number only on `StudentEnrollment`: uniqueness is only per session, and every promotion has to copy it.
- Postgres sequences per scope: there are too many dynamic scopes, and creating them needs DDL.
- `SELECT max(serial)+1`: races under two concurrent runs.
- SERIALIZABLE isolation: retry storms, and Prisma support is clumsy.

### D2. Teacher assignment and combined classes (FR-040–FR-045)

**Decision**
- New **`ClassGroup`** = the teaching and scheduling unit: one course, one session, one or more sections. Every course-section that is taught gets exactly one group. A normal class is a group with one section. A combined class (`isCombined = true`) has two or more sections.
- **`ClassGroupSection`** (classGroupId, sectionId, plus copies of courseId and sessionId) with `@@unique([courseId, sectionId, sessionId])`. A course-section can belong to only one group in a session.
- **`AssignedCourse` stays** as the per-section teacher history row. Attendance (`MonthlyAttendance.assignedCourseId`) keeps working. Add `classGroupId Int?` and **`activeKey String? @unique`**. Set `activeKey = "{courseId}:{sectionId}:{sessionId}"` while ACTIVE and `null` otherwise. Postgres allows many NULLs in a unique index, so the database enforces **at most one ACTIVE teacher per course-section** (FR-041) without a partial index, which Prisma cannot model.
- Drop `@@unique([facultyId, courseId, sectionId, sessionId])` (F3) and replace it with `@@index([facultyId, sessionId])`.
- **Reassign** (one transaction): every ACTIVE row for each member section of the group → `status TRANSFERRED`, `unassignedAt now`, `activeKey null`. Then create new ACTIVE rows for the new teacher. Write an audit row.
- **Who is in a group** (never stored, always derived): for a compulsory course (`Course.isCompulsory`), every ACTIVE enrollment in the member sections. For an elective, those with an ACTIVE `RegisteredCourse` for that course. Elective and discipline changes therefore update group membership automatically (FR-033).
- A combined group's sections must share `Course.programLevelId` (true by construction, since a course belongs to one level) and may span disciplines (FR-043).
- **Teacher load** = sum over ACTIVE assignments of `Course.weeklyPeriods`. A combined group counts once. The figure is shown both as scheduled (from DRAFT entries) and planned (from targets).

**Alternatives rejected**:
- Teacher stored on `ClassGroup`: attendance needs a per-section row, and the history would be duplicated.
- One `AssignedCourse` row for many sections: breaks `MonthlyAttendance` and the `sectionId` foreign key.
- Partial unique index written in raw SQL: Prisma migrate sees it as drift and tries to drop it.

### D3. Timetable model: shifts, periods, rooms, publishing (FR-050–FR-062)

**Decision**
- `PeriodSet` (name @unique, `days Day[]`, isActive) → `Period` (periodSetId, `sortOrder`, label, `startMinute Int`, `endMinute Int`, isBreak, `@@unique([periodSetId, sortOrder])`). Minutes since midnight make overlap tests simple integer comparisons. The UI shows "HH:mm".
- `Shift` (name @unique, isActive) → `ShiftSchedule` (shiftId, sessionId, periodSetId, `@@unique([shiftId, sessionId])`). This links each shift to one period set per session (FR-051).
- `Program.defaultShiftId Int?` and `Section.shiftId Int?`. A section's period set = its own shift's schedule for the session, else its program's default shift's schedule. If neither exists, the "No shift" edge case applies.
- `RoomType` (name @unique, isActive; seeded with Classroom, Lab, Hall) and `Room` (name, building, floor?, roomTypeId, capacity?, isActive, `@@unique([building, name])`). A room used by entries can only be deactivated, not deleted (FR-052).
- `Course` gets `weeklyPeriods Int?` and `needsConsecutivePeriods Boolean @default(false)` (FR-057). This is smaller than a separate target table, because `Course` is already bound to one level.
- **`TimetableEntry` reshaped**: `classGroupId`, `sessionId`, `day Day`, `periodId` (a period in the set of the group's first section), copied `startMinute`/`endMinute`, `roomId`, `status TimetableEntryStatus (DRAFT | PUBLISHED)`, `updatedById`. Unique `@@unique([classGroupId, day, startMinute, status])`. Index `[sessionId, day, status]`. The teacher is **not stored**; it is resolved from the group's ACTIVE `AssignedCourse` (FR-054).
- **Publish model (two row sets)**: DRAFT rows are the complete working copy, and PUBLISHED rows are the snapshot. **The publish unit is the class group.** Publishing section S copies DRAFT → PUBLISHED, in one transaction, for every group that includes S. For combined groups this also publishes the change for the other member sections, and the user is warned first with the list. "Unpublished changes" for a section = the difference between DRAFT and PUBLISHED for its groups. **Discard** copies PUBLISHED → DRAFT for those groups. "My timetable" reads only PUBLISHED rows (FR-060–FR-062).
- **Combined class across different period sets**: on save, every member section's period set must have a non-break period with exactly the entry's `[startMinute, endMinute]`. Otherwise the save is refused.
- `AcademicSettings` single row (id = 1): `maxTeacherPeriodsPerWeek` (30), `maxTeacherPeriodsPerDay` (6).

**Alternatives rejected**:
- Separate `PublishedTimetable` snapshot tables: they double the schema for the same shape.
- `isPublished` flag on a single row: cannot hold "published version + pending edit" for the same slot.
- Whole-session versions: rejected by clarification Q2 (publish per section).

### D4. Clash engine (FR-055, FR-056, FR-059, SC-005, SC-006)

**Decision**: a pure TypeScript module `lib/timetable/clash-engine.ts` with no Prisma and no React, shared by client and server.

```ts
type SlotEntry = { key: string; groupId: number; isCombined: boolean; isCompulsory: boolean;
  day: Day; start: number; end: number; teacherId: string | null; roomId: number | null;
  sectionIds: number[]; studentIds: string[] };
checkClashes(candidates: SlotEntry[], context: SlotEntry[], opts): { clashes: Clash[]; warnings: Warning[] }
```

- **Algorithm**: group by day, sort by `start`, and sweep to find overlapping pairs (`a.start < b.end && b.start < a.end`). For each overlapping pair from different groups:
  - **teacher** clash: same `teacherId`;
  - **room** clash: same `roomId`;
  - **section** clash: shared section where either group is compulsory;
  - **student** clash: the student sets intersect, reported with a count (elective pairs that share no student are allowed, as in US7-AS4).
  - Entries of the same group never clash with each other, which is the combined-class exemption.
- **Warnings**: weekly count against `weeklyPeriods`; teacher daily count against the limit; `needsConsecutivePeriods` courses whose same-day entries are not adjacent; room capacity below group size; inactive room; no teacher; teacher whose user is deactivated (`TEACHER_INACTIVE`, FR-045).
- **Cost**: about 60 sections × 40 slots ≈ 2,400 entries per session. The sweep is O(E log E), and student intersection runs only on overlapping pairs with set lookups. Measured target: under 50 ms for 2,500 entries in a Vitest benchmark test, well inside SC-006 (1 s).
- **Live in the UI**: the section page loads a `TimetableContext` once: every DRAFT entry in the session in slim form (teacher, room, sections, times) plus `studentIds` only for groups that share a student with this section's groups. The engine runs in the browser on every drop or edit, with no round-trip.
- **On save and publish**: the server rebuilds the context inside the same interactive transaction, re-runs the engine, and refuses on any hard clash. Publish checks the **mixed state**: PUBLISHED rows of other groups together with the DRAFT rows being published. Concurrent edits are caught by `updatedAt` optimistic checks per section; a stale save is refused with the current clashes (edge case "two users editing").
- **Re-check triggers** (FR-059): reassignment, period time change, room deactivation, elective or discipline change. Each re-runs the engine for the affected session and stores nothing. Clashes are always computed live, so there is never a stale "clash flag".

**Alternatives rejected**:
- Database exclusion constraints (`btree_gist`): cannot express the student and combined-class rules, and need an extension.
- A server-only check on each drop: about 300 ms round-trip per move, and worse UX.

### D5. Migration of existing tables, backfill and rollback (item 5)

**Decision**: one Prisma migration per phase, each additive or reshaping only its own tables, with a hand-written rollback script at `prisma/rollbacks/<migration_name>.down.sql`. Before every migration on a shared database: `pg_dump` backup, then preflight counts (`SELECT count(*)` for each affected table) recorded in the PR.

| Phase | Migration | Backfill | Rollback |
|-------|-----------|----------|----------|
| P0 | `004_p0_enrollment_audit`: `ApplicationCourseSelection.isRequested Boolean @default(true)`, `isApproved Boolean @default(false)`; `AuditLog` table | Set `isApproved = true` on every selection of an APPROVED application | Drop the columns and `audit_logs` |
| P1 | `004_p1_roll_numbers`: `Student.rollNumber @unique`, `RollNumberRecord`, `RollNumberCounter`, `RollNumberFormat`, `SectioningLock`, `PendingPlacement`; `Section.name` becomes globally `@unique` (preflight lists duplicate names and stops if any exist) | For each student whose latest enrollment has a roll number that is unique across students, copy it to `Student.rollNumber` and create a `RollNumberRecord` with `isLegacy = true` and a null scope. Legacy numbers (e.g. seed "2025-001") are kept and never renumbered. Collisions are listed and left null for manual fixing. | Drop the new tables and the column |
| P2 | `004_p2_class_groups`: `ClassGroup`, `ClassGroupSection`, `AssignedCourse.classGroupId`/`activeKey`, drop the old unique, add `AcademicSettings` | One single-section group per existing `(courseId, sectionId, sessionId)` assignment. Newest ACTIVE row gets `activeKey`; any other ACTIVE duplicates → INACTIVE (listed in the migration report). | Restore the old unique only after removing duplicates (script included), then drop the columns and tables |
| P3 | `004_p3_timetable`: `PeriodSet`, `Period`, `Shift`, `ShiftSchedule`, `RoomType`, `Room`, `Program.defaultShiftId`, `Section.shiftId`, `Course.weeklyPeriods`/`needsConsecutivePeriods`, new `TimetableEntryStatus`; **rename the old `timetable_entries` to `timetable_entries_legacy`** and create the new table | None expected (F4: no writer). If the legacy table has rows, they are kept untouched for manual re-entry. Seed RoomTypes. | Drop the new table and rename the legacy one back |

`prisma/seed.ts` is updated per phase: one period set, Morning and Evening shifts, 3 rooms, the default HSSC format, and a small enrolled and sectioned cohort so quickstart steps work.

### D6. Audit trail (FR-070)

**Decision**: a generic `AuditLog` table (id, actorId → User, `action String`, `entityType String`, `entityId String`, `sessionId Int?`, `details Json`, `reason String?`, createdAt; indexes `[entityType, entityId]`, `[actorId]`, `[createdAt]`). Action names are TS constants in `lib/audit.ts` (e.g. `ENROLLMENT_CONFIRMED`, `ROLL_NUMBER_ISSUED`, `TIMETABLE_PUBLISHED`), so adding one needs no migration. `writeAudit(tx, …)` is always called inside the same transaction as the change. `ApplicationStatusHistory` stays as it is for 002 approval history; elective adjustments at approval go to both tables.

**Alternatives rejected**: one history table per entity (too many tables, Rule of Three already exceeded); Postgres triggers (no actor context, hidden behaviour).

### D7. Routes and permission matrix (FR-001–FR-003)

**Decision**
- **Routes**: new screens live under `/dashboard/admin/academic-setup/*`. `middleware.ts` gets more-specific entries, `"/dashboard/admin/academic-setup": ["ADMIN","STAFF"]` and `"/dashboard/admin/admissions/applications": ["ADMIN","STAFF"]` (needed for FR-017 approval by Staff), and `getDashboardRoute` changes to **longest-prefix match**. Admin-only pages inside (`faculty-assignment`, `roll-number-formats`) also guard in the page server component (redirect) and in every action.
- **Single source of truth**: `lib/academic-setup/permissions.ts`:

| Action key | ADMIN | STAFF |
|---|:-:|:-:|
| `enrollment.confirm`, `enrollment.list` | ✓ | ✓ |
| `enrollment.reverse` (FR-016) | ✓ | ✗ |
| `application.approveWithElectives` (FR-017) | ✓ | ✓ |
| `sectioning.manage`, `sectioning.lock`, `pending.manage` | ✓ | ✓ |
| `rollNumber.generate`, `student.changeDiscipline`, `student.changeElectives` | ✓ | ✓ |
| `rollNumberFormat.view` | ✓ | ✓ |
| `rollNumberFormat.edit` | ✓ | ✗ |
| `assignment.view` | ✓ | ✓ (read-only, needed for timetable) |
| `assignment.edit`, `combinedClass.manage`, `settings.edit` | ✓ | ✗ |
| `periods.manage`, `shifts.manage`, `rooms.manage`, `roomTypes.manage`, `courseTargets.edit` | ✓ | ✓ |
| `timetable.edit`, `timetable.publish`, `timetable.view`, `timetable.print` | ✓ | ✓ |
| `myTimetable.view` | FACULTY (own), STUDENT (ENROLLED, own) | – |

- `requirePermission(action)` returns `{ userId, role }` or an `ActionResult` error ("Forbidden: …"). It is called first in every server action. `can(role, action)` hides UI controls. The same function serves both, which satisfies Article VI 6.3/6.8.

**Alternative rejected**: a `/dashboard/staff/academic-setup` copy of the pages, which would duplicate every page.

### D8. Approval fixes electives, then enrollment (FR-010–FR-018)

**Decision**
- `approveApplication` / `bulkApprove` accept an optional `electiveCourseIds` (single approve only; bulk approves exactly what was requested). Validation: the courses are active, belong to the application's discipline and level, and the count is within `ProgramDiscipline.minElectives`–`maxElectives`. In the same transaction: requested rows not kept → `isApproved = false`; kept and added rows → `isApproved = true` (added rows get `isRequested = false`); compulsory rows → `isApproved = true`. Audit `APPLICATION_ELECTIVES_APPROVED`.
- The student portal (`my-applications`) shows the approved combination when the status is APPROVED.
- **Confirm enrollment** (per student, one transaction each, results collected for bulk, FR-015):
  1. Pick the application (a choice is required if the student has more than one APPROVED application, FR-014).
  2. Session = `admissionWindow.sessionId`.
  3. Level = the single `course.programLevelId` across the approved selections; mixed levels are an error.
  4. Discipline = `admissionWindow.disciplineId`.
  5. Create the `StudentEnrollment` (unique `[studentId, sessionId]` gives FR-013), create `RegisteredCourse` for the discipline's **current** compulsory courses at that level plus every `isApproved` elective selection whose course is active (inactive ones, and compulsory courses that differ from the application snapshot, are returned as warnings; FR-012), set `Student.status = ENROLLED`, and write the audit row.
- **Reverse** (ADMIN): allowed only if the enrollment has no `sectionId`, the student has no `rollNumber`, and there are no attendance or results rows. Deletes the RegisteredCourses and the enrollment, and restores `Student.status = ADMITTED`.

### D9. Period-wise master grid, placements and the Schedule menu (2026-12-01; FR-053, FR-053a, FR-058, FR-060, FR-062, FR-063)

**Context**: the college builds timetables period-wise. A theory course runs in the same period, room and teacher every working day; only practicals (separate courses, 1–2 periods a week) are tied to days. The P3 editor (one section, days × periods, one cell per entry) and the week-grid views did not match this.

**Decision**:
- **No schema change.** Storage stays one `TimetableEntry` row per day (DRAFT/PUBLISHED). A **placement** is derived: the entries of one class group with the same `periodId` and `roomId` in one state, with their days as a set. `lib/timetable/placements.ts` (pure) gives `toPlacements(entries)` and `expandPlacement(p, days)`. The clash engine, publish/discard, re-check triggers and attendance (003) are unchanged.
- **Editor = master grid** per (session, program level, shift): rows are the sections that resolve to that shift (`sectionPeriodSet`), columns are the shift's periods. A cell holds 0..n placements (electives on the same days, or theory and practical on different days). Placing opens a small dialog: course (the section's placeable groups), room (required), days (chips; all days preselected; when the course's `weeklyPeriods` is below the day count, nothing is preselected and the dialog asks for N days). Moving a placement moves all its days and its room; drag a placement chip to another period in the same row, or keyboard pick → arrows → Enter.
- **Save** stores the whole grid: `saveMasterGrid` expands placements to per-day rows for every group of the grid's sections and reuses the P3 transaction (session lock → version over all the grid's groups → period, break and room checks → combined member coverage → engine → DRAFT diff → audit). Clashes are aggregated per placement with the days involved (`groupClashesByPlacement`).
- **Publish** takes `sectionIds` ("Publish all" = every grid section with unpublished changes). Each section goes through the P3 rules (combined acknowledgement, mixed-state check); clash-free sections are published, those with clashes are returned as refused. All in one transaction under the session lock.
- **Views are period grids** (`lib/timetable/period-grid.ts`, pure), replacing the week-grid for the section, teacher, room, print and My-timetable views:
  - columns: the periods of one period set; if a teacher or room spans period sets, the distinct clock ranges sorted by start, labelled by time;
  - rows: section view = one row (the section); teacher view = one row per section the teacher teaches (combined classes are their own row listing their sections); room view = one row per section/class using the room;
  - cell items: course, teacher, room, plus `days` only when the placement does not cover every day of its period set (e.g. "Tue, Thu"; contiguous runs as "Mon–Thu");
  - totals: periods per week per course in each row, the row total and the grand total (teacher view).
- **Student My timetable** shows the section's whole timetable (all its groups: compulsory, every elective, practicals); the elective filter is dropped. Students still only reach their own section.
- **Today's classes** (dashboards) keep filtering the per-day rows by today.
- **Schedule menu**: pages move from `admin/academic-setup/{periods,rooms,timetable}` to `admin/schedule/{periods,rooms,timetable}` with `schedule/layout.tsx` tabs. Old URLs `redirect()` to the new ones. Middleware gives STAFF the `/dashboard/admin/schedule` prefix; permission keys are unchanged. Admin nav "Schedule" points to `/dashboard/admin/schedule` (it redirects to the timetable); STAFF nav gains it too.

**Alternatives considered**:
- A `days DayName[]` column on `TimetableEntry` (one row per placement): fewer rows, but changes the engine, publish, the re-check and the attendance join, and needs a migration. Rejected.
- Keep a per-section editor with a "repeat every day" toggle: smaller change, but it hides cross-section teacher clashes in a period and doesn't match how staff work. Rejected.
- Per-grid all-or-nothing publish: one clash would block every section. Rejected (user decision).

## Out of scope (confirmed)

Promotion (005), automatic timetable generation, holidays, fees, notifications.

## Open items

None blocking. Two to confirm during implementation:
1. The `pg_dump` and preflight counts on the shared sample database before the P1–P3 migrations.
2. Whether "Hall" rooms need a capacity by default (assumed optional).
