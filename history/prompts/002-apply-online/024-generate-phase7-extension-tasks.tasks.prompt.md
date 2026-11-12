---
id: 024
title: Generate Phase 7 Extension Tasks
stage: tasks
date: 2026-03-28
surface: agent
model: claude-opus-4-6
feature: 002-apply-online
branch: 002-apply-online
user: Shahzad Ahmed
command: /sp.tasks
labels: ["tasks", "phase7-extension", "grouped-view", "bulk-operations", "superseded", "merit-sorting"]
links:
  spec: specs/002-apply-online/spec.md
  ticket: null
  adr: null
  pr: null
files:
  - specs/002-apply-online/tasks.md
tests:
  - null
---

## Prompt

Focus on Phase 7 Extension, keep other tasks intact,

## Response snapshot

Generated 14 new tasks (T098–T111) as Phase 12 in tasks.md, keeping all existing tasks (T001–T097, Phases 1–11) intact.

**Phase 12 breakdown (7 sub-phases, 14 tasks):**
- J.1 Grouped View + Pagination: T098–T099 (refactor listApplications + ApplicationList)
- J.2 Dashboard Counts: T100–T101 (DISTINCT studentId + label updates)
- J.3 Merit Sorting: T102 (MAX marksObtained/totalMarks sort)
- J.4 Superseded Hiding: T103–T104 (NOT EXISTS filter + detail flag)
- J.5 Bulk Operations: T105–T108 (window gating, auto-selection, concurrency)
- J.6 Detail Card Redesign: T109 (radio buttons + actions at top)
- J.7 Student Portal: T110–T111 (remarks + superseded labels)

**Execution order:** T098→T099→T100+T101∥T102→T103+T104→T105–T108→T109→T110+T111

Updated: Dependencies graph, parallel opportunities, user story independence table, implementation strategy, skill reference table, and notes section.

## Outcome

- ✅ Impact: 14 actionable tasks for Phase 7 extension; existing 97 tasks preserved
- 🧪 Tests: N/A (task generation, no code changes)
- 📁 Files: specs/002-apply-online/tasks.md
- 🔁 Next prompts: /sp.implement to execute Phase 12 tasks
- 🧠 Reflection: Tasks focus on modifying 6 existing files (actions.ts, ApplicationList, ApplicationDashboard, ApplicationDetail, BulkActions, MyApplicationsList). No new files needed — this is a refactor/enhancement, not new feature creation.

## Evaluation notes (flywheel)

- Failure modes observed: None
- Graders run and results (PASS/FAIL): Format validation PASS — all tasks follow checklist format with IDs, story labels, and file paths
- Prompt variant (if applicable): N/A
- Next experiment (smallest change to try): N/A
