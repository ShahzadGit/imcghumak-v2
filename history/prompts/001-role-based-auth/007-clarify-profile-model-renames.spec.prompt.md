---
id: 007
title: Clarify Profile Model Renames
stage: spec
date: 2026-02-24
surface: agent
model: claude-opus-4-6
feature: 001-role-based-auth
branch: 001-role-based-auth
user: architect
command: /sp.clarify
labels: ["data-model", "rename", "terminology", "consistency"]
links:
  spec: specs/001-role-based-auth/spec.md
  ticket: null
  adr: null
  pr: null
files:
  - specs/001-role-based-auth/spec.md
tests:
  - none
---

## Prompt

Some other models have also names like FacultyProfile instead of just Faculty, ParentProfile instead of just Parent and StaffProfile instead of just. Should they also be addressed in the current loop of update

## Response snapshot

Ran clarification workflow (1 question). The user confirmed that all three remaining profile models should be renamed consistently with the StudentProfile→Student rename:

1. `FacultyProfile` → `Faculty` — will grow to include courses, assigned courses, attendance, results, timetable relations
2. `ParentProfile` → `Parent` — will grow to include children (Student[]) relation
3. `StaffProfile` → `Staff` — entity, not just a profile extension

All four renames (including Student) will happen in a single clean migration per FR-036 (updated to cover all four). Key Entities section updated with renamed entities and future relation notes. No backward-compatibility aliases.

## Outcome

- ✅ Impact: FR-036 expanded to cover all 4 profile→entity renames, Key Entities section updated
- 🧪 Tests: none (spec-level clarification only)
- 📁 Files: specs/001-role-based-auth/spec.md
- 🔁 Next prompts: /sp.plan (update plan with model renames + US8 implementation)
- 🧠 Reflection: Good catch by user — inconsistent naming across role models would have caused confusion during implementation. Addressing all four in one migration is cleanest.

## Evaluation notes (flywheel)

- Failure modes observed: none
- Graders run and results (PASS/FAIL): N/A — spec clarification
- Prompt variant (if applicable): N/A
- Next experiment (smallest change to try): Proceed to plan update
