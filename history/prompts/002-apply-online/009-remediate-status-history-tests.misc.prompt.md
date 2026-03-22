---
id: 009
title: Remediate Status History and Tests
stage: misc
date: 2026-03-22
surface: agent
model: claude-opus-4-6
feature: 002-apply-online
branch: main
user: Shahzad Ahmed
command: remediate
labels: ["remediation", "status-history", "audit-trail", "testing", "constitution-compliance"]
links:
  spec: specs/002-apply-online/spec.md
  ticket: null
  adr: null
  pr: null
files:
  - specs/002-apply-online/spec.md
  - specs/002-apply-online/plan.md
  - specs/002-apply-online/data-model.md
  - specs/002-apply-online/tasks.md
  - specs/002-apply-online/contracts/admin-applications.ts
tests:
  - none (artifact remediation only)
---

## Prompt

Remediate all three (E1, E2, D1) — referring to findings from /sp.analyze cross-artifact consistency check:
- E1 (MEDIUM): SC-010 "status changes tracked" has no audit model
- E2 (MEDIUM): US5 scenario 9 "status history" has no data model support
- D1 (MEDIUM): Constitution Art. II requires tests but tasks.md omits them

## Response snapshot

Applied all three remediations across 5 artifacts:

**E1/E2 — ApplicationStatusHistory model added:**
- `data-model.md`: New `ApplicationStatusHistory` model with full Prisma schema (applicationId, fromStatus, toStatus, changedById, remarks, createdAt), updated schema change count 14→17, added relations to AdmissionApplication and User, updated ER diagram
- `spec.md`: Updated SC-010 to reference ApplicationStatusHistory explicitly, expanded US5 scenario 9 with status history detail, added ApplicationStatusHistory to Key Entities, updated Non-Goals model count 3→4
- `plan.md`: Added ApplicationStatusHistory to Phase A change list (#5), updated schema count to 17
- `contracts/admin-applications.ts`: Added `statusHistory` array to `ApplicationDetail` type with fromStatus, toStatus, changedBy, remarks, createdAt
- `tasks.md`: Added T015 for ApplicationStatusHistory model creation, updated T047 (window cancellation), T055 (application submission), T065 (detail component), T068 (processing actions) to include status history recording

**D1 — Test tasks added:**
- `tasks.md`: Added Phase 11 (Testing) with 9 tasks (T089–T097): test infrastructure setup, integration tests per user story (US1, US2, US3A, US4, US5/6, US5A, US7), validation schema unit tests
- `plan.md`: Updated Constitution Art. II check to reference T089–T097

## Outcome

- ✅ Impact: All 3 MEDIUM findings from /sp.analyze remediated. Status history gap (E1/E2) resolved with append-only audit model. Test coverage gap (D1) resolved with 9 test tasks in Phase 11. Artifact count: 17 schema changes, 97 tasks, 11 phases.
- 🧪 Tests: T089–T097 added to tasks.md (not yet executed)
- 📁 Files: 5 files modified (spec.md, plan.md, data-model.md, tasks.md, contracts/admin-applications.ts)
- 🔁 Next prompts: /sp.implement to begin execution
- 🧠 Reflection: The ApplicationStatusHistory model is a clean, append-only audit trail that resolves both SC-010 and US5 scenario 9 without modifying existing AdmissionApplication fields. The test phase (Phase 11) satisfies Constitution Art. II while keeping implementation and testing as separate phases for cleaner execution.

## Evaluation notes (flywheel)

- Failure modes observed: None — all edits applied cleanly across artifacts.
- Graders run and results (PASS/FAIL): Cross-reference PASS — all 5 artifacts updated consistently. Constitution alignment PASS — Art. II now satisfied with test tasks.
- Prompt variant (if applicable): User selected "Remediate all three" from offered options.
- Next experiment (smallest change to try): Consider adding E2E test tasks for critical user journeys (application submission flow, bulk processing) in addition to integration tests.
