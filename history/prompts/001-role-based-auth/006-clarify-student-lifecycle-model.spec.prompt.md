---
id: 006
title: Clarify Student Lifecycle Model
stage: spec
date: 2026-02-24
surface: agent
model: claude-opus-4-6
feature: 001-role-based-auth
branch: 001-role-based-auth
user: architect
command: /sp.clarify
labels: ["student-lifecycle", "data-model", "clarification", "status-enum"]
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

does the new model and its new attribute conflict with the running specs? Secondly also add a new field boardOrUniReg as String related spec if requried

## Response snapshot

Ran structured clarification workflow (5 questions) to resolve ambiguities introduced by the Student lifecycle model addition (US8) and its interaction with existing completed specs (US1-US7). Key clarifications:

1. **Initial StudentStatus**: Self-registered/OAuth users → `APPLICANT`. Updated US2 scenario 2, US4 scenario 1, added FR-034.
2. **boardOrUniReg field**: Nullable String on Student, populated at ENROLLED stage (board/university registration number). Added to Student entity attributes.
3. **Status transition enforcement**: Soft enforcement — warn Admin on unusual transitions, allow override with confirmation. Added FR-035 with valid transition paths.
4. **StudentProfile→Student rename**: Clean rename in one migration, no backward-compatibility aliases. Added FR-036.
5. **Admin-created students**: Auto-create Student record with `status = ADMITTED` (Admin creation implies acceptance). Added FR-037.

No conflicts with running specs — changes are additive (new enum, expanded model, new requirements FR-034–FR-037). Existing US1-US7 implementation untouched; US4/US2 acceptance scenarios updated to specify Student record creation.

## Outcome

- ✅ Impact: 5 ambiguities resolved, spec updated with FR-034 through FR-037, Student entity enriched with boardOrUniReg
- 🧪 Tests: none (spec-level clarification only)
- 📁 Files: specs/001-role-based-auth/spec.md
- 🔁 Next prompts: /sp.plan (update plan for US8 + Student model changes), /sp.tasks (generate implementation tasks)
- 🧠 Reflection: Clarification caught critical gaps — registration flow needed Student record creation logic, Admin user creation needed different default status than self-registration

## Evaluation notes (flywheel)

- Failure modes observed: none
- Graders run and results (PASS/FAIL): N/A — spec clarification
- Prompt variant (if applicable): N/A
- Next experiment (smallest change to try): Proceed to plan update incorporating all 5 clarifications
