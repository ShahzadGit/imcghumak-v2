---
id: 025
title: Mark parallel electives in grid
stage: green
date: 2026-12-02
surface: agent
model: claude-opus-5-5
feature: 004-academic-setup
branch: 004-academic-setup
user: ShahzadGit
command: none
labels: ["academic-setup", "p3b", "timetable", "electives", "combined-classes", "master-grid"]
links:
  spec: specs/004-academic-setup/spec.md
  ticket: null
  adr: history/adr/0002-class-group-assignment-and-timetable-model.md
  pr: null
files:
 - lib/timetable/placements.ts
 - app/(dashboard)/dashboard/admin/schedule/timetable/MasterGridEditor.tsx
 - __tests__/unit/placements.test.ts
tests:
 - npx vitest run __tests__/unit/placements.test.ts → 10 passed (2 new; they fail before the helper exists)
 - npx tsc --noEmit → clean
 - eslint on the three files → clean
---

## Prompt

1

(The user chose option 1 from PHR 024: mark parallel electives in the grid.)

## Response snapshot

- **Helper:** `parallelElectiveKeys(items, isElective, clashKeys)` in lib/timetable/placements.ts.
  - It returns the electives in one section's cell that don't clash, and only when there are two or more.
  - Compulsory courses and clashing electives (e.g. a shared-student clash) are never marked parallel.
- **Grid cell (MasterGridEditor GridCell):**
  - A "Parallel electives" line with a split icon, and a sky left border on each parallel item.
  - The screen-reader label starts with "Parallel electives (n)."
  - The marker is computed from props the memo comparator already checks, so memoisation is unchanged.
- **Selected-cell panel:** "Parallel electives: Economics, Statistics. Each student attends the one they are registered for."
- No change to the clash rules, data or the student view.

## Outcome

- ✅ Impact: when section H has Economics and Statistics in the same period (each possibly combined with other sections), the cell reads as an intended elective split rather than a possible mistake.
- 🧪 Tests: 2 new unit tests; tsc and lint are clean.
- 📁 Files: see the list above.
- 🔁 Next prompts: try it in the browser with two electives in one section's period; options 2–4 from PHR 024 remain open.
- 🧠 Reflection: the rule is pure and tested; the UI only renders it.

## Evaluation notes (flywheel)

- Failure modes observed: none.
- Graders run and results (PASS/FAIL): vitest PASS, tsc PASS, eslint PASS.
- Prompt variant (if applicable): null
- Next experiment (smallest change to try): null
