---
id: 007
title: Task Generation Apply Online
stage: tasks
date: 2026-03-20
surface: agent
model: claude-opus-4-6
feature: 002-apply-online
branch: main
user: Shahzad Ahmed
command: /sp.tasks
labels: ["task-generation", "88-tasks", "10-phases", "dependency-graph"]
links:
  spec: specs/002-apply-online/spec.md
  ticket: null
  adr: null
  pr: null
files:
  - specs/002-apply-online/tasks.md
tests:
  - none (task generation only — tests not requested)
---

## Prompt

/sp.tasks (no additional user input)

## Response snapshot

Generated 88 tasks organized into 10 phases, mapped to 8 user stories from the spec. All tasks follow the strict checklist format with task IDs (T001–T088), [P] markers for parallelizable tasks, [Story] labels, and exact file paths.

**Task breakdown by phase:**
- Phase 1 (Setup): 5 tasks — validation schemas (all parallel)
- Phase 2 (Schema Migration): 13 tasks — foundational, blocks all stories
- Phase 3 (US1 Lookup Data): 20 tasks — Programs, Disciplines, Courses, Sections, Sessions CRUD
- Phase 4 (US3A Student Profile): 8 tasks — tabbed profile with independent saves
- Phase 5 (US2 Admission Windows): 5 tasks — window CRUD + lifecycle
- Phase 6 (US3/4/8 Student Application): 10 tasks — browse, apply, view outcomes
- Phase 7 (US5/6 Admin Applications): 9 tasks — dashboard, filtering, processing, bulk ops
- Phase 8 (US5A Manual Entry): 7 tasks — manual admission + claim flow
- Phase 9 (US7 Merit List): 3 tasks — merit generation + bulk approve
- Phase 10 (Polish): 8 tasks — navigation, dashboard integration, validation

**Key features:**
- Dependency graph showing phase execution order
- Parallel opportunities identified (Phase 3+4 parallel, Phase 8+9 parallel)
- User story independence table
- Parallel execution examples per phase
- MVP strategy: Phases 1–5 deliver basic admin setup + student profiles
- All tasks reference exact file paths and follow ActionResult pattern

## Outcome

- ✅ Impact: 88 actionable tasks with full dependency graph, parallel opportunities, and MVP-first implementation strategy. Each task is specific enough for autonomous LLM execution.
- 🧪 Tests: Not included (not requested in spec)
- 📁 Files: specs/002-apply-online/tasks.md created
- 🔁 Next prompts: /sp.implement to begin execution, or /sp.analyze for cross-artifact consistency check
- 🧠 Reflection: The 8 user stories map cleanly to 10 phases (with setup and polish phases added). Phase 3 (US1) has the most tasks (20) due to 5 entity types each needing CRUD actions + forms + lists + pages. The dependency chain is linear but with parallel opportunities at Phase 3+4 and Phase 8+9.

## Evaluation notes (flywheel)

- Failure modes observed: check-prerequisites.ps1 continues to resolve to specs/main/ — used correct path directly. No other issues.
- Graders run and results (PASS/FAIL): Format validation PASS — all 88 tasks follow `- [ ] [ID] [P?] [Story?] Description with file path` format. Completeness PASS — every user story has all needed tasks (validations, server actions, components, pages). Dependency PASS — phase order respects data dependencies.
- Prompt variant (if applicable): Default /sp.tasks invocation.
- Next experiment (smallest change to try): Consider adding task effort estimates (S/M/L) to help with sprint planning.
