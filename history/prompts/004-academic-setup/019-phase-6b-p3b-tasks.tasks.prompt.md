---
id: 019
title: Phase 6b P3b Tasks
stage: tasks
date: 2026-12-01
surface: agent
model: claude-opus-5-5
feature: 004-academic-setup
branch: 004-academic-setup
user: ShahzadGit
command: /sp.tasks
labels: ["academic-setup", "p3b", "tasks", "master-grid", "schedule-menu"]
links:
  spec: specs/004-academic-setup/spec.md
  ticket: null
  adr: history/adr/0003-timetable-publish-and-clash-enforcement.md
  pr: null
files:
 - specs/004-academic-setup/tasks.md
tests:
 - none (task generation only)
---

## Prompt

/sp.tasks Append Phase 6b (P3b period-wise master grid and Schedule menu) to the existing specs/004-academic-setup/tasks.md, from spec 2026-12-01 clarifications, research D9, contracts/p3b-period-grid.ts and quickstart P3b. Keep T001–T086 as they are; mark T087 as superseded by the P3b checks; number new tasks after T089 (T090+), placed before Phase 7; tests first; skill annotations per phase and update the skill reference table, dependencies and summary.

## Response snapshot

Phase 6b is added before Phase 7 as T093–T113: 21 tasks, 5 of them tests. Polish already used T090–T092, so the new IDs start at T093.

- Tests first: T093 placements, T094 period grid, T095 master-grid integration, T096 my-timetable update, T097 route access.
- Schedule move: T098 (git mv, tabs, layout, redirect stubs) and T099 (middleware, nav).
- Pure logic: T100 placements and T101 period-grid.
- Actions: T102 getMasterGrid, T103 saveMasterGrid (refactored into saveDraftForGroups), T104 publishSections, T105 PeriodGrid views.
- UI: T106 PeriodGrid, T107 PlacementDialog, T108 MasterGridEditor, T109 view switcher and print.
- T110 seed (Physics Practical) and factories.
- US8: T111 my-timetable and T112 the pages.
- T113 checks and commit.

T087 is marked superseded by T113. The dependency graph, parallel examples, strategy, summary (113 tasks, 21 tests) and skill table are updated, with a skill annotation block in Phase 6b.

## Outcome

- ✅ Impact: Phase 6b is ready for /sp.implement and needs no migration.
- 🧪 Tests: 5 test tasks are planned (T093–T097).
- 📁 Files: tasks.md.
- 🔁 Next prompts: /sp.implement Phase 6b.
- 🧠 Reflection: the user's "T090+" collided with the existing Polish IDs, so numbering continues at T093 and the execution order is documented in Dependencies.
