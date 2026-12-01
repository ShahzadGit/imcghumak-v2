---
id: 015
title: Implement P3 Timetable
stage: green
date: 2026-12-01
surface: agent
model: claude-opus-5-5
feature: 004-academic-setup
branch: 004-academic-setup
user: ShahzadGit
command: /sp.implement
labels: ["academic-setup", "p3", "timetable", "clash-engine", "periods", "rooms", "publish", "migration"]
links:
  spec: specs/004-academic-setup/spec.md
  ticket: null
  adr: history/adr/0003-timetable-publish-and-clash-enforcement.md
  pr: null
files:
 - prisma/schema.prisma
 - prisma/migrations/20261201181428_004_p3_timetable/migration.sql
 - prisma/rollbacks/004_p3_timetable.down.sql
 - prisma/seed.ts
 - lib/timetable/time.ts
 - lib/timetable/clash-engine.ts
 - lib/timetable/slots.ts
 - lib/timetable/context.ts
 - lib/timetable/recheck.ts
 - lib/timetable/week-grid.ts
 - lib/timetable/views.ts
 - lib/timetable/my-timetable.ts
 - lib/timetable/action-utils.ts
 - lib/validations/timetable.ts
 - lib/validations/rooms.ts
 - lib/academic-setup/class-groups.ts
 - lib/academic-setup/tabs.ts
 - lib/audit.ts
 - lib/dashboard-navigation.ts
 - app/(dashboard)/dashboard/admin/academic-setup/periods/{actions.ts,page.tsx,PeriodsClient.tsx,PeriodSetForm.tsx}
 - app/(dashboard)/dashboard/admin/academic-setup/rooms/{actions.ts,page.tsx,RoomsClient.tsx,RoomForm.tsx}
 - app/(dashboard)/dashboard/admin/academic-setup/timetable/{actions.ts,page.tsx,TimetableClient.tsx,TimetableEditor.tsx}
 - app/(dashboard)/dashboard/admin/academic-setup/timetable/print/{page.tsx,PrintButton.tsx}
 - app/(dashboard)/dashboard/admin/academic-setup/faculty-assignment/{actions.ts,CellDialog.tsx,CombinedClassDialog.tsx}
 - app/(dashboard)/dashboard/admin/academic-setup/students/{actions.ts,ChangeElectivesDialog.tsx,ChangeDisciplineDialog.tsx}
 - app/(dashboard)/dashboard/admin/academic-setup/sectioning/SectioningBoard.tsx
 - app/(dashboard)/dashboard/faculty/{page.tsx,timetable/page.tsx}
 - app/(dashboard)/dashboard/student/{page.tsx,timetable/page.tsx}
 - components/timetable/{WeekGrid.tsx,TodayClasses.tsx}
 - components/dashboard/student/AcademicView.tsx
 - __tests__/helpers/factories.ts
 - __tests__/unit/{time.test.ts,clash-engine.test.ts}
 - __tests__/actions/{rooms-periods.test.ts,timetable.test.ts,my-timetable.test.ts}
 - specs/004-academic-setup/{tasks.md,data-model.md,contracts/p3-timetable.ts}
tests:
 - npx vitest run → 25 files, 343 tests passed (new: time 8, clash-engine 19 incl. 2,500-entry benchmark < 50 ms, rooms-periods 12, timetable 14, my-timetable 6)
 - npx tsc --noEmit → clean
 - eslint on P3 files → clean (pre-existing unused userId in student/page.tsx untouched)
 - npx next build --no-lint → compiled; timetable page 154 kB first load (editor in a dynamic chunk)
 - Migration + rollback + re-migration on a temp DB restored from the pre-P3 dump (2 injected legacy rows preserved); drift check empty
---

## Prompt

/sp.implement Phase 6

## Response snapshot

Phase 6 = P3 (T060–T087). T060–T086 are implemented. T087's automated checks pass; the manual quickstart P3 steps 1–12, the keyboard and NVDA passes, the print preview and the skill passes are left for the user.

- **Migration `004_p3_timetable`** (backup → preflight: timetable_entries 0 rows → hand-edited `migrate diff` SQL → `migrate deploy`):
  - New tables: PeriodSet/Period, Shift/ShiftSchedule, RoomType (Classroom, Lab, Hall seeded)/Room; new columns `Program.defaultShiftId` and `Section.shiftId`.
  - The old `timetable_entries` table is renamed to `timetable_entries_legacy` (FKs and indexes dropped; pkey and sequence renamed) and kept as a relation-free `TimetableEntryLegacy` model.
  - The new `TimetableEntry` has classGroupId, a period, copied minutes, a room, and status DRAFT/PUBLISHED. The rollback is tested.
- **Clash engine** (`lib/timetable/clash-engine.ts`): pure; day-bucketed sweep.
  - Hard clashes: TEACHER, ROOM, SECTION (when a compulsory course is involved), STUDENT (with a count). Entries of the same group never clash, which is the combined-class exemption. Student overlap is only computed when the two groups share a section.
  - Warnings: weekly target ("4 of 6"), teacher daily limit, consecutive periods, room capacity, room inactive, no teacher, teacher inactive.
  - The 2,500-entry benchmark runs well under 50 ms.
- **Server** (`context.ts` and the actions):
  - Context is built in a fixed number of queries; a section's period set resolves to its own shift, then the program default, then none.
  - Save runs in one transaction: lock the session row → version check (STALE) → period, break and room checks → combined member period sets cover the time → engine (CLASH, with the report) → DRAFT diff → one audit row per entry change.
  - Publish copies DRAFT to PUBLISHED for the section's groups. It needs `acknowledgeCombined` and checks the mixed state for clashes first. Discard copies PUBLISHED back over DRAFT.
  - Teacher and room views; a print page (A4 landscape).
- **Re-check triggers (FR-059)**:
  - These actions now return `newClashCount` (announced in the UI): assignTeacher, unassignTeacher, savePeriodSet time changes, changeElectives and changeDiscipline.
  - Room deactivation returns `flaggedEntries`.
  - Combined-class merges return the real `droppedDraftEntries`.
  - The load panel shows scheduled periods.
- **UI**:
  - Periods & shifts page: set editor with an inline overlap check, a confirmation before moving entries, shifts with a per-session schedule, program defaults and section overrides.
  - Rooms page: room types, a filterable table and the form.
  - TimetableEditor, loaded with next/dynamic: an ARIA grid with roving focus, Pick → arrows → Enter placement plus drag and drop, the client engine running in a transition, clash cells with colour, icon and text, a polite live region, a required room per entry, Save/Publish/Discard and the combined-class confirmation.
  - Shared WeekGrid: a semantic table with print CSS.
  - My timetable pages for FACULTY and for ENROLLED students, nav items, and "today's classes" cards.
- **Seed**: HSSC Morning (P1–P7 plus a break) and BS Evening; Morning and Evening shifts linked to the active session; HSSC defaults to Morning; rooms R-101, R-102 and Lab-1.

## Outcome

- ✅ Impact: timetables can be built per section with live and server-enforced clash checks; publishing is per section (with combined partners); faculty and enrolled students see published timetables.
- 🧪 Tests: 343/343 pass; benchmark meets SC-006.
- 📁 Files: see the list above.
- 🔁 Next prompts: restart `npm run dev` (new Prisma client); run quickstart P3 steps 1–12, the keyboard and NVDA passes of the editor and the print preview; then mark T087 done. After that, Phase 7 (T088–T089).
- 🧠 Reflection: the publish unit is the class group, so publish and discard must lock the session like save does. Otherwise a concurrent save of a combined partner could slip between the mixed-state check and the copy.
