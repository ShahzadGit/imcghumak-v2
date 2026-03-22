---
id: 001
title: Clarify Course Discipline Scope
stage: spec
date: 2026-03-19
surface: agent
model: claude-opus-4-6
feature: 002-apply-online
branch: main
user: Shahzad Ahmed
command: /sp.clarify
labels: ["courses", "disciplines", "many-to-many", "elective-selection", "schema-change"]
links:
  spec: specs/002-apply-online/spec.md
  ticket: null
  adr: null
  pr: null
files:
  - specs/002-apply-online/spec.md
tests:
  - none (spec clarification only)
---

## Prompt

Is the above concern is addressed in the specs(apply-online), like Admin adding program/discipline specific courses (lookup table), student only seeing the available courses in his/her selected discipline?

## Response snapshot

Identified that Course management was entirely absent from the spec despite the schema supporting it. Ran 5 clarification questions:

1. Course CRUD included in US1; courses can belong to multiple disciplines (many-to-many via new CourseDiscipline join table) — replaces single Course.disciplineId FK.
2. `isCompulsory` stays global on Course model (not per-discipline).
3. Students select elective courses during application (per discipline per preference), not post-enrollment.
4. Compulsory courses auto-included; electives bounded by Admin-configurable min/max.
5. Min/max elective limits configured on ProgramDiscipline (structural, set once, inherited by all windows).

Updated spec with: 3 new acceptance scenarios in US1 (course CRUD), course visibility in US3, elective selection flow in US4 (10 scenarios), 7 new FRs (FR-007 through FR-009 for course management, FR-023 through FR-026 for course selection), 2 new key entities (CourseDiscipline, ApplicationCourseSelection), updated ProgramDiscipline with minElectives/maxElectives, 3 new edge cases, 2 new success criteria, and Clarifications session section.

## Outcome

- ✅ Impact: Major spec gap closed — course management and elective selection now fully specified with 44 FRs (up from 37)
- 🧪 Tests: none (spec clarification only)
- 📁 Files: specs/002-apply-online/spec.md updated
- 🔁 Next prompts: /sp.plan to generate implementation plan, or schema update to add CourseDiscipline + ApplicationCourseSelection models
- 🧠 Reflection: Course-discipline relationship was a blind spot because the original spec was drafted from the admission workflow perspective, not the academic catalog perspective. The many-to-many requirement (one course in multiple disciplines) was only surfaced by the user's domain knowledge.

## Evaluation notes (flywheel)

- Failure modes observed: Spec had complete coverage for admission workflow but missed the course catalog dimension entirely
- Graders run and results (PASS/FAIL): Manual review PASS — no unresolved placeholders, FR numbering sequential, Clarifications section properly structured
- Prompt variant (if applicable): n/a
- Next experiment (smallest change to try): During spec drafting, cross-check all schema entities against spec Key Entities to catch missing coverage
