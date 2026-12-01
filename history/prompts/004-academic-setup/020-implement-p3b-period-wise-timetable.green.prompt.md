---
id: 020
title: Implement P3b Period-wise Timetable
stage: green
date: 2026-12-01
surface: agent
model: claude-opus-5-5
feature: 004-academic-setup
branch: 004-academic-setup
user: ShahzadGit
command: /sp.implement
labels: ["academic-setup", "p3b", "timetable", "master-grid", "placements", "schedule-menu", "period-grid"]
links:
  spec: specs/004-academic-setup/spec.md
  ticket: null
  adr: history/adr/0003-timetable-publish-and-clash-enforcement.md
  pr: null
files:
 - lib/timetable/placements.ts
 - lib/timetable/period-grid.ts
 - lib/timetable/views.ts
 - lib/timetable/my-timetable.ts
 - lib/timetable/week-grid.ts (deleted)
 - lib/schedule/tabs.ts
 - lib/schedule/legacy-redirect.ts
 - lib/route-access.ts
 - lib/academic-setup/tabs.ts
 - lib/dashboard-navigation.ts
 - lib/validations/timetable.ts
 - app/(dashboard)/dashboard/admin/schedule/{layout.tsx,page.tsx}
 - app/(dashboard)/dashboard/admin/schedule/periods/* (moved)
 - app/(dashboard)/dashboard/admin/schedule/rooms/* (moved)
 - app/(dashboard)/dashboard/admin/schedule/timetable/{actions.ts,page.tsx,TimetableClient.tsx,MasterGridEditor.tsx,PlacementDialog.tsx,print/page.tsx}
 - app/(dashboard)/dashboard/admin/schedule/timetable/TimetableEditor.tsx (deleted)
 - app/(dashboard)/dashboard/admin/academic-setup/{periods,rooms,timetable,timetable/print}/page.tsx (redirect stubs)
 - app/(dashboard)/dashboard/admin/academic-setup/AcademicSetupTabs.tsx
 - app/(dashboard)/dashboard/{faculty,student}/timetable/page.tsx
 - components/timetable/PeriodGrid.tsx
 - components/timetable/WeekGrid.tsx (deleted)
 - components/timetable/TodayClasses.tsx
 - prisma/seed.ts
 - __tests__/unit/{placements,period-grid,route-access}.test.ts
 - __tests__/actions/{master-grid,timetable,my-timetable,rooms-periods}.test.ts
 - __tests__/helpers/factories.ts
 - specs/004-academic-setup/{tasks.md,contracts/p3b-period-grid.ts}
tests:
 - npx vitest run → 28 files, 368 tests passed (new: placements 7, period-grid 5, master-grid 11, route-access +2; timetable and my-timetable ported to the new API)
 - npx tsc --noEmit → clean
 - eslint on P3b files → clean (2 pre-existing unused-variable errors in prisma/seed.ts lines 192/197 untouched)
 - next build not run (dev server running on :3000 shares .next)
---

## Prompt

/sp.implement Phase 6b

## Response snapshot

T093–T112 are implemented. For T113 the automated checks pass; `next build` and the manual checks are left for the user.

- **Pure modules**:
  - `placements.ts`: `toPlacements`, `expandPlacement` with PlacementError, `formatDays` ("Tue, Thu", "Mon–Thu"), and `groupClashesByPlacement` (strips the day from each message and collects the days).
  - `period-grid.ts`: section, teacher-load and room grids. Teacher-load rows are one per section (a combined class is its own row), with per-course, row and grand totals. Clock-range columns are used across period sets.
- **Actions** (`admin/schedule/timetable/actions.ts`):
  - `getMasterGrid` (session + level + shift).
  - `saveMasterGrid`: expands placements to per-day rows, then runs the P3 pipeline through `saveDraftForGroups` (lock → STALE → rooms → combined partners outside the grid → engine → diff → audit). CLASH failures return `byPlacement`.
  - `previewPublishSections` and `publishSections`: clash-free sections are published; the others are refused, and refused sections are retried after the others publish.
  - `discardSectionChanges` and `getSectionView` / `getTeacherView` / `getRoomView` return PeriodGrid.
  - Removed: saveSectionTimetable, publishSection, getSectionTimetable and the week-grid views.
- **UI**:
  - MasterGridEditor (dynamic import): ARIA grid of sections × periods; Enter on a free cell places a class, Enter on a used cell shows details (Edit, Move, Remove); move with the arrow keys or drag. The client engine runs in a transition; clash chips show the days; Save covers the grid; Publish all or per section, plus Discard.
  - PlacementDialog: react-hook-form + `gridPlacementSchema`. Day chips use `aria-pressed`; all days are preselected unless the weekly target is lower ("Pick N days").
  - PeriodGrid replaces WeekGrid on the views, print and My timetable pages; TodayClasses uses the per-day slots.
- **Schedule menu**:
  - The pages moved to `/dashboard/admin/schedule/*`, with a layout and tabs. The old URLs redirect and keep their query strings.
  - Route map: ADMIN and STAFF. The Admin "Schedule" item now points to the menu, and STAFF nav gains it.
- **My timetable**:
  - A teacher gets a load grid.
  - A student gets the whole section, with the elective filter dropped.
- **Seed**: Physics Practical (PHY101P, 2 periods a week). It copies PHY101's flags, so it is an elective like PHY101.

## Outcome

- ✅ Impact: timetables are built period-wise per level and shift; the views have no day columns, and days appear only on part-week classes; the Schedule menu is in place.
- 🧪 Tests: 368/368 pass.
- 📁 Files: see the list above.
- 🔁 Next prompts: restart is not needed (no schema change). Run quickstart P3b steps 1–13, the keyboard and NVDA passes, print preview and `next build` with dev stopped; then mark T113. Decide how an elective's practical gets registered (see risk).
- 🧠 Reflection: keeping per-day rows let the engine, publish and attendance stay untouched; the risk moved to the UI. A practical attached to an elective (PHY101 is an elective) is not auto-registered with it, so its class has 0 students; this needs a product decision.
