---
description: "Task list for 004-academic-setup"
---

# Tasks: Academic Setup

**Input**: design documents in `specs/004-academic-setup/`: plan.md, spec.md, research.md (D1–D8), data-model.md, contracts/, quickstart.md
**ADRs**: [0001](../../history/adr/0001-roll-number-identity-and-counter.md) · [0002](../../history/adr/0002-class-group-assignment-and-timetable-model.md) · [0003](../../history/adr/0003-timetable-publish-and-clash-enforcement.md)
**Tests**: requested (plan.md testing strategy, constitution Art. II). Write the tests marked 🧪 first and confirm they fail before implementing.

## Format: `- [ ] T### [P?] [US#?] Description (FR-###) — path`

- **[P]**: can run in parallel (different files, no dependency on an unfinished task).
- **[US#]**: the user story from spec.md. Setup, Foundation and Polish tasks have no story label.
- **Before writing any Prisma query, check every field name against `prisma/schema.prisma`** (standing rule).
- **Delivery**: each phase (P0–P3) is one PR, `feat(academic-setup): P# …`. It ends with its quickstart.md checks and a `/code-review-and-improve` pass before the commit. The PR body links spec.md and the task IDs it closes (Art. 10.2). No Claude co-author lines.
- **Forms**: every form validates on the client with the same Zod schema as its server action, via `zodResolver` (Art. 6.2).
- **Screen readers**: each phase's closing task includes an NVDA pass over that phase's critical flow (Art. 7.8).

**Every migration task** has the same steps:
1. Run `pg_dump` of the shared database, and record preflight `SELECT count(*)` for the affected tables in the PR.
2. Edit `prisma/schema.prisma`, then run `npx prisma migrate dev --name 004_p#_…`.
3. Add the backfill SQL to the migration.
4. Write a hand-written `prisma/rollbacks/<migration>.down.sql`, tested on a database copy.
5. Run `npx prisma generate`.

---

## Phase 1: Setup (shared)

**Purpose**: folders, test fixtures and shared pure helpers.
**Skills**: `/prisma-expert` (fixtures)

- [X] T001 Create the folders `lib/academic-setup/`, `lib/timetable/`, `prisma/rollbacks/`, `__tests__/unit/`, `components/timetable/` and `app/(dashboard)/dashboard/admin/academic-setup/` (each with a `.gitkeep` where empty)
- [X] T002 [P] Confirm `vitest.config.*` `include: ["__tests__/**/*.test.ts"]` also picks up `__tests__/unit/**`. Add an `npm run test:unit` script (`vitest run __tests__/unit`) in `package.json`
- [X] T003 [P] Extend `__tests__/helpers/factories.ts` with tagged fixture builders and cleanup:
  - `makeIntake({ program, level, discipline, session, students, electiveMix })`
  - `makeApprovedApplication(student, window, electives)`
  - `makeSection(name, level, discipline)`

  Builders for class groups, period sets and rooms are added in T074.

---

## Phase 2: Foundation (blocks every phase)

**Purpose**: permissions, route access, shared merit, academic-setup shell. This must be done before P0. (The audit log moves to P0, where its migration is.)
**Skills**: `/nextjs-api-generator` (guard helpers), `/code-review-and-improve` before the commit

### Tests first 🧪

- [X] T004 [P] 🧪 Unit test for the permission matrix: every action key × ADMIN/STAFF/FACULTY/STUDENT/PARENT against the research.md D7 table. ADMIN-only keys: `enrollment.reverse`, `rollNumberFormat.edit`, `assignment.edit`, `combinedClass.manage`, `settings.edit` (FR-001, FR-002) — `__tests__/unit/permissions.test.ts`
- [X] T005 [P] 🧪 Unit test for middleware route resolution with longest-prefix matching:
  - STAFF is allowed on `/dashboard/admin/academic-setup/*` and `/dashboard/admin/admissions/applications*`.
  - STAFF is still denied on `/dashboard/admin` and `/dashboard/admin/academic/*`.
  - ADMIN is allowed everywhere.

  (FR-002, FR-003) — `__tests__/unit/route-access.test.ts`
- [X] T006 [P] 🧪 Unit test for `bestPercentage(records)` (null when no records; highest percentage wins) — `__tests__/unit/merit.test.ts`

### Implementation

- [X] T007 [P] Implement `lib/academic-setup/permissions.ts`:
  - `PERMISSIONS` matrix (typed `PermissionKey` union).
  - `can(role, key)`.
  - `requirePermission(key)`: calls `auth()`, returns `{ userId, role }`, or `{ success:false, error, code: "UNAUTHORIZED" | "FORBIDDEN" }`.

  (FR-001–FR-003, D7)
- [X] T008 [P] Add `ActionResult`, `ErrorCode` and `BulkResult` types (copied from `specs/004-academic-setup/contracts/common.ts`) to `lib/academic-setup/types.ts`
- [X] T009 Refactor `middleware.ts`:
  - Move route resolution into an exported pure `resolveAllowedRoles(path)` with longest-prefix matching.
  - Add `"/dashboard/admin/academic-setup": ["ADMIN","STAFF"]` and `"/dashboard/admin/admissions/applications": ["ADMIN","STAFF"]`.

  Make T005 pass (FR-002, D7)
- [X] T010 Check `app/(dashboard)/dashboard/admin/admissions/layout.tsx` and any admin layout for ADMIN-only redirects. Let STAFF through only for `applications`, and keep the other admissions pages ADMIN-only (D7)
- [X] T011 [P] Move the best-AcademicRecord logic out of `app/(dashboard)/dashboard/admin/admissions/merit/actions.ts` (around lines 115–195) into `lib/merit.ts` `bestPercentage()`, and make the merit action call it. Make T006 pass. `__tests__/actions/merit-list.test.ts` must stay green
- [X] T012 [P] Add an "Academic Setup" group (ADMIN and STAFF; ADMIN-only items hidden for STAFF via `can()`) and "My timetable" placeholders (FACULTY, STUDENT, shown only from P3) to `lib/dashboard-navigation.ts`
- [X] T013 Create `app/(dashboard)/dashboard/admin/academic-setup/layout.tsx`:
  - A server component with tab navigation (Enrollment, Sectioning, Roll numbers, Formats, Faculty assignment, Periods, Rooms, Timetable).
  - It hides tabs using `can()` and redirects roles other than ADMIN and STAFF.

**Checkpoint**: `npm test` is green, and STAFF can open `/dashboard/admin/academic-setup` (an empty tab shell).

---

## Phase 3: P0 Enrollment — User Story 1 (Priority: P1) 🎯 MVP

**Goal**: approval fixes the elective combination, and Admin/Staff then confirm enrollment, singly or in bulk, into the window's session.
**Independent test**: quickstart.md P0 steps 1–7.
**Skills**:
- `/prisma-expert`: migration, enrollment transaction
- `/nextjs-api-generator`: actions
- `/nextjs-form-builder`: electives editor, reverse dialog
- `/nextjs-component-generator` + `/accessibility-compliance`: enrollment table
- `/code-review-and-improve`: before the commit

### Migration

- [X] T014 [US1] Add the `AuditLog` model (data-model.md P0) to `prisma/schema.prisma`, so the P0 migration below creates it (FR-070, D6)

- [X] T015 [US1] Migration `004_p0_enrollment_audit`:
  - Add `ApplicationCourseSelection.isRequested Boolean @default(true)` and `isApproved Boolean @default(false)`.
  - Create the `AuditLog` table (from the model added just above).
  - Backfill: `isApproved = true` for every selection of an APPROVED application.
  - Rollback drops both columns and `audit_logs`.

  (FR-017, FR-070, D5) — `prisma/schema.prisma`, `prisma/migrations/*_004_p0_enrollment_audit/`, `prisma/rollbacks/004_p0_enrollment_audit.down.sql`

- [X] T016 [US1] Implement `lib/audit.ts`:
  - `AUDIT_ACTIONS` constants: ENROLLMENT_CONFIRMED, ENROLLMENT_REVERSED, APPLICATION_ELECTIVES_APPROVED, SECTION_ASSIGNED, STUDENT_MOVED, INTAKE_LOCKED, PENDING_MARKED, PENDING_RESOLVED, ROLL_NUMBER_ISSUED, ROLL_NUMBER_REISSUED, ROLL_NUMBER_FORMAT_CHANGED, DISCIPLINE_CHANGED, ELECTIVES_CHANGED, ASSIGNMENT_CHANGED, COMBINED_CLASS_CHANGED, TIMETABLE_ENTRY_CREATED, TIMETABLE_ENTRY_UPDATED, TIMETABLE_ENTRY_DELETED, TIMETABLE_PUBLISHED, TIMETABLE_DISCARDED.
  - `writeAudit(tx, { actorId, action, entityType, entityId, sessionId?, details?, reason? })`.

  (FR-070, D6)

### Tests first 🧪

- [X] T017 [P] [US1] 🧪 **002 regression plus electives**. Extend the 002 approval tests:
  - Existing approve, reject, bulk approve and reprocess cases are unchanged.
  - Approve without `electiveCourseIds` sets `isApproved` on the requested rows.
  - Approve with an adjusted set: rows that were dropped get `isApproved=false`; added rows get `isRequested=false` and `isApproved=true`.
  - A count outside `minElectives`/`maxElectives` returns VALIDATION.
  - STAFF is allowed.
  - Audit `APPLICATION_ELECTIVES_APPROVED` is written.

  (FR-017) — `__tests__/actions/admin-applications.test.ts`
- [X] T018 [P] [US1] 🧪 Enrollment action tests:
  - Listing excludes enrolled students and offers a choice when a student has more than one approved application.
  - Confirm creates the enrollment in `admissionWindow.sessionId` with the level from the courses and the window's discipline, creates RegisteredCourse rows for the discipline's **current** compulsory courses at that level plus exactly the approved electives (a compulsory course added after the application is included, with a warning), and sets status ENROLLED.
  - A second confirm returns CONFLICT.
  - In a bulk confirm, failures don't roll back other students.
  - Inactive courses give PRECONDITION, unless `skipInactiveCourses` is set (then a warning).
  - Reverse: FORBIDDEN for STAFF; PRECONDITION once there is a section, roll number, attendance or results; for ADMIN it restores ADMITTED.
  - Guards: unauthenticated or FACULTY get UNAUTHORIZED or FORBIDDEN.

  (FR-010–FR-016, FR-018) — `__tests__/actions/enrollment.test.ts`

### Implementation

- [X] T019 [P] [US1] Zod schemas: `approveWithElectivesSchema` (optional `electiveCourseIds` int[]) in `lib/validations/admin-applications.ts`; `listEnrollableSchema` (pageSize ≤ 200), `confirmEnrollmentSchema` (1..200 items) and `reverseEnrollmentSchema` (reason min 3) in `lib/validations/enrollment.ts`
- [X] T020 [P] [US1] `lib/academic-setup/electives.ts`: `validateElectiveSelection(tx, { disciplineId, programLevelId, courseIds })`. It checks courses are active, belong to that discipline and level, are not compulsory, and that the count is within `ProgramDiscipline` min/max. It returns course rows or a VALIDATION error. This is reused by T047 and T048 (FR-017, FR-031, FR-033)
- [X] T021 [US1] Extend `approveApplication` in `app/(dashboard)/dashboard/admin/admissions/applications/actions.ts` (around line 855):
  - Accept the optional `electiveCourseIds`.
  - In the existing transaction, set `isApproved`/`isRequested` per D8 and write `writeAudit(APPLICATION_ELECTIVES_APPROVED)` next to `ApplicationStatusHistory`.
  - Replace `verifyAdminAccess` with `requirePermission("application.approveWithElectives")`, keeping the same ADMIN/STAFF behaviour.
  - Make `bulkApprove` set `isApproved=true` on the requested rows.

  (FR-017, Risk 1)
- [X] T022 [US1] Add an approved-electives editor to the application detail approve dialog: preselected requested electives, checkboxes limited to the discipline and level, and a live min/max counter (FR-017) — `app/(dashboard)/dashboard/admin/admissions/applications/[id]/` (the existing approve dialog component)
- [X] T023 [P] [US1] Show "Approved subjects" (approved electives) for APPROVED applications on the student portal. Extend `getMyApplications` to return `approvedElectives` (FR-017) — `app/(dashboard)/dashboard/student/admissions/my-applications/page.tsx` and its actions file
- [X] T024 [US1] `lib/academic-setup/enrollment.ts`, following D8 steps 1–5:
  - `confirmOne(tx, { studentId, applicationId, actorId, skipInactiveCourses })` creates the StudentEnrollment and the RegisteredCourses (current compulsory courses for the discipline and level, plus the approved electives; differences from the application snapshot returned as warnings), sets status ENROLLED, and writes the audit row (FR-012, FR-018).
  - `reverseOne(tx, { enrollmentId, actorId, reason })`.
- [X] T025 [US1] Server actions `listEnrollableApplicants`, `confirmEnrollment` (one `prisma.$transaction` per item, results collected into `BulkResult`) and `reverseEnrollment`, each calling `requirePermission` first and `revalidatePath` after (FR-010–FR-016) — `app/(dashboard)/dashboard/admin/academic-setup/enrollment/actions.ts`
- [X] T026 [US1] Enrollment page:
  - Server `page.tsx` with filters for session, program, level, discipline and search.
  - `EnrollmentClient.tsx`: selectable table, application picker for multi-approval students, confirm button with a per-item result summary, and a reverse action shown only when `can(role,"enrollment.reverse")` (a dialog with a required reason).
  - Accessible table, keyboard selection, `aria-live` result summary.

  (FR-010, FR-011, FR-014–FR-016) — `app/(dashboard)/dashboard/admin/academic-setup/enrollment/`
- [X] T027 [US1] Seed: one approved, unenrolled HSSC-I ICS cohort with a mix of electives (`prisma/seed.ts`)
- [X] T028 [US1] _(done 2026-11-30: 217/217 tests, tsc clean, lint clean on changed files, `next build --no-lint` OK; manual P0 check by user as ADMIN (bulk enroll); Staff path and NVDA pass marked done by user without a separate manual run)_ Run `npm test`, `npx tsc --noEmit` and `npm run lint`. Work through quickstart.md P0 steps 1–7, plus an NVDA screen-reader pass of approve-with-electives and enrollment confirm. Run `/code-review-and-improve` on the changed files. Commit P0

**Checkpoint**: P0 can ship on its own. Admissions 002 is unchanged except for the electives editor.

---

## Phase 4: P1 Sectioning, pending list, roll numbers, formats — User Stories 2, 3, 4

**Goal**: sectioning by elective combination with a pending list; permanent, never-reissued roll numbers in a per-program format; discipline and elective changes.
**Independent test**: quickstart.md P1 steps 1–12.
**Skills**:
- `/prisma-expert`: migration, counter upsert/locking, backfill
- `/nextjs-api-generator`: actions
- `/nextjs-form-builder`: format editor, pending and change-discipline dialogs
- `/nextjs-component-generator` + `/accessibility-compliance`: sectioning board
- `/code-review-and-improve`: before the commit

### Migration (shared by US2–US4)

- [X] T029 [US2] Preflight script that lists duplicate `Section.name` values and roll-number collisions across students, and exits non-zero if there are any. With `--fix-section-names` (run only after reviewing the report), it renames each duplicate to `{DISCIPLINECODE}-{name}`, adding `-2`, `-3` if still taken, and prints the old → new mapping for the PR (FR-020) — `prisma/scripts/preflight-004-p1.ts`
- [X] T030 [US2] Migration `004_p1_roll_numbers`:
  - Schema changes:
    - `Student.rollNumber String? @unique`;
    - `RollNumberRecord`, `RollNumberCounter`, `RollNumberFormat`, `SectioningLock` and `PendingPlacement`, plus the `PlacementKind` enum;
    - `Section.name @unique` (replacing `@@unique([programLevelId, disciplineId, name])`).
  - Backfill: copy each student's unique latest enrollment roll number into `Student.rollNumber`, and create a `RollNumberRecord` with `isLegacy=true`. Collisions are left null and reported.
  - Write the rollback.

  - **Update the existing section screen for the new unique key**: `app/(dashboard)/dashboard/admin/academic/sections/actions.ts` (lines ~96 and ~144 use `programLevelId_disciplineId_name`) must look up by `name` and refuse a name already used anywhere. Update `lib/validations/academic.ts` and `__tests__/actions/academic.test.ts` to match.

  (FR-020, FR-023a, FR-024–FR-032, D1, D5) — `prisma/schema.prisma`, `prisma/migrations/*_004_p1_roll_numbers/`, `prisma/rollbacks/004_p1_roll_numbers.down.sql`, `app/(dashboard)/dashboard/admin/academic/sections/actions.ts`

### Tests first 🧪

- [X] T031 [P] [US4] 🧪 Unit tests for `renderRollNumber` and `validateFormat`:
  - Every token order and separator renders correctly; serialWidth 2–6 pads correctly.
  - Missing SERIAL, YY or DISCIPLINE is refused; a repeated token is refused; width out of range is refused.
  - **ADP and BS both use `CS` without PROGRAM**: refused, and the error names the program and code.
  - Adding PROGRAM to one of them makes it pass.
  - The default format applies when there is no row.

  (FR-028, FR-029) — `__tests__/unit/roll-number-format.test.ts`
- [X] T032 [P] [US3] 🧪 Roll-number integration tests:
  - Generating before the lock gives PRECONDITION.
  - ALPHABETICAL and MERIT order (ties alphabetical); serials run across all sections of the intake.
  - Pending and unsectioned students are skipped and listed.
  - A late or resolved student gets the next serial and no one else changes.
  - **Concurrency**: two `generateRollNumbers` for the same scope via `Promise.all` give no duplicates and contiguous serials.
  - REISSUE keeps the original admission year; the retired number is never issued again.
  - KEEP keeps the number.
  - Changing a format leaves issued numbers unchanged.

  (FR-025–FR-032, SC-003) — `__tests__/actions/roll-numbers.test.ts`
- [X] T033 [P] [US2] 🧪 Sectioning integration tests:
  - The board groups students by combination with counts.
  - COMBINATION, FIRST_N (merit/alphabetical) and PICK assign to existing or new sections.
  - A duplicate section name gives CONFLICT.
  - Moves are limited to the same level and discipline, and keep the roll number.
  - Mark pending without a reason gives VALIDATION; marking twice gives CONFLICT.
  - Lock, then unlock is refused after the first run.
  - After locking, late and pending students can still be assigned to sections and moved.
  - Electives change keeps section and roll number and updates RegisteredCourse.

  (FR-020–FR-024, FR-023a, FR-033) — `__tests__/actions/sectioning.test.ts`
- [X] T034 [P] [US2] 🧪 Guard tests: STAFF is allowed for sectioning, roll-number generation, formats view and discipline change; STAFF gets FORBIDDEN on `saveRollNumberFormat` (FR-002, FR-003) — `__tests__/actions/sectioning.test.ts` and `__tests__/actions/roll-numbers.test.ts`

### Shared pure logic

- [X] T035 [P] [US2] `lib/academic-setup/combinations.ts`: `combinationKey(electiveCodes[])` (sorted and joined with "+"), and `groupByCombination(enrollments)` (FR-021)
- [X] T036 [P] [US4] `lib/academic-setup/roll-number.ts` (pure part): `renderRollNumber(format, { yy, programCode, disciplineCode, serial })`, `DEFAULT_FORMAT`, and `validateFormat(format, others, disciplineCodesByProgram)`. Make T031 pass (FR-028, FR-029, D1)
- [X] T037 [US3] _(done: allocation is one `INSERT … ON CONFLICT DO UPDATE … RETURNING` instead of Prisma upsert + P2002 retry — a P2002 inside an interactive transaction aborts it, and the native statement cannot race. Runs also lock the intake's `sectioning_locks` row FOR UPDATE before reading candidates, so two full runs never number a student twice.)_ `lib/academic-setup/roll-number.ts` (database part):
  - `allocateSerials(tx, { admissionYear, programId, disciplineId, count, startSerial })` uses `upsert … update: { lastSerial: { increment: count } }` and returns `[first, last]`, retrying once on P2002 at create.
  - `admissionYearFor(tx, studentId)` returns the start year of the first enrollment's session.

  (FR-026, FR-032, D1)
- [X] T038 [P] [US2] Zod schemas: `intakeKeySchema`, `studentSelectionSchema` (a union over mode), `sectionAssignmentSchema`, `moveStudentsSchema`, `markPendingSchema` (reason min 3) and `changeElectivesSchema` in `lib/validations/sectioning.ts`; `generateRollNumbersSchema`, `rollNumberFormatSchema` and `changeDisciplineSchema` in `lib/validations/roll-number.ts`

### User Story 2: Bulk sectioning (P1)

- [X] T039 [US2] Sectioning actions:
  - `getSectioningBoard`.
  - `previewSectionAssignment` / `applySectionAssignment` (new section names globally unique; P2002 maps to CONFLICT).
  - `moveStudents` (same level and discipline only).
  - `lockIntake` / `unlockIntake` (refused once `firstRunAt` is set).
  - `markPending` / `resolvePending`.

  Section assignment automatically resolves SECTION pending; each action writes audit rows (FR-020–FR-024, FR-023a, FR-070) — `app/(dashboard)/dashboard/admin/academic-setup/sectioning/actions.ts`
- [X] T040 [US2] Sectioning page:
  - `page.tsx`: intake picker (session, level, discipline).
  - `SectioningBoard.tsx`:
    - unsectioned combination groups with counts;
    - selection modes COMBINATION, FIRST_N (n + order) and PICK;
    - target section picker or new-name input, with a preview step before apply;
    - section cards showing the mix breakdown, move action and a Pending tab with remarks;
    - lock button with a confirmation.
  - Keyboard-operable selection and `aria-live` counts (no drag and drop required).

  (FR-021–FR-024, FR-023a) — `app/(dashboard)/dashboard/admin/academic-setup/sectioning/`
- [X] T041 [US2] `changeElectives` action (validates via `validateElectiveSelection`; RegisteredCourse rows DROPPED or re-activated; section and roll number unchanged; audit ELECTIVES_CHANGED), and a `ChangeElectivesDialog.tsx` reachable from the sectioning board student row (FR-033) — `app/(dashboard)/dashboard/admin/academic-setup/students/`

### User Story 3: Permanent roll numbers (P1)

- [X] T042 [US3] Roll-number actions `previewRollNumbers` and `generateRollNumbers`, in one transaction:
  1. Check the lock.
  2. Order students by `bestPercentage` (from `lib/merit.ts`) or by name.
  3. Group them by `(admissionYear, programId, disciplineId)`.
  4. `allocateSerials`.
  5. Create `RollNumberRecord` rows, set `Student.rollNumber`, and copy to `StudentEnrollment.rollNumber`.
  6. Resolve ROLL_NUMBER pending, and set `firstRunAt`.
  7. Write audit ROLL_NUMBER_ISSUED.

  P2002 maps to CONFLICT "Roll number collision, retry". Make T032 pass (FR-025–FR-027, FR-032) — `app/(dashboard)/dashboard/admin/academic-setup/roll-numbers/actions.ts`
- [X] T043 [US3] Roll-numbers page: intake picker, lock status, order choice, preview table (roll number, name, section), skipped list with reasons, a Generate button, and an issued list with search (FR-025, US3-AS8) — `app/(dashboard)/dashboard/admin/academic-setup/roll-numbers/page.tsx`
- [X] T044 [US3] `changeDiscipline` action:
  - RegisteredCourse rows are switched per contract P1.
  - `disciplineId` is updated and `sectionId` set to null.
  - With REISSUE, the old record is retired (`retiredAt`, retireReason DISCIPLINE_CHANGE) and a new serial is allocated in the new scope with the original admission year.
  - Audit DISCIPLINE_CHANGED and ROLL_NUMBER_REISSUED are written.
  - `newClashCount` returns 0 until P3 wires in the engine (T121).

  (FR-031, FR-032) — `app/(dashboard)/dashboard/admin/academic-setup/students/actions.ts`
- [X] T045 [US3] `ChangeDisciplineDialog.tsx`: new discipline, electives with a min/max counter, a KEEP/REISSUE radio with an explanation, and a required reason (FR-031) — `app/(dashboard)/dashboard/admin/academic-setup/students/ChangeDisciplineDialog.tsx`

### User Story 4: Roll-number format per program (P2)

- [X] T046 [US4] Format actions `listRollNumberFormats` (view: ADMIN and STAFF), `previewRollNumberFormat` (pure) and `saveRollNumberFormat` (ADMIN only; uses `validateFormat` against every other program's format; PRECONDITION when numbers are issued and `acknowledgeIssued` is not set; audit ROLL_NUMBER_FORMAT_CHANGED) (FR-028–FR-030) — `app/(dashboard)/dashboard/admin/academic-setup/roll-number-formats/actions.ts`
- [X] T047 [US4] Formats page plus `FormatEditor.tsx`:
  - Reorderable token list using up/down buttons (keyboard accessible), separator select, width and start inputs.
  - **Live preview** runs `renderRollNumber` and `validateFormat` on the client.
  - Problems are shown inline.
  - The page is read-only for STAFF.

  (FR-028, FR-029, US4-AS2) — `app/(dashboard)/dashboard/admin/academic-setup/roll-number-formats/`
- [X] T048 [US4] _(done: ADP and BS get YY+PROGRAM+DISCIPLINE+SERIAL because they share URD; HSSC keeps the default. Instead of a pre-sectioned cohort, the seed adds 75 enrolled, **unsectioned** HSSC-I ICS students (50 PHY+MTH+CS, 25 STS+MTH+CS) so quickstart P1 steps 1–12 can be run by hand; dev only, idempotent.)_ Seed the default formats (HSSC uses the default) and a sample sectioned and numbered cohort (`prisma/seed.ts`)
- [X] T049 [US2] Run `npm test`, `npx tsc --noEmit` and `npm run lint`. Work through quickstart.md P1 steps 1–12, plus an NVDA screen-reader pass of the sectioning board and the format editor. Run `/code-review-and-improve`. Commit P1

**Checkpoint**: every enrolled student can be sectioned and numbered, and numbers are permanent and unique.

---

## Phase 5: P2 Teacher assignment and combined classes — User Story 5 (Priority: P2)

**Goal**: Admin assigns and reassigns teachers per course-section with history, creates combined classes, and sees teacher load. STAFF has read-only access.
**Independent test**: quickstart.md P2 steps 1–5. This phase **unblocks 003-attendance** (SC-009).
**Skills**:
- `/prisma-expert`: migration, activeKey dedupe backfill
- `/nextjs-api-generator`: actions
- `/nextjs-component-generator` + `/accessibility-compliance`: assignment grid
- `/nextjs-form-builder`: combined-class and settings forms
- `/code-review-and-improve`: before the commit

### Migration

- [X] T050 [US5] Migration `004_p2_class_groups`:
  - Schema changes:
    - `ClassGroup` and `ClassGroupSection @@unique([courseId, sectionId, sessionId])`;
    - `AssignedCourse.classGroupId Int?` and `activeKey String? @unique`;
    - drop `@@unique([facultyId, courseId, sectionId, sessionId])` and add `@@index([facultyId, sessionId])`;
    - the `AcademicSettings` single row (30 per week, 6 per day);
    - `Course.weeklyPeriods Int?` and `needsConsecutivePeriods Boolean @default(false)`.
  - Backfill:
    - one single-section group per existing `(courseId, sectionId, sessionId)`;
    - the newest ACTIVE row gets the activeKey, and other ACTIVE duplicates become INACTIVE (reported).
  - Rollback restores the old unique only after removing duplicates.

  (FR-040–FR-045, FR-057, D2, D5) — `prisma/schema.prisma`, `prisma/migrations/*_004_p2_class_groups/`, `prisma/rollbacks/004_p2_class_groups.down.sql`

### Tests first 🧪

- [X] T051 [P] [US5] 🧪 Assignment integration tests:
  - Assigning creates a single-section group if missing.
  - X→Y marks X TRANSFERRED with `unassignedAt`; Y→X is **allowed**.
  - **Race**: two `assignTeacher` on one course-section via `Promise.all` leave exactly one ACTIVE.
  - Combined class: fewer than 2 sections, a wrong level, or a section that doesn't take the course gives VALIDATION; merging drops and reports DRAFT entries; reducing to one section turns it back into a normal group.
  - A deactivated teacher is refused for new assignments and flagged in the grid.
  - Load counts a combined group once; over the limit sets `overWeeklyLimit` but still saves.
  - Unassign makes the row INACTIVE.
  - STAFF gets FORBIDDEN on every edit and is allowed on `getAssignmentGrid`/history.

  (FR-040–FR-045) — `__tests__/actions/faculty-assignment.test.ts`
- [X] T052 [P] [US5] 🧪 Unit test for derived group members: compulsory courses take all active enrollments of the member sections; electives take only ACTIVE RegisteredCourse rows (D2) — `__tests__/unit/group-members.test.ts`

### Implementation

- [X] T053 [P] [US5] Zod schemas `assignTeacherSchema`, `unassignTeacherSchema`, `createCombinedClassSchema` (sectionIds min 2), `updateCombinedClassSchema`, `academicSettingsSchema` and `courseScheduleTargetSchema` in `lib/validations/assignment.ts`
- [X] T054 [P] [US5] `lib/academic-setup/class-groups.ts`:
  - `ensureGroup(tx, courseId, sectionId, sessionId)`.
  - `groupMembers(tx, groupId)` (derived, D2) and its pure helper.
  - `activeKey(courseId, sectionId, sessionId)`.
  - `teacherLoad(tx, sessionId)` (planned from `weeklyPeriods`, combined counted once; scheduled added in P3).

  Make T052 pass
- [X] T055 [US5] Assignment actions:
  - `getAssignmentGrid` (assignment.view).
  - `assignTeacher` in one transaction: old rows become TRANSFERRED with activeKey null, new ACTIVE rows are created for every member section, and audit ASSIGNMENT_CHANGED is written; P2002 is retried once.
  - `unassignTeacher` and `getAssignmentHistory`.
  - `createCombinedClass` / `updateCombinedClass` (combinedClass.manage; audit COMBINED_CLASS_CHANGED).
  - `updateAcademicSettings` (settings.edit) and `setCourseScheduleTarget` (ADMIN and STAFF).

  (FR-040–FR-045, FR-057) — `app/(dashboard)/dashboard/admin/academic-setup/faculty-assignment/actions.ts`
- [X] T056 [US5] Faculty-assignment page:
  - Server `page.tsx` that redirects roles other than ADMIN and STAFF, and renders STAFF read-only.
  - `AssignmentGrid.tsx`:
    - a sections × courses grid (`role="grid"`, arrow keys) with a teacher combobox per cell (active faculty only);
    - flagged cells for deactivated teachers;
    - a combined badge showing partner sections;
    - a history popover.
  - Load panel (planned and scheduled; over-limit highlighted with icon and text).
  - Combined-class dialog.
  - Settings and course-target forms.

  (FR-040–FR-045, FR-057, SC-004) — `app/(dashboard)/dashboard/admin/academic-setup/faculty-assignment/`
- [X] T057 [US5] Seed: faculty assignments for the sample cohort, one combined class, and `weeklyPeriods` on the sample courses (`prisma/seed.ts`)
- [X] T058 [US5] Update `specs/003-attendance/spec.md` FR-005 and Dependencies to use `ClassGroup`/`AssignedCourse` (activeKey) and PUBLISHED timetable entries, and note that it is unblocked after P2 (SC-009)
  > Implementation notes (P2):
  > - T055: every change row-locks the touched sections (sorted) before writing, so concurrent assignments run one after another; `activeKey` stays the database backstop, and P2002/P2034 is retried once. Combining refuses (CONFLICT) a section that is already in another combined class with sections outside the request.
  > - T056: the teacher picker lives in a per-cell dialog (Radix Select), opened with Enter from the arrow-key grid, rather than a combobox inside each cell. That avoids two competing keyboard models in one cell. `droppedDraftEntries` is 0 until timetable entries exist (P3).
  > - T057: assignments are seeded only for ICS sections that already have students. On an unsectioned database, section the intake first and run the seed again.
  > - T058: `specs/003-attendance/spec.md` exists only on branch `003-attendance`, so it was updated there (commit bdd6901).
- [ ] T059 [US5] Run `npm test`, `npx tsc --noEmit` and `npm run lint`. Work through quickstart.md P2 steps 1–5, plus an NVDA screen-reader pass of the assignment grid. Run `/code-review-and-improve`. Commit P2

**Checkpoint**: every course-section can have exactly one active teacher, history is kept, and combined classes work. 003 can resume.

---

## Phase 6: P3 Shifts, periods, rooms, timetable, publishing — User Stories 6, 7, 8

**Goal**: customisable period sets, shifts and rooms; a section timetable editor with live clash checks and per-section publishing; "My timetable" for faculty and students.
**Independent test**: quickstart.md P3 steps 1–12.
**Skills**:
- `/prisma-expert`: migration, context queries
- `/nextjs-api-generator`: actions
- `/nextjs-form-builder`: period set, room and shift forms
- `/nextjs-component-generator` + `/accessibility-compliance`: timetable grid, WeekGrid
- `/vercel-react-best-practices`: TimetableEditor (dynamic import, memoised cells, transitions)
- `/code-review-and-improve`: before the commit

### Migration (shared by US6–US8)

- [ ] T060 [US6] Migration `004_p3_timetable`:
  - Schema changes:
    - `PeriodSet`, `Period`, `Shift`, `ShiftSchedule`, `RoomType`, `Room`;
    - `Program.defaultShiftId`, `Section.shiftId`;
    - the `TimetableEntryStatus` enum;
    - **rename the old `timetable_entries` to `timetable_entries_legacy`** (via `@@map` on a `TimetableEntryLegacy` model, or raw SQL plus removal from the schema; choose one and document it) and create the new `TimetableEntry` per data-model.md P3.
  - Seed RoomTypes Classroom, Lab and Hall.
  - Rollback drops the new tables and renames the legacy table back.

  (FR-050–FR-054, D3, D5) — `prisma/schema.prisma`, `prisma/migrations/*_004_p3_timetable/`, `prisma/rollbacks/004_p3_timetable.down.sql`

### Tests first 🧪

- [ ] T061 [P] [US7] 🧪 Unit tests for `toMinutes`, `toHHmm` and `overlaps` (end-exclusive; touching periods do not overlap) — `__tests__/unit/time.test.ts`
- [ ] T062 [P] [US7] 🧪 **Clash engine** unit tests:
  - TEACHER clash across two sections.
  - ROOM clash.
  - SECTION clash only when a compulsory course is involved.
  - Two electives of one section with disjoint students are allowed; with one shared student, a STUDENT clash with `studentCount: 1`.
  - Combined group entries never clash with themselves.
  - Overlap by clock time across different period sets (08:00–08:45 vs 08:30–09:10).
  - Every warning: WEEKLY_TARGET ("4 of 6"), TEACHER_DAILY_LIMIT, CONSECUTIVE, ROOM_CAPACITY, ROOM_INACTIVE, NO_TEACHER, TEACHER_INACTIVE (assignment held by a deactivated user, FR-045).
  - **Benchmark**: a generated 2,500-entry session (60 sections) runs `checkClashes` in under 50 ms, as the median of 5 runs.

  (FR-055, FR-056, SC-005, SC-006) — `__tests__/unit/clash-engine.test.ts`
- [ ] T063 [P] [US6] 🧪 Periods, shifts and rooms tests:
  - Overlapping periods in a set give VALIDATION.
  - A duplicate set name gives CONFLICT.
  - Changing the times of a period used by entries without `confirmAffected` gives PRECONDITION with a count; with it, the copied minutes are updated.
  - Deleting a set that is in use gives PRECONDITION.
  - A duplicate room name in a building gives CONFLICT.
  - Deleting a room that is in use gives PRECONDITION; deactivating it flags entries.
  - Section period-set resolution: section shift, then program default, then null.

  (FR-050–FR-052) — `__tests__/actions/rooms-periods.test.ts`
- [ ] T064 [P] [US7] 🧪 Timetable integration tests:
  - Saving refuses a clash with CLASH.
  - A stale `version` gives STALE.
  - An entry without a room gives VALIDATION (FR-053).
  - A break period, an inactive room, or a time not available in a combined member's period set gives PRECONDITION.
  - Audit rows are written per entry change.
  - Publish copies only the section's groups plus combined members (and requires `acknowledgeCombined`); it is refused when the mixed published/draft state clashes.
  - Discard restores the published rows.
  - Reassigning a teacher changes the resolved teacher in the views without touching entries.

  (FR-053–FR-055, FR-059, FR-062) — `__tests__/actions/timetable.test.ts`
- [ ] T065 [P] [US8] 🧪 My-timetable tests:
  - FACULTY sees PUBLISHED entries of their ACTIVE groups, with each combined group shown once.
  - An ENROLLED STUDENT sees their section's compulsory groups plus their ACTIVE elective groups only.
  - A non-enrolled student gets FORBIDDEN.
  - Nothing published gives the message "Timetable not published yet".
  - DRAFT changes are not visible.

  (FR-060, FR-061) — `__tests__/actions/my-timetable.test.ts`

### Shared pure logic

- [ ] T066 [P] [US7] `lib/timetable/time.ts`: `toMinutes("HH:mm")`, `toHHmm(min)`, `overlaps(a,b)`. Make T061 pass
- [ ] T067 [US7] `lib/timetable/clash-engine.ts`: pure `checkClashes(candidates, context, { weeklyTargets, maxTeacherPeriodsPerDay, rooms })`:
  - A day-bucketed sweep.
  - Clash and Warning types from `contracts/p3-timetable.ts`.
  - Readable messages ("Mr X already teaches PREMED-A Mon 08:00–08:45").
  - `SlotEntry` gains `teacherActive: boolean` (set by `buildContext` from the user's active flag) to drive TEACHER_INACTIVE.
  - No Prisma or React imports.

  Make T062 pass, including the benchmark (FR-055, FR-056, D4)
- [ ] T068 [US7] `lib/timetable/context.ts` (server only):
  - `buildContext(tx, sessionId, { state: "DRAFT" | "MIXED", forGroupIds })` loads every entry with its resolved teacher (ACTIVE AssignedCourse), sections, rooms, and `studentIds` only for groups that overlap with this section's groups, in a few queries (no N+1).
  - `sectionPeriodSet(tx, sectionId, sessionId)`.

  (D4, Art. VIII)
- [ ] T069 [P] [US6] Zod schemas: `periodSetSchema` (periods non-overlapping, end > start, days non-empty), `shiftSchema`, `shiftScheduleSchema`, `programDefaultShiftSchema` and `sectionShiftSchema` in `lib/validations/timetable.ts`; `roomTypeSchema` and `roomSchema` in `lib/validations/rooms.ts`; `saveSectionTimetableSchema`, `publishSectionSchema` and `timetableViewSchema` in `lib/validations/timetable.ts`

### User Story 6: Periods, shifts and rooms (P2)

- [ ] T070 [US6] Period and shift actions:
  - `savePeriodSet` (with the `confirmAffected` flow; on a time change, update the entries' copied minutes and re-check clashes, FR-059).
  - `deletePeriodSet` / deactivate.
  - `saveShift`, `setShiftSchedule`, `setProgramDefaultShift`, `setSectionShift`.

  (FR-050, FR-051) — `app/(dashboard)/dashboard/admin/academic-setup/periods/actions.ts`
- [ ] T071 [US6] Periods page:
  - A period-set editor: rows of label, start, end and break, with add, remove and reorder buttons; weekday checkboxes; inline overlap errors.
  - A shifts table plus a per-session schedule.
  - Program default shift selects and a section shift override.

  (FR-050, FR-051) — `app/(dashboard)/dashboard/admin/academic-setup/periods/page.tsx` and components
- [ ] T072 [P] [US6] Room actions `saveRoomType`, `saveRoom` (deactivation returns `flaggedEntries`) and `deleteRoom` (PRECONDITION when in use) (FR-052, FR-056) — `app/(dashboard)/dashboard/admin/academic-setup/rooms/actions.ts`
- [ ] T073 [US6] Rooms page: room types list, and a rooms table filterable by building and type, with a form (name, building, floor, type, capacity, active) (FR-052) — `app/(dashboard)/dashboard/admin/academic-setup/rooms/page.tsx`
- [ ] T074 [US6] Seed one HSSC Morning period set (P1–P7 plus a break), a BS Evening set, Morning and Evening shifts linked for the current session, HSSC defaulting to Morning, and three rooms (R-101, R-102, Lab-1) (`prisma/seed.ts`). Extend `__tests__/helpers/factories.ts` with `makePeriodSet`, `makeShiftFor`, `makeRoom` and `makeClassGroup`

### User Story 7: Timetable with clash tracking (P3)

- [ ] T075 [US7] `getSectionTimetable` action: period set (null gives the "No shift" message), placeable groups (teacher, target, size, combined partners), draft and published entries, `hasUnpublishedChanges`, `version`, clash context, rooms and limits, all in one round trip (FR-053, D4) — `app/(dashboard)/dashboard/admin/academic-setup/timetable/actions.ts`
- [ ] T076 [US7] `saveSectionTimetable`, in an interactive transaction:
  1. Check `version` (STALE).
  2. Validate periods (no break periods) and rooms (required, active).
  3. Check combined-member period sets cover the time.
  4. Rebuild the context and run `checkClashes`; refuse with CLASH and the report.
  5. Diff the DRAFT rows for the section's groups.
  6. Write audit TIMETABLE_ENTRY_*.

  Returns the new version and report (FR-053–FR-055, SC-005) — same file
- [ ] T077 [US7] `previewPublish`, `publishSection` and `discardSectionChanges` (FR-062, ADR-0003) — same file:
  - Publish lists the combined partner sections and requires `acknowledgeCombined`.
  - It runs a mixed-state engine check, replaces the PUBLISHED rows of the groups with copies of the DRAFT rows, and writes audit TIMETABLE_PUBLISHED.
  - Discard copies PUBLISHED over DRAFT and writes audit TIMETABLE_DISCARDED.
- [ ] T078 [US7] `TimetableEditor.tsx` (client, loaded with `next/dynamic` from `page.tsx`):
  - Grid:
    - days × periods, `role="grid"`, break rows not droppable;
    - a placeable list; native HTML5 drag-and-drop **plus keyboard pick and place** (Enter to pick, arrows to move, Enter to place, Esc to cancel);
    - a required room select per entry (Save stays disabled while any entry has no room).
  - Clash feedback:
    - `checkClashes` runs in the client on every change, inside `useTransition`;
    - clash cells show colour, icon and text, with messages announced via `aria-live`;
    - a warnings panel.
  - Saving and publishing:
    - Save is disabled while clashes exist;
    - an "Unpublished changes" badge, plus Publish (with combined confirmation) and Discard buttons;
    - STALE and CLASH responses reload the server state.
  - Memoise cells.

  (FR-053, FR-055, FR-056, SC-006, SC-007, Art. VII) — `app/(dashboard)/dashboard/admin/academic-setup/timetable/TimetableEditor.tsx`, `page.tsx`
- [ ] T079 [P] [US7] Shared read-only `WeekGrid.tsx` (props: the `WeekGrid` type from contract P3): semantic `<table>` with caption and headers, plus print CSS for A4 landscape (FR-058, SC-008) — `components/timetable/WeekGrid.tsx`
- [ ] T080 [US7] Actions `getTeacherTimetable` and `getRoomTimetable` (state DRAFT or PUBLISHED), plus a teacher/room view switcher on the timetable page (FR-058) — `app/(dashboard)/dashboard/admin/academic-setup/timetable/actions.ts`, `page.tsx`
- [ ] T081 [US7] Print page `?view=section|teacher|room&id=…`, rendering `WeekGrid` in a print layout (`@page { size: A4 landscape }`). The browser's print / save-as-PDF is the export path (FR-058, SC-008) — `app/(dashboard)/dashboard/admin/academic-setup/timetable/print/page.tsx`
- [ ] T082 [US7] **Re-check triggers (FR-059)**:
  - `lib/timetable/recheck.ts` `recheckSession(tx, sessionId)` returns the clash count.
  - Call it from `assignTeacher`/`unassignTeacher` (T055), `savePeriodSet` time changes (T070), room deactivation (T072), `changeDiscipline` (T044) and `changeElectives` (T041), and return `newClashCount` where the contracts say so.
  - Add the teacher's scheduled periods (from DRAFT rows) to `teacherLoad` (T054).

### User Story 8: My timetable (P3)

- [ ] T083 [US8] `getMyTimetable` action (permission `myTimetable.view`; FACULTY own groups, ENROLLED STUDENT own groups; PUBLISHED only; active AcademicSession; empty message) (FR-060, FR-061) — `lib/timetable/my-timetable.ts`, used by both pages
- [ ] T084 [P] [US8] Faculty page "My timetable", rendering `WeekGrid` or the empty state (FR-060) — `app/(dashboard)/dashboard/faculty/timetable/page.tsx`
- [ ] T085 [P] [US8] Student page "My timetable" (ENROLLED only; otherwise it redirects or shows forbidden) (FR-060, FR-061) — `app/(dashboard)/dashboard/student/timetable/page.tsx`
- [ ] T086 [US8] Show the "My timetable" nav items for FACULTY, and for STUDENT only when status is ENROLLED. Add a "today's classes" card to the faculty and student dashboard home pages if there is space (FR-060) — `lib/dashboard-navigation.ts`, `app/(dashboard)/dashboard/faculty/page.tsx`, `app/(dashboard)/dashboard/student/page.tsx`
- [ ] T087 [US7] Run `npm test`, `npx tsc --noEmit` and `npm run lint`. Work through quickstart.md P3 steps 1–12, including a keyboard-only pass of the editor, an NVDA screen-reader pass of place → clash announcement → save → publish, and print preview. Run `/accessibility-compliance` on TimetableEditor and WeekGrid, `/vercel-react-best-practices` on TimetableEditor, and `/code-review-and-improve`. Commit P3

**Checkpoint**: full timetable with zero hard clashes in any saved or published state; faculty and students see published timetables.

---

## Phase 7: Polish and cross-cutting

**Skills**: `/code-review-and-improve`, `/vercel-react-best-practices` (bundle check), `/prisma-expert` (index review)

- [ ] T088 [P] Coverage report: `npx vitest run --coverage` must show ≥ 80% for `lib/academic-setup/**` and `lib/timetable/**`. Add tests for any gaps (Art. II)
- [ ] T089 [P] Review query plans for the indexes in data-model.md (AuditLog, TimetableEntry `[sessionId, day, status]`, AssignedCourse `[facultyId, sessionId]`), and check the timetable page bundle is under 200 KB gzipped (`next build` output) (Art. VIII)
- [ ] T090 [P] Add an audit-log viewer (ADMIN only, read-only, filtered by entity and date) if time allows, or record it as a follow-up in plan.md (FR-070) — `app/(dashboard)/dashboard/admin/academic-setup/audit/page.tsx`
- [ ] T091 [P] Run SC timing checks against the seed: enroll 200 students in under 5 min (SC-001), section and number 150 in under 10 min (SC-002), one level's teacher assignments in under 15 min (SC-004), one section's timetable in under 20 min (SC-007). Record the results in the PR
- [ ] T092 Final run of every quickstart.md phase on a fresh `prisma migrate reset` + seed. Confirm each rollback script runs on a copy. Update `CLAUDE.md` with the new libraries and routes if `update-agent-context.ps1` did not

---

## Dependencies and execution order

```text
Setup (T001–T003) ─► Foundation (T004–T013) ─► P0/US1 (T014–T028) ─► P1/US2–US4 (T029–T049) ─► P2/US5 (T050–T059) ─► P3/US6–US8 (T060–T087) ─► Polish (T088–T092)
```

- **Between phases**: each phase depends on the previous one's migration and data. P1 needs enrollments, P2 needs sections, P3 needs class groups.
- **Within P1**:
  - The migration T029–T030 comes first.
  - US4 pure logic (T036) is needed by US3 generation (T042).
  - US2 sectioning and lock (T039) are needed by US3 generation.
  - US4 UI (T046–T047) can run in parallel with US2 and US3 UI.
- **Within P3**:
  - The migration (T060) comes first.
  - US6 (T070–T074) is needed by US7, because the editor needs period sets and rooms.
  - The engine (T066–T068) can be built in parallel with US6.
  - US8 (T083–T086) needs US7 publish (T077).
- **Tests marked 🧪** come before the implementation tasks of their phase and must fail first.
- **003-attendance** can resume after T059.

## Parallel examples

- **Foundation**: T004, T005 and T006 (tests) together; then T007, T008, T011 and T012 together; T009 after T005.
- **P0**: T014 → T015 (migration) → T016; T017 and T018 (tests) together; T019, T020 and T023 together.
- **P1**: T031, T032, T033 and T034 together; T035, T036 and T038 together; T046–T047 (formats) alongside T040 (board).
- **P2**: T051 and T052 together; T053 and T054 together.
- **P3**: T061–T065 together; T066 and T069 together; T072 alongside T070; T079 alongside T078; T084 and T085 together.

## Implementation strategy

1. **MVP is P0 (US1)**. It fixes the missing enrollment step and lets STAFF approve with electives. Ship it on its own after T028.
2. **P1** gives sectioned, numbered students, which makes the cohort usable for attendance lists.
3. **P2** gives an active teacher per course-section, which unblocks 003-attendance (SC-009).
4. **P3** builds the timetable and dashboards on top.

Each phase is one PR with its own migration, rollback and quickstart checks.

## Task summary

| Phase | Stories | Tasks | Tests (🧪) |
|---|---|---|---|
| Setup | — | 3 | — |
| Foundation | — | 10 | 3 |
| P0 | US1 | 15 | 2 |
| P1 | US2, US3, US4 | 21 | 4 |
| P2 | US5 | 10 | 2 |
| P3 | US6, US7, US8 | 28 | 5 |
| Polish | — | 5 | — |
| **Total** | 8 stories | **92** | **16** |

## Skill reference

| Skill | Use in | Tasks |
|---|---|---|
| `/prisma-expert` | Migrations, backfills, rollbacks, counter locking, context queries, index review | T003, T014, T015, T029–T030, T037, T050, T054, T060, T068, T089 |
| `/nextjs-api-generator` | Server actions with `requirePermission`, Zod, transactions, `ActionResult` | T007, T021, T025, T039, T041–T042, T044, T046, T055, T070, T072, T075–T077, T080, T083 |
| `/nextjs-form-builder` | Electives editor, reverse dialog, pending and discipline dialogs, format editor, combined-class, settings, period-set, shift and room forms | T022, T026, T041, T045, T047, T056, T071, T073 |
| `/nextjs-component-generator` | Enrollment table, sectioning board, assignment grid, timetable editor, WeekGrid, dashboard pages | T026, T040, T056, T078, T079, T084–T086 |
| `/accessibility-compliance` | Keyboard grids (`role="grid"`), pick and place, `aria-live` clash and result announcements, colour + icon + text states, print tables | T026, T040, T047, T056, T078, T079, T087 |
| `/vercel-react-best-practices` | TimetableEditor dynamic import, memoised cells, `useTransition` for the engine, bundle budget | T078, T087, T089 |
| `/nextjs-layout-builder` | Academic-setup tab layout | T013 |
| `/code-review-and-improve` | Before each phase commit | T028, T049, T059, T087, T088 |
