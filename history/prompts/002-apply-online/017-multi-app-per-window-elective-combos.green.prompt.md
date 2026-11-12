---
id: 017
title: Multi-Application Per Window with Different Elective Combos
stage: green
date: 2026-03-26
surface: agent
model: claude-opus-4-6
feature: 002-apply-online
branch: 002-apply-online
user: shahzad
command: direct-prompt
labels: ["multi-app", "elective-combos", "schema-migration", "ui-fix"]
links:
  spec: specs/002-apply-online/spec.md
  ticket: null
  adr: null
  pr: null
files:
  - specs/002-apply-online/spec.md
  - prisma/schema.prisma
  - prisma/migrations/20260326000000_multi_app_per_window/migration.sql
  - app/(dashboard)/dashboard/student/admissions/apply/actions.ts
  - components/dashboard/student/admissions/ApplicationForm.tsx
  - components/dashboard/student/admissions/OpenAdmissionsList.tsx
tests:
  - TypeScript type check passed (no new errors)
---

## Prompt

Following fixes are needed in Student Dashboard:
1. When a Student/Applicant applies for a Program, there are 10 Choices under "Preference Order"; they should be three instead.
2. A Student should be able to apply for a different set of courses in the same Discipline. The card should show electives for which student has applied and also if there is possibility for more application combinations, the card should allow to submit another application if there are choices available.
3. maxApplicationsPerStudent is 3, whether for different disciplines or with different set of electives in the same window. It stays three for a session.
4. Preference will be three across applications submitted. Within same window if applied for two different courses would cost two choices.
5. Card behavior: When a student already applied to a discipline, the card shows a summary of their existing application(s) + "Apply Again with Different Electives" button (if slots remain).
6. Student is allowed to submit a different set of courses but NOT the same combination. Notify with "Already applied for this Combination".

## Response snapshot

Implemented 7 changes across 6 files:

1. **Spec amendment** — US4 scenario 9 updated to allow multiple applications per window with different elective combos; added scenarios 9a (max limit) and 9b (card behavior).
2. **Bug fix** — Replaced hardcoded `length: 10` with `windowDetail.program.maxApplicationsPerStudent` in ApplicationForm.tsx (2 locations).
3. **Schema migration** — Changed `@@unique([studentId, admissionWindowId])` to `@@unique([studentId, admissionWindowId, preferenceOrder])`.
4. **Server action (submitApplication)** — Replaced "already applied to this window" check with duplicate elective combo detection. Compares sorted course ID sets.
5. **Server action (getOpenAdmissions)** — Changed `existingApplication` (singular) to `existingApplications[]` (array) with elective details. Updated canApply logic to allow re-application when preferences remain.
6. **New action (getExistingElectiveCombos)** — Returns all existing elective combos for a student+window pair.
7. **OpenAdmissionsList UI** — Shows existing applications with preference # and elective codes per card. "Apply Again with Different Electives" button when slots remain.
8. **ApplicationForm UI** — Real-time duplicate combo detection with inline alert. Validates on submit.

## Outcome

- Impact: Students can now submit up to 3 applications (per program+session) with different elective combinations to the same or different windows. Preference slots are shared across all applications.
- Tests: TypeScript compilation clean (no new errors)
- Files: 6 files modified, 1 migration created
- Next prompts: Run migration against dev DB, test end-to-end with seed data
- Reflection: The hardcoded 10 was a clear bug from initial implementation. The multi-app feature required careful analysis of existing constraints to avoid spec conflicts.

## Evaluation notes (flywheel)

- Failure modes observed: Non-interactive shell blocked prisma migrate dev; created migration SQL manually
- Graders run and results (PASS/FAIL): TypeScript type check PASS
- Prompt variant (if applicable): N/A
- Next experiment (smallest change to try): Verify migration applies cleanly on dev database
