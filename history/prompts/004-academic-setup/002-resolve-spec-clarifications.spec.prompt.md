---
id: 002
title: Resolve Spec Clarifications
stage: spec
date: 2026-11-29
surface: agent
model: claude-opus-5-5
feature: 004-academic-setup
branch: 004-academic-setup
user: ShahzadGit
command: /sp.specify (clarification answers)
labels: ["academic-setup", "roll-numbers", "timetable", "dashboard", "clarification"]
links:
  spec: specs/004-academic-setup/spec.md
  ticket: null
  adr: null
  pr: null
files:
 - specs/004-academic-setup/spec.md
 - specs/004-academic-setup/checklists/requirements.md
 - history/prompts/004-academic-setup/002-resolve-spec-clarifications.spec.prompt.md
tests:
 - Spec quality checklist: all items pass, no [NEEDS CLARIFICATION] markers remain
---

## Prompt

Q1: A, Q2: A

## Response snapshot

Q1 A: a student who changes discipline keeps their existing roll number (edge case updated). Q2 A: added User Story 8 (P3), in which teachers and enrolled students see a read-only "My timetable" on their dashboards (students see only their registered electives; a combined class shows once with all its sections), plus FR-060 and FR-061. Checklist updated; all items pass.

## Outcome

- ✅ Impact: Spec has no open markers and is ready for /sp.clarify or /sp.plan.
- 🧪 Tests: Checklist fully passing.
- 📁 Files: spec.md, checklists/requirements.md, this PHR.
- 🔁 Next prompts: /sp.clarify (optional) → /sp.plan.
- 🧠 Reflection: The student "My timetable" relies on the per-student elective filtering the clash checker also needs, so the plan can share that logic.
