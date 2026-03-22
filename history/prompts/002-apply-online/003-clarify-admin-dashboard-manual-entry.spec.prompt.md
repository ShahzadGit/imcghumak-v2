---
id: 003
title: Clarify Admin Dashboard and Manual Entry
stage: spec
date: 2026-03-20
surface: agent
model: claude-opus-4-6
feature: 002-apply-online
branch: main
user: Shahzad Ahmed
command: /sp.clarify
labels: ["dashboard-stats", "course-combination", "manual-admission", "claim-flow", "student-fullname"]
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

1. User Stroy 5, Admin/Staff can view all relevant stats on Dashboard under Online Admission Applications; per Program->Discipline->CourseCombination
2. User Story 5, Admin/Staff can filter/select a list of students per Program->Discipline->CourseCombination;
3. There is possibility that College may provide the option of Manual Admission Forms. This data is to be entered into the system by Admin/Staff. So the same User Interfaces are used for Data Entry
4. If there is anything important that i am missing...

## Response snapshot

Identified 3 significant gaps plus 1 proactive finding. Ran 5 clarification questions:

1. CourseCombination = the unique set of elective courses a student selected (e.g., "Economics + Statistics"). Used for grouping in dashboard stats and as a filter dimension.
2. For manual admission, Admin creates Student profile (no User/auth account, userId = null) + application in one flow using the same UI. Manual apps marked source = MANUAL.
3. Merit list and bulk processing treat manual and online applications identically — ranked by marks regardless of source. Source available as optional filter for auditing.
4. CNIC-based claim flow: when manual student registers online, system prompts to request linking. Claim requires Admin approval before merge. On rejection, profiles remain separate.
5. (Proactive) Added fullName (required) to Student model — populated from User.name for online students, entered by Admin for manual. Used as display name everywhere.

Updated spec with: US5 rewritten with dashboard stats + CourseCombination drilling (9 scenarios, up from 7), new US5A for manual admission entry (9 scenarios), 8 new FRs (FR-030/030A for dashboard, FR-031A-031F for manual entry/claim), US7 merit list updated with source-agnostic scenario, 3 new edge cases (claim flow), Student entity updated (fullName new, userId nullable), AdmissionApplication updated (source field), ApplicationSource enum added.

## Outcome

- ✅ Impact: Three major gaps closed — dashboard stats/filtering by CourseCombination, manual admission entry, and student display name. Total FRs now ~61.
- 🧪 Tests: none (spec clarification only)
- 📁 Files: specs/002-apply-online/spec.md updated
- 🔁 Next prompts: /sp.plan to generate implementation plan
- 🧠 Reflection: The manual admission requirement fundamentally changes the data model (nullable userId, source enum) and introduces the claim flow — a non-trivial identity merge pattern. The CourseCombination concept adds a derived filtering dimension not backed by its own table but computed from ApplicationCourseSelection joins.

## Evaluation notes (flywheel)

- Failure modes observed: Manual admission was entirely absent despite being standard practice in Pakistani colleges. fullName on Student was missing because the auth system stores name on User, but manual students have no User.
- Graders run and results (PASS/FAIL): Manual review PASS — no unresolved placeholders, scenario numbering sequential, claim flow edge cases covered
- Prompt variant (if applicable): n/a
- Next experiment (smallest change to try): During spec review, for each actor (Student, Admin), verify that both online and offline entry paths are covered
