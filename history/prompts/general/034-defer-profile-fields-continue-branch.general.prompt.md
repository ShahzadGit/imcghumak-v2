---
id: 034
title: Defer Profile Fields Continue Branch
stage: general
date: 2026-11-15
surface: agent
model: claude-opus-5-5
feature: none
branch: 002-apply-online
user: ShahzadGit
command: none (discussion only)
labels: ["planning", "scope", "student-profile", "schema", "discussion"]
links:
  spec: specs/002-apply-online/tasks.md
  ticket: null
  adr: null
  pr: null
files:
 - history/prompts/general/034-defer-profile-fields-continue-branch.general.prompt.md
tests:
 - none (discussion, no code changes)
---

## Prompt

Suggest me if i should continue the remaining tasks in this branch and let these fields to be incorporated later on, once the requied fields  are finalized. Do not alter any field.

## Response snapshot

Recommended: yes, finish 002-apply-online (remaining T083–T097: Phase 10 polish + Phase 11 tests), merge, then do
profile-field additions as a new feature branch (e.g. 003-student-profile-fields) once the field list is final.
Reasons: remaining tasks are mostly independent of the new fields; additions will be additive nullable columns
(cheap migration, no real data yet); tests from Phase 11 become a safety net for the later change.
Caveats: T091/T093/T095/T097 touch profile fields — build them on a shared seed factory and keep
profile-completeness logic in one function (computeTabCompletion) so new required fields change one place;
decide the Guardian-vs-Parent modelling question before go-live because it is the only structural change.
Optionally fix the two cheap visibility gaps (lastInstitute, admin ApplicationDetail missing fields) later too.

## Outcome

- ✅ Impact: Scope decision clarified; no code or schema altered
- 🧪 Tests: none
- 📁 Files: this PHR only
- 🔁 Next prompts: continue T083 onward; later `/sp.specify` for student profile fields
- 🧠 Reflection: earlier inspection turn (profile field gaps) had no PHR at user request

## Evaluation notes (flywheel)

- Failure modes observed: none
- Graders run and results (PASS/FAIL): n/a
- Prompt variant (if applicable): n/a
- Next experiment (smallest change to try): n/a
