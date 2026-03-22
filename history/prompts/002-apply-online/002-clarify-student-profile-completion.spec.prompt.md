---
id: 002
title: Clarify Student Profile Completion
stage: spec
date: 2026-03-20
surface: agent
model: claude-opus-4-6
feature: 002-apply-online
branch: main
user: Shahzad Ahmed
command: /sp.clarify
labels: ["student-profile", "guardian-info", "profile-lock", "tabbed-ui", "schema-change"]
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

In order to proceed to User story 4, the Student's Profile must be completed with personal,academic and contact data. This data has not been added yet. So before a student can apply for a program, he/she must update this required data. Although in the current user story we are redirecting user to those sections but this data must be entered before going to apply online. Therefore either modify this existing user story or inject another one for following scenario:
1. A logged in Student can Add/update various sections of his/her profile by data including all relevant fields required by an APPLICANT (ref. schema for detials). this data is important because Admin/Staff may use it for filtering/making merit list and contacting etc.
2. Let me know if i am missing or mixing any thing

## Response snapshot

Identified that Student profile management was entirely absent from the spec — US4 validated profile completeness (FR-019) but no user story described how students enter that data. Ran 5 clarification questions:

1. Profile management should be a new User Story "US3A — Student Completes Profile" inserted between US3 and US4 (not merged into existing stories).
2. Parent/guardian information is required for application — guardianName and guardianContact are required fields, with optional guardianCNIC, guardianOccupation, guardianAddress.
3. Guardian fields stored directly on the Student model (not a separate model or reuse of Parent model).
4. Profile page uses tabbed sections (Personal, Contact, Parent/Guardian, Academic Records) — each tab saves independently with completion indicators.
5. Profile is editable while status = APPLICANT; locked once status changes (ENROLLED, etc.) — only Admin/Staff can edit locked profiles. Students see a caution notice on save.

Updated spec with: new US3A (14 acceptance scenarios), 9 new FRs (FR-010A through FR-010I for profile management), updated FR-019 to include guardian fields, 5 new guardian fields on Student entity, 2 new edge cases (status change during edit, Admin edit of locked profile), 2 new success criteria (SC-013, SC-014), updated Non-Goals with guardian schema changes, and Clarifications session 2026-03-20 with 5 Q&A entries.

## Outcome

- ✅ Impact: Major spec gap closed — student profile management now fully specified with US3A as prerequisite to US4, total FRs now 53 (up from 44)
- 🧪 Tests: none (spec clarification only)
- 📁 Files: specs/002-apply-online/spec.md updated
- 🔁 Next prompts: /sp.plan to generate implementation plan, or schema update to add guardian fields to Student model
- 🧠 Reflection: The spec covered profile validation (FR-019) but never the data entry flow — a classic "validation without input" gap. The guardian requirement surfaced naturally from Pakistani college admission norms. The profile-lock-on-status-change rule is an important access control pattern that prevents data integrity issues post-enrollment.

## Evaluation notes (flywheel)

- Failure modes observed: Spec validated data existence without specifying how data is entered — an input/output asymmetry
- Graders run and results (PASS/FAIL): Manual review PASS — no unresolved placeholders, FR numbering consistent, US3A properly positioned
- Prompt variant (if applicable): n/a
- Next experiment (smallest change to try): During spec drafting, for every FR that validates data existence, verify a corresponding FR for data entry exists
