---
id: 013
title: Implement P2 Teacher Assignment
stage: green
date: 2026-11-30
surface: agent
model: claude-opus-5-5
feature: 004-academic-setup
branch: 004-academic-setup
user: ShahzadGit
command: /sp.implement
labels: ["academic-setup", "p2", "teacher-assignment", "combined-classes", "migration", "concurrency"]
links:
  spec: specs/004-academic-setup/spec.md
  ticket: null
  adr: history/adr/0002-class-group-assignment-and-timetable-model.md
  pr: null
files:
 - prisma/schema.prisma
 - prisma/migrations/20261130213426_004_p2_class_groups/migration.sql
 - prisma/rollbacks/004_p2_class_groups.down.sql
 - prisma/scripts/preflight-004-p2.ts
 - prisma/seed.ts
 - lib/academic-setup/class-groups.ts
 - lib/academic-setup/tabs.ts
 - lib/validations/assignment.ts
 - app/(dashboard)/dashboard/admin/academic-setup/faculty-assignment/actions.ts
 - app/(dashboard)/dashboard/admin/academic-setup/faculty-assignment/page.tsx
 - app/(dashboard)/dashboard/admin/academic-setup/faculty-assignment/FacultyAssignmentClient.tsx
 - app/(dashboard)/dashboard/admin/academic-setup/faculty-assignment/AssignmentGrid.tsx
 - app/(dashboard)/dashboard/admin/academic-setup/faculty-assignment/CellDialog.tsx
 - app/(dashboard)/dashboard/admin/academic-setup/faculty-assignment/CombinedClassDialog.tsx
 - app/(dashboard)/dashboard/admin/academic-setup/faculty-assignment/LoadPanel.tsx
 - app/(dashboard)/dashboard/admin/academic-setup/faculty-assignment/SettingsForm.tsx
 - app/(dashboard)/dashboard/admin/academic-setup/faculty-assignment/CourseTargetDialog.tsx
 - __tests__/helpers/factories.ts
 - __tests__/unit/group-members.test.ts
 - __tests__/actions/faculty-assignment.test.ts
 - specs/004-academic-setup/tasks.md
 - specs/003-attendance/spec.md (on branch 003-attendance, commit bdd6901)
tests:
 - npx vitest run → 20 files, 284 tests passed (new: group-members unit 10, faculty-assignment 12)
 - npx tsc --noEmit → clean
 - eslint on P2 files → clean (pre-existing seed.ts unused-variable errors untouched)
 - Preflight → 0 assignments, no duplicates, no level mismatches
 - Migration + rollback on a restored temp DB with injected duplicate ACTIVE rows and X→Y→X history
---

## Prompt

/sp.implement Phase 5

## Response snapshot

Phase 5 = P2 (T050–T059). T050–T058 are implemented. T059's automated checks pass; the manual quickstart P2 steps and the NVDA pass are still open.

- **Migration `004_p2_class_groups`**
  - Steps: pg_dump, preflight, SQL generated with `migrate diff`, backfill appended, applied with `migrate deploy`.
  - Schema: ClassGroup and ClassGroupSection (unique per course, section and session); `AssignedCourse.classGroupId` and `activeKey @unique`; the old four-column unique dropped and replaced by an index; the AcademicSettings row (30 periods per week, 6 per day); `Course.weeklyPeriods` and `needsConsecutivePeriods`.
  - Backfill: the newest ACTIVE row keeps the activeKey, other ACTIVE duplicates become INACTIVE, and every course-section gets a single-section group.
  - Rollback: removes the X→Y→X duplicates (re-pointing attendance), then restores the old unique. Tested on a temp DB.
- **Library**: `class-groups.ts` has the pure `selectGroupMembers` (D2) and `computePlannedLoad` (a combined class counts once), plus `ensureGroup`, `lockSections`, `groupMembers` and `teacherLoad`.
- **Actions**:
  - Grid with derived student counts, flagged deactivated teachers and load; history.
  - `assignTeacher`: transfers the old rows and creates new ACTIVE rows for every member section, with an audit row. Sections are row-locked first, and P2002/P2034 is retried once.
  - `unassignTeacher` sets the rows INACTIVE.
  - `createCombinedClass` reuses the lowest existing group and merges the others. CONFLICT if a section is already combined with sections outside the request.
  - `updateCombinedClass`: added sections get the group's teacher; removed sections become normal classes and keep their teacher; one section left turns it back into a normal class.
  - Settings (ADMIN) and course targets (ADMIN and STAFF).
- **UI**:
  - An ARIA grid with a roving tabindex (arrows, Home/End, Ctrl+Home/End, Enter).
  - A per-cell dialog with a teacher Select, history and remove.
  - The combined-class dialog (create/edit) and the course-target dialog, both react-hook-form with zodResolver.
  - Load panel (over the limit shown with an icon and text) and the settings form. STAFF is read-only.
- **Seed**: ICS weekly targets (PHY101 and CS101 marked as labs), 5 sample teachers (Faculty@123) plus a profile for the test faculty, and 14 assignments for sections B and D, with STS101 combined across B + D.
- **003 spec**: FR-005 and Dependencies now point to ClassGroup/AssignedCourse (activeKey) and PUBLISHED entries, and 003 is marked unblocked after P2.

## Outcome

- ✅ Impact: every course-section has at most one active teacher (enforced by the database), history is kept, and combined classes work. 003-attendance is unblocked.
- 🧪 Tests: 284/284 passed. The integration tests caught a bug where combining B+C silently grew an existing A+B class; it is fixed.
- 📁 Files: see the list above.
- 🔁 Next prompts: restart `npm run dev`, run quickstart P2 steps 1–5 plus an NVDA pass of the grid, then mark T059 done. After that, /sp.implement Phase 6 (P3).
- 🧠 Reflection: reusing an existing group as the merge target bypasses an "outside sections" check that only looks at the other groups. The check has to cover every group touched, including the target.
