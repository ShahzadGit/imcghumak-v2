---
id: 021
title: P3b a11y, React and code review
stage: refactor
date: 2026-12-02
surface: agent
model: claude-opus-5-5
feature: 004-academic-setup
branch: 004-academic-setup
user: ShahzadGit
command: /accessibility-compliance, /vercel-react-best-practices, /code-review-and-improve
labels: ["academic-setup", "p3b", "timetable", "accessibility", "performance", "code-review"]
links:
  spec: specs/004-academic-setup/spec.md
  ticket: null
  adr: history/adr/0003-timetable-publish-and-clash-enforcement.md
  pr: null
files:
 - app/(dashboard)/dashboard/admin/schedule/timetable/MasterGridEditor.tsx
 - app/(dashboard)/dashboard/admin/schedule/timetable/PlacementDialog.tsx
 - app/(dashboard)/dashboard/admin/schedule/timetable/TimetableClient.tsx
 - app/(dashboard)/dashboard/admin/schedule/timetable/actions.ts
 - components/timetable/PeriodGrid.tsx
 - __tests__/actions/master-grid.test.ts
 - specs/004-academic-setup/tasks.md
tests:
 - npx vitest run → 28 files, 369 passed (new: publishSections does not report a refused section's partner as also published; fails on the old code)
 - npx tsc --noEmit → clean
 - eslint on timetable, components/timetable, lib/timetable → clean
---

## Prompt

Run /accessibility-compliance on MasterGridEditor, PlacementDialog and PeriodGrid, /vercel-react-best-practices on MasterGridEditor, and /code-review-and-improve

## Response snapshot

Reviewed the P3b editor, dialog, period grid, timetable actions, the client and lib/timetable (placements, period-grid, views, my-timetable). Fixes:

- **Stale clash announcement (bug)**: the announcement effect ran in the same commit as the change, read the old report and the not-yet-pending transition, and announced "No clashes" from the previous state. The `startTransition` also didn't defer the engine, because it ran synchronously. Now the report is a `useMemo` over `useDeferredValue(placements)`; `isChecking = deferred !== placements`; a `pendingNote` state is announced only once the deferred check has caught up. Removals now go through the same path.
- **Focus loss (WCAG 2.4.3)**: Remove (from the panel or the dialog) and Update in the dialog destroyed the focused button. Focus now returns to the grid cell (directly, or through `onCloseAutoFocus` on the dialog). Cancel keeps Radix's default.
- **Errors**: server errors (validation, preview, discard) were shown in the polite status line as plain text. They now appear in a separate `role="alert"` with error styling.
- **Memoised cells were defeated**: `onKeyDown` and `onDrop` changed on every edit, and `byPlacement` was passed to every cell. The handlers are now stable through a ref (the latest handler is set in a layout effect). Cells get a primitive `clashKeys`. A custom comparator treats a cell's items as equal when the placement objects are the same; `upsert` keeps object identity. Only changed cells re-render.
- **PlacementDialog**:
  - `field.ref` is passed to both SelectTriggers, so a failed submit focuses the first invalid field.
  - The duplicate group inside the `<fieldset>` (`role="group"` plus `aria-label`) is removed.
  - Day buttons get `aria-label` with the full day name (the visible "Mon" is part of it), replacing `<abbr title>`.
  - The days error appears in its own `role="alert"`, and the unused `cn` import is gone.
- **publishSections (bug)**: `alsoPublishedSections` listed the partners of every requested section whenever any section published, including partners of refused sections. It now lists only the partners of sections that were published (`partnersOf(published)`). A regression test covers this.
- **TimetableClient**: changing the session keeps the chosen shift only if that shift has a period set in the new session.
- **PeriodGrid**: the list key includes the sections, so two items with the same course, days and room can't collide.
- No change needed:
  - PeriodGrid semantics: caption, scope, sr-only "Free", tfoot.
  - Clash cues: colour plus icon plus text.
  - Day buttons: `aria-pressed`, and they meet the 24px target size.
  - Bundle: the editor is already loaded with `next/dynamic`, and lucide is optimized by Next.
  - The pure lib modules.

## Outcome

- ✅ Impact: screen reader users hear the real clash result of each change. Focus is never lost after Remove or Update, errors are announced as alerts, the grid re-renders only the cells that changed, and the publish result names only the partners that were actually published.
- 🧪 Tests: 369/369 (one new test, which fails on the old code); tsc and lint are clean.
- 📁 Files: see the list above.
- 🔁 Next prompts: T113 remainder (`next build` with dev stopped, quickstart P3b 1–13, keyboard and NVDA passes, print preview), then commit.
- 🧠 Reflection: `startTransition` around synchronous work only lowers the priority of the state update; it does not defer the work. `useDeferredValue` with `useMemo` is the right tool, and it also gives a reliable "checking" flag.

## Evaluation notes (flywheel)

- Failure modes observed: an effect read transition-pending state in the same commit that started the transition; `memo` was defeated by unstable callbacks.
- Graders run and results (PASS/FAIL): vitest PASS, tsc PASS, eslint PASS.
- Prompt variant (if applicable): null
- Next experiment (smallest change to try): add a component test for the announcement (place → "Checking clashes…" → result).
