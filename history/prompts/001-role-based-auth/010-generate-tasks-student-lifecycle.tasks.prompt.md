---
id: 010
title: Generate Tasks Student Lifecycle Phases
stage: tasks
date: 2026-02-24
surface: agent
model: claude-opus-4-6
feature: 001-role-based-auth
branch: 001-role-based-auth
user: architect
command: /sp.tasks
labels: ["tasks", "student-lifecycle", "entity-renames", "us8", "task-generation"]
links:
  spec: specs/001-role-based-auth/spec.md
  ticket: null
  adr: null
  pr: null
files:
  - specs/001-role-based-auth/tasks.md
tests:
  - none
---

## Prompt

/sp.tasks (generate tasks for updated specs keeping completed ones intact)

## Response snapshot

Generated 43 new tasks (T107-T149) across 6 phases appended to the existing tasks.md (106 completed tasks preserved). Key findings from code analysis: profile models exist ONLY in Prisma schema with zero application code references, making renames trivially safe.

Phase breakdown:
- Phase 11: Entity Renames (7 tasks, 3 parallel) — schema-only rename of 4 *Profile models
- Phase 12: Student Model Expansion (13 tasks, 3 parallel) — 3 enums, ~15 new fields, AdmissionApplication model
- Phase 13: Registration & Admin Flow Updates (5 tasks, 2 parallel) — auto-create Student on signup/OAuth/admin
- Phase 14: Student Status Management (5 tasks, 1 parallel) — Admin status transitions with soft enforcement
- Phase 15: US8 Dashboard Views (7 tasks, 5 parallel) — 5 conditional view components + page rewrite
- Phase 16: Polish & Validation (6 tasks, 4 parallel) — seed, navigation, accessibility, security audits

Grand total: 149 tasks (106 complete + 43 new), 54 parallel opportunities.

## Outcome

- ✅ Impact: 43 executable tasks generated with exact file paths, skill references, and checkpoint criteria
- 🧪 Tests: none (task generation artifact)
- 📁 Files: specs/001-role-based-auth/tasks.md
- 🔁 Next prompts: /sp.implement to begin executing Phase 11
- 🧠 Reflection: Code analysis revealed profile models are unreferenced in app code — simplified Phase 11 significantly (no code file updates needed beyond schema)

## Evaluation notes (flywheel)

- Failure modes observed: none
- Graders run and results (PASS/FAIL): N/A — task generation
- Prompt variant (if applicable): N/A
- Next experiment (smallest change to try): Begin implementation with Phase 11
