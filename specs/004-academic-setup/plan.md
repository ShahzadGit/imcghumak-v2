# Implementation Plan: Academic Setup

**Branch**: `004-academic-setup` | **Date**: 2026-11-29 | **Spec**: [spec.md](./spec.md)
**Input**: Feature specification from `specs/004-academic-setup/spec.md` (clarified 2026-11-29, final)

## Summary

This feature turns approved admissions into enrolled, sectioned, numbered and timetabled classes. It ships in four phases, each usable on its own:

- **P0 Enrollment**: approval fixes electives, then enrollment is confirmed.
- **P1 Sectioning and roll numbers**: sectioning, pending list, permanent roll numbers with per-program formats, discipline and elective change.
- **P2 Teacher assignment**: ADMIN-only teacher assignment with combined classes.
- **P3 Timetable**: shifts, period sets, rooms, a timetable with live clash checks and per-section publishing, and "My timetable" dashboards.

The technical approach (details in [research.md](./research.md)):

- The permanent roll number moves to `Student` and is backed by a never-reissued `RollNumberRecord` table and row-locked counters.
- A new `ClassGroup` is the teaching and scheduling unit. `AssignedCourse` stays as the per-section history row used by attendance, and an `activeKey` unique column enforces one active teacher per course-section.
- `TimetableEntry` is reshaped to group + period + room, with DRAFT and PUBLISHED row sets. A single pure clash engine runs in the browser for instant feedback and again inside every save and publish transaction.

## Technical Context

**Language/Version**: TypeScript 5 (strict), Node 20
**Primary Dependencies**: Next.js 15.3.8 App Router, React 19, Prisma 6.11, Auth.js v5 (next-auth 5 beta), Zod 3, react-hook-form 7, Tailwind 4 + shadcn/ui. **No new dependencies.** Drag-and-drop uses native HTML5 drag events plus a keyboard "pick and place" fallback (Article VII).
**Storage**: PostgreSQL (pooled `DATABASE_URL`, `DIRECT_URL` for migrations)
**Testing**: Vitest 3 integration tests against the sample database with mocked `auth()` (existing `__tests__/` helpers), plus pure unit tests for the clash engine and roll-number logic
**Target Platform**: Web (Vercel or self-hosted), desktop-first admin screens, responsive dashboards
**Project Type**: Single Next.js web app (existing layout)
**Performance Goals**: clash feedback < 1 s (SC-006), engine < 50 ms for 2,500 entries; bulk enroll 200 students < 5 min (SC-001); page JS < 200 KB gzipped (Art. VIII 8.4)
**Constraints**: server-side RBAC on every action; zero hard clashes in any published state (SC-005); roll numbers globally unique and never reissued (SC-003); smallest viable diff to 002
**Scale/Scope**: about 2,000 students, 60 sections, 80 faculty, 2,500 timetable entries per session; 11 new screens, 15 new tables plus 1 reshaped table and column changes on 6 existing models, across 4 migrations

No NEEDS CLARIFICATION remain; all are resolved in research.md (D1–D8).

## Constitution Check

*GATE: checked before Phase 0 and re-checked after Phase 1 design.*

| Article | Requirement | Status | How |
|---|---|---|---|
| I Spec-first | Approved, clarified spec before planning | ✅ | spec.md with 10 clarifications, checklist passing, committed a7de48f |
| II Quality | TDD, automated acceptance tests, coverage ≥ 80% | ✅ | Tests listed per phase below and written before or alongside each action; engine and roll-number logic are pure and unit-tested |
| III Traceability | ADRs for significant decisions, PHRs | ✅ (pending consent) | 3 ADRs suggested below; PHRs 001–005 under `history/prompts/004-academic-setup/` |
| IV Principles | Smallest diff, modularity, fail fast | ✅ | 002 is changed only in approve and its schema; pure modules in `lib/`; Zod at every boundary |
| V Stack | Official stack, new deps justified | ✅ | No new packages |
| VI Security | Server authz, input validated on client and server, RBAC at middleware and component level | ✅ | `requirePermission` in every action, page guards, middleware longest-prefix map, Zod shared between client and server |
| VII Accessibility | WCAG 2.2 AA, keyboard | ✅ | Timetable grid is a `role="grid"` with arrow-key navigation and keyboard pick/place; clashes are announced via `aria-live`; colour plus icon plus text for clash states |
| VIII Performance | Indexes, no N+1, bundle | ✅ | Indexes in data-model; context loaded in one query per page; timetable editor dynamically imported |
| IX Structure | app/ lib/ components/ naming | ✅ | See Project Structure |
| X Workflow | Conventional commits, PR per phase | ✅ | One PR per phase: `feat(academic-setup): P0 enrollment` … |

**Post-design re-check**: ✅ No violations. Complexity tracking is not needed.

## Phase delivery

| Phase | Stories / FRs | Migration | Ships | Depends on |
|---|---|---|---|---|
| **P0** Enrollment | US1; FR-010–018, FR-070 (part) | `004_p0_enrollment_audit` | approval electives editor (002), enrollment screen, student portal approved electives, `AuditLog`, permissions module, middleware change | 002 |
| **P1** Sectioning & roll numbers | US2, US3, US4; FR-020–033 | `004_p1_roll_numbers` | sectioning board, pending list, roll generation, formats page, discipline/elective change | P0 |
| **P2** Teacher assignment | US5; FR-040–045, FR-057 (targets) | `004_p2_class_groups` | assignment grid, combined classes, load panel, settings | P1 (sections) |
| **P3** Timetable | US6, US7, US8; FR-050–062 | `004_p3_timetable` | periods/shifts, rooms, timetable editor + clash engine, publish/discard, teacher and room views, print, My timetable | P2 |

After **P2**, attendance (003) is unblocked (SC-009). P3 is needed only for per-lecture attendance.

## Key design (summary; full detail in research.md)

1. **Roll numbers (D1)**: `Student.rollNumber @unique`; `RollNumberRecord.rollNumber @unique` (retired numbers stay, so they are never reissued); `RollNumberCounter @@unique([admissionYear, programId, disciplineId])` allocated with an atomic `upsert … increment` inside the issuing transaction (the row lock serialises concurrent runs); the per-session copy stays on `StudentEnrollment.rollNumber`. Format validation requires SERIAL, YY and DISCIPLINE, and refuses a missing PROGRAM token when discipline codes are shared with another program that also lacks it. The database unique index is the backstop.
2. **Combined classes (D2)**: `ClassGroup` + `ClassGroupSection @@unique([courseId, sectionId, sessionId])`; `AssignedCourse.classGroupId` + `activeKey @unique`; the old `@@unique([facultyId, courseId, sectionId, sessionId])` is dropped. Elective group members are always derived from `RegisteredCourse`.
3. **Timetable (D3)**: `PeriodSet`/`Period` (minutes), `Shift` → `ShiftSchedule(session)` → period set, `Program.defaultShiftId`, `Section.shiftId`, `RoomType`/`Room`, `Course.weeklyPeriods`/`needsConsecutivePeriods`; `TimetableEntry(classGroupId, day, periodId, start/endMinute, roomId, status DRAFT|PUBLISHED)`; the teacher is resolved from the active assignment. **The publish unit is the class group**, so publishing a section publishes its groups, including combined ones (with a warning).
4. **Clash engine (D4)**: `lib/timetable/clash-engine.ts`, pure, a day-bucketed sweep. Teacher, room and section clashes, student-set intersection, and the combined-class exemption by same group. Warnings: weekly target, daily teacher limit, consecutive, room capacity, inactive room, no teacher. Runs client-side with a preloaded context; the server re-runs it inside the transaction, checks the mixed published/draft state on publish, and uses an optimistic `version` check against parallel edits.
5. **Migrations (D5)**: one per phase; `pg_dump` and preflight counts first; backfills (approved selections, legacy roll numbers, single-section groups, active-key dedupe); old timetable table renamed to `_legacy`; rollback SQL in `prisma/rollbacks/`.
6. **Audit (D6)**: generic `AuditLog`, written via `writeAudit(tx, …)` in the same transaction; action names are TS constants.
7. **Permissions (D7)**: `lib/academic-setup/permissions.ts` matrix → `requirePermission()` (server) and `can()` (UI). `middleware.ts` gets longest-prefix matching and STAFF access to `/dashboard/admin/academic-setup` and `/dashboard/admin/admissions/applications`.
8. **Enrollment (D8)**: approval writes `isApproved` on selections (Admin/Staff may adjust within min/max electives); confirm creates the enrollment in the **window's session**, registered courses from the approved rows, and sets status ENROLLED; reversal is ADMIN-only and only while untouched.

## Project Structure

### Documentation (this feature)

```text
specs/004-academic-setup/
├── spec.md, checklists/requirements.md
├── plan.md            # this file
├── research.md        # D1–D8 decisions
├── data-model.md      # Prisma changes per phase
├── quickstart.md      # manual checks per phase
├── contracts/         # common.ts, p0-enrollment.ts, p1-sectioning-roll-numbers.ts, p2-faculty-assignment.ts, p3-timetable.ts
└── tasks.md           # /sp.tasks (not created here)
```

### Source Code (repository root)

```text
middleware.ts                                    # longest-prefix role map + STAFF paths (P0)
prisma/
├── schema.prisma                                # changes per data-model.md
├── migrations/<ts>_004_p0…p3/                   # 4 migrations
├── rollbacks/*.down.sql                         # hand-written rollback per migration
└── seed.ts                                      # periods, shifts, rooms, formats, sample cohort
lib/
├── audit.ts                                     # AUDIT_ACTIONS + writeAudit(tx, …)
├── merit.ts                                     # bestPercentage() pulled out of admissions/merit (shared)
├── dashboard-navigation.ts                      # Academic Setup menu (ADMIN, STAFF); My timetable (FACULTY, STUDENT)
├── academic-setup/
│   ├── permissions.ts                           # matrix, requirePermission(), can()
│   ├── enrollment.ts                            # confirm/reverse transaction helpers
│   ├── combinations.ts                          # elective key, group members
│   └── roll-number.ts                           # renderRollNumber, validateFormat, allocateSerials(tx, …)
├── timetable/
│   ├── time.ts                                  # "HH:mm" <-> minutes, overlap
│   ├── clash-engine.ts                          # pure engine
│   └── context.ts                               # builds SlotEntry[] from Prisma (server)
└── validations/
    ├── enrollment.ts, sectioning.ts, roll-number.ts, assignment.ts, timetable.ts, rooms.ts
app/(dashboard)/dashboard/
├── admin/admissions/applications/               # (002) approve with electives: actions.ts, [id]/page.tsx
├── admin/academic-setup/
│   ├── layout.tsx                               # tabs; hides ADMIN-only tabs for STAFF
│   ├── enrollment/        page.tsx, actions.ts, EnrollmentClient.tsx
│   ├── sectioning/        page.tsx, actions.ts, SectioningBoard.tsx
│   ├── roll-numbers/      page.tsx, actions.ts
│   ├── roll-number-formats/ page.tsx, actions.ts, FormatEditor.tsx        # edit ADMIN only
│   ├── students/          actions.ts, ChangeDisciplineDialog.tsx
│   ├── faculty-assignment/ page.tsx, actions.ts, AssignmentGrid.tsx       # ADMIN only (STAFF read-only)
│   ├── periods/           page.tsx, actions.ts                            # period sets + shifts
│   ├── rooms/             page.tsx, actions.ts
│   └── timetable/         page.tsx, actions.ts, TimetableEditor.tsx (dynamic import), print/page.tsx
├── student/admissions/my-applications/page.tsx  # show approved electives
├── student/timetable/page.tsx                   # My timetable (ENROLLED)
└── faculty/timetable/page.tsx                   # My timetable
components/timetable/WeekGrid.tsx                # shared read-only grid (views, print, dashboards)
__tests__/
├── unit/clash-engine.test.ts, roll-number-format.test.ts, time.test.ts, permissions.test.ts
├── actions/enrollment.test.ts, admin-applications.test.ts (extended), sectioning.test.ts,
│   roll-numbers.test.ts, faculty-assignment.test.ts, timetable.test.ts, rooms-periods.test.ts
└── helpers/factories.ts                         # + intake, section, class group, period set fixtures
```

**Structure Decision**: Keep the existing single Next.js app layout (Article IX). New admin screens sit under `admin/academic-setup/`, next to the existing `admin/academic/` lookup screens, so STAFF access can be granted by one middleware prefix. Pure logic goes in `lib/` for unit testing and client/server reuse.

## Testing strategy

| Layer | What | Tests (Vitest) |
|---|---|---|
| Unit (pure) | Clash engine | teacher, room, section and student clash; combined-group exemption; disjoint electives allowed; overlap across period sets by clock time; each warning type; benchmark 2,500 entries < 50 ms |
| Unit (pure) | Roll-number format | render all token orders and separators; missing SERIAL/YY/DISCIPLINE refused; shared code without PROGRAM refused (ADP/BS CS); width bounds |
| Unit (pure) | Permissions | full matrix: each key × ADMIN/STAFF/FACULTY/STUDENT |
| Integration | Enrollment | approve with adjusted electives (in/out of min/max); confirm → enrollment in the window's session plus registered courses; duplicate refused; bulk partial failure; reverse rules; **002 regression** (approve, reject, bulk, reprocess unchanged) |
| Integration | Roll numbers | lock precondition; alphabetical and merit order; append for late or pending; **two concurrent `generateRollNumbers` on one scope → no duplicates, contiguous serials** (`Promise.all`); reissue keeps the admission year; retired never reused |
| Integration | Sectioning | COMBINATION / FIRST_N / PICK; global name uniqueness; moves keep the roll number; pending requires a reason |
| Integration | Assignment | reassign X→Y→X; one ACTIVE per course-section (`activeKey` race via `Promise.all`); combined class create/merge; STAFF forbidden |
| Integration | Timetable | save refuses a clash; stale version refused; publish copies only the section's groups and combined members; discard; mixed-state publish check; my-timetable filtering by electives |
| Guard | Every action | unauthenticated → UNAUTHORIZED; wrong role → FORBIDDEN (table-driven over the permission matrix) |
| Manual | quickstart.md | per-phase checklist, keyboard-only pass on the timetable editor, print preview |

Coverage target ≥ 80% for `lib/academic-setup/**` and `lib/timetable/**` (Article II 2.4).

## Top risks

| # | Risk | Blast radius | Mitigation / kill switch |
|---|---|---|---|
| 1 | **002 approval regression**: approve and bulk approve change, and STAFF gains route access | Admissions processing stops | Electives input is optional, so the old calls behave the same; the existing `admin-applications.test.ts` must stay green plus new cases; P0 ships alone behind its own PR; middleware change covered by a route-access test |
| 2 | **Migration of existing data** (roll-number backfill, `Section.name` uniqueness, active-assignment dedupe, timetable rename) | Shared sample DB, seed, later production port | `pg_dump` before each migration; preflight counts and duplicate reports stop the migration on conflict; legacy roll numbers kept with `isLegacy`; old timetable table renamed, not dropped; `prisma/rollbacks/*.down.sql` tested on a copy |
| 3 | **Clash-check performance and correctness** on large sessions | Slow editor, or clashes slipping into published timetables | Pure engine with a benchmark test; client-side live check plus authoritative server re-check in the transaction; mixed-state check on publish; optimistic `version` against parallel edits |

## Follow-ups

- Attendance (003): update FR-005 and Dependencies to use `ClassGroup`/`AssignedCourse` and PUBLISHED timetable entries; resume after P2.
- 005-promotion: build on `Student.rollNumber` (carries forward) and new-session enrollments.

## ADR suggestions (not created; consent required)

📋 Architectural decision detected: **roll-number identity and counter**. The permanent number lives on `Student`, backed by a never-reissued record table and row-locked counters per (year, program, discipline). Document reasoning and tradeoffs? Run `/sp.adr roll-number-identity-and-counter`

📋 Architectural decision detected: **timetable / assignment / combined-class model**. `ClassGroup` is the teaching unit, `AssignedCourse` with `activeKey` is the history, and timetable entries link to groups and periods with no copied teacher. Document reasoning and tradeoffs? Run `/sp.adr timetable-assignment-combined-class-model`

📋 Architectural decision detected: **timetable publish model**. DRAFT and PUBLISHED row sets with the class group as the publish unit, and a mixed-state clash check. Document reasoning and tradeoffs? Run `/sp.adr timetable-publish-model`

## Complexity Tracking

Not needed; there are no constitution violations.
