---
id: 009
title: Plan Update Student Lifecycle Phases
stage: plan
date: 2026-02-24
surface: agent
model: claude-opus-4-6
feature: 001-role-based-auth
branch: 001-role-based-auth
user: architect
command: /sp.plan
labels: ["plan", "student-lifecycle", "entity-renames", "schema-migration", "us8"]
links:
  spec: specs/001-role-based-auth/spec.md
  ticket: null
  adr: null
  pr: null
files:
  - specs/001-role-based-auth/plan.md
tests:
  - none
---

## Prompt

for the updated specs keeping the completed ones intact

## Response snapshot

Updated the implementation plan preserving all 10 completed phases (106 tasks, US1-US7) and adding 6 new phases:

- **Phase 11**: Entity Renames — `StudentProfile→Student`, `FacultyProfile→Faculty`, `ParentProfile→Parent`, `StaffProfile→Staff` in single migration. ~8 tasks.
- **Phase 12**: Student Model Expansion — `StudentStatus` enum (8 states), `AdmissionApplication` model, `Gender` enum, `ApplicationStatus` enum, ~15 new fields on Student. ~6 tasks.
- **Phase 13**: Registration & Admin Flow Updates — auto-create Student records on signup (APPLICANT), OAuth (APPLICANT), admin creation (ADMITTED). ~6 tasks.
- **Phase 14**: Student Status Management — Admin UI for status transitions with soft enforcement warnings and override confirmation. ~6 tasks.
- **Phase 15**: US8 Dashboard Views — Single page with conditional rendering: ApplicationView, AdmittedView, AcademicView, AlumniView, StatusNoticeView. ~8 tasks.
- **Phase 16**: Polish — Seed updates, navigation, accessibility/security audits. ~5 tasks.

Total: ~39 new tasks, ~145 grand total. Execution order: 11→12→13+14 (parallel)→15→16.

## Outcome

- ✅ Impact: Full implementation plan for Student lifecycle feature with 6 new phases
- 🧪 Tests: none (plan-level artifact)
- 📁 Files: specs/001-role-based-auth/plan.md
- 🔁 Next prompts: /sp.tasks to generate detailed implementation tasks for Phases 11-16
- 🧠 Reflection: Setup script overwrote existing plan (not in git). Recovered from conversation context. Should commit plan.md to avoid future loss.

## Evaluation notes (flywheel)

- Failure modes observed: setup-plan.ps1 overwrote existing plan.md (file was untracked). Recovered from conversation context.
- Graders run and results (PASS/FAIL): N/A — plan artifact
- Prompt variant (if applicable): N/A
- Next experiment (smallest change to try): Commit plan.md before running setup scripts
