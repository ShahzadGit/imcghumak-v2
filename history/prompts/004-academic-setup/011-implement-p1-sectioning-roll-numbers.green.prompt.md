---
id: 011
title: Implement P1 Sectioning and Roll Numbers
stage: green
date: 2026-11-30
surface: agent
model: claude-opus-5-5
feature: 004-academic-setup
branch: 004-academic-setup
user: ShahzadGit
command: /sp.implement
labels: ["academic-setup", "p1", "sectioning", "roll-numbers", "formats", "migration", "concurrency"]
links:
  spec: specs/004-academic-setup/spec.md
  ticket: null
  adr: history/adr/0001-roll-number-identity-and-counter.md
  pr: null
files:
 - prisma/schema.prisma
 - prisma/migrations/20261130183847_004_p1_roll_numbers/migration.sql
 - prisma/rollbacks/004_p1_roll_numbers.down.sql
 - prisma/scripts/preflight-004-p1.ts
 - prisma/seed.ts
 - lib/audit.ts
 - lib/academic-setup/types.ts
 - lib/academic-setup/tabs.ts
 - lib/academic-setup/roll-number.ts
 - lib/academic-setup/combinations.ts
 - lib/academic-setup/intake.ts
 - lib/validations/sectioning.ts
 - lib/validations/roll-number.ts
 - app/(dashboard)/dashboard/admin/academic/sections/actions.ts
 - app/(dashboard)/dashboard/admin/academic-setup/IntakePicker.tsx
 - app/(dashboard)/dashboard/admin/academic-setup/sectioning/actions.ts
 - app/(dashboard)/dashboard/admin/academic-setup/sectioning/page.tsx
 - app/(dashboard)/dashboard/admin/academic-setup/sectioning/SectioningBoard.tsx
 - app/(dashboard)/dashboard/admin/academic-setup/roll-numbers/actions.ts
 - app/(dashboard)/dashboard/admin/academic-setup/roll-numbers/page.tsx
 - app/(dashboard)/dashboard/admin/academic-setup/roll-numbers/RollNumbersClient.tsx
 - app/(dashboard)/dashboard/admin/academic-setup/roll-number-formats/actions.ts
 - app/(dashboard)/dashboard/admin/academic-setup/roll-number-formats/page.tsx
 - app/(dashboard)/dashboard/admin/academic-setup/roll-number-formats/FormatsClient.tsx
 - app/(dashboard)/dashboard/admin/academic-setup/roll-number-formats/FormatEditor.tsx
 - app/(dashboard)/dashboard/admin/academic-setup/students/actions.ts
 - app/(dashboard)/dashboard/admin/academic-setup/students/ElectiveChecklist.tsx
 - app/(dashboard)/dashboard/admin/academic-setup/students/ChangeElectivesDialog.tsx
 - app/(dashboard)/dashboard/admin/academic-setup/students/ChangeDisciplineDialog.tsx
 - __tests__/helpers/factories.ts
 - __tests__/unit/roll-number-format.test.ts
 - __tests__/actions/sectioning.test.ts
 - __tests__/actions/roll-numbers.test.ts
 - __tests__/actions/academic.test.ts
 - specs/004-academic-setup/tasks.md
tests:
 - npx vitest run → 18 files, 262 tests passed (new: format/combination unit 23, sectioning 10, roll numbers 12; section test updated for global names)
 - npx tsc --noEmit → clean
 - eslint on all P1 files → clean (pre-existing seed.ts unused-variable errors untouched)
 - Preflight script → no duplicate section names, no roll-number collisions
 - Migration up → down on a restored DB copy; backfill checked with injected legacy numbers
 - next build skipped (the user's dev server was using .next)
---

## Prompt

/sp.implement Phase 4

## Response snapshot

Phase 4 = P1 (T029–T049). T029–T048 are implemented. T049's automated checks pass; the manual quickstart steps and the NVDA pass are still open.

- **Migration `004_p1_roll_numbers`**
  - Steps: preflight script, pg_dump, SQL generated with `migrate diff` (`migrate dev` refuses non-interactive shells), backfill appended, applied with `migrate deploy`.
  - Schema: `Student.rollNumber @unique`; new RollNumberRecord, Counter, Format, SectioningLock and PendingPlacement tables plus the PlacementKind enum; global `Section.name @unique`.
  - The backfill copies unique legacy enrollment numbers into `Student.rollNumber` as `isLegacy` records. Rollback tested.
- **Existing section CRUD**: looks names up globally and maps P2002 to "name taken".
- **Pure logic**:
  - `renderRollNumber` and `validateFormat`: required tokens, no repeats, width 2–6, and a duplicate check when no PROGRAM token is used.
  - `combinationKey`, `groupByCombination`, and merit/name comparators.
- **Serial allocation**: `allocateSerials` is a single `INSERT … ON CONFLICT DO UPDATE RETURNING` on a row-locked counter. Generation also locks the intake's lock row FOR UPDATE before reading candidates, so parallel runs can neither overlap serials nor number a student twice. Both cases are tested.
- **Actions**:
  - Sectioning board (combination groups, mix breakdown, pending).
  - Section assignment preview/apply for COMBINATION, FIRST_N and PICK; picking releases pending students.
  - Move within the same level and discipline; lock and unlock, with unlock refused after the first run.
  - Mark and resolve pending with a required remark (`openKey` allows one open item per kind).
  - Roll-number preview and generate (skipped students listed with reasons, late students get the next serials, an explicit pick releases a pending student).
  - Discipline change with KEEP or REISSUE (keeps the original admission year, retires the old record) and elective change (keeps section and roll number, re-activates dropped rows).
  - Format list, preview and save (ADMIN only; CONFLICT names the other program and code; PRECONDITION until issued numbers are acknowledged).
- **UI**:
  - Intake picker.
  - Sectioning board: tabs, a keyboard-operable selection, an assign panel with preview, move, pending, a lock confirmation, and the change dialogs.
  - Roll-numbers page: lock status, order, preview and skipped list, issued list with search.
  - Formats page: read-only for STAFF; the editor has up/down token ordering and a live preview using the same validators.
  - Dialogs use react-hook-form with `zodResolver`.
- **Seed**: ADP and BS formats include PROGRAM (they share URD). A 75-student enrolled, unsectioned ICS intake for the quickstart.

## Outcome

- ✅ Impact: P1 works end to end at the automated level; roll numbers are permanent, unique and concurrency-safe.
- 🧪 Tests: 262/262 passed.
- 📁 Files: see the list above.
- 🔁 Next prompts: restart `npm run dev` (the Prisma client changed), run quickstart P1 steps 1–12 plus an NVDA pass, then mark T049 done. After that, /sp.implement Phase 5 (P2, T050–T059).
- 🧠 Reflection: the obvious upsert-and-retry allocation would have failed inside an interactive transaction, because a P2002 aborts it, and it would still let two runs number the same student. Locking the intake row first is what makes "two runs at once" safe.
