---
id: 035
title: Implement Phase 10 polish and type safety
stage: green
date: 2026-11-15
surface: agent
model: claude-opus-5-5
feature: 002-apply-online
branch: 002-apply-online
user: ShahzadGit
command: /sp.implement
labels: ["phase-10", "navigation", "student-dashboard", "type-safety", "security-audit", "zod"]
links:
  spec: specs/002-apply-online/spec.md
  ticket: null
  adr: null
  pr: null
files:
 - lib/dashboard-navigation.ts
 - app/(dashboard)/dashboard/admin/admissions/layout.tsx
 - app/(dashboard)/dashboard/student/page.tsx
 - components/dashboard/student/ApplicationView.tsx
 - lib/auth.ts
 - app/(dashboard)/dashboard/admin/users/actions.ts
 - app/(dashboard)/dashboard/admin/admissions/applications/actions.ts
 - app/(dashboard)/dashboard/admin/admissions/manual-entry/actions.ts
 - app/(dashboard)/dashboard/admin/admissions/claims/actions.ts
 - app/(dashboard)/dashboard/student/claim/actions.ts
 - app/(dashboard)/dashboard/student/profile/actions.ts
 - components/dashboard/admin/admissions/ApplicationDetail.tsx
 - components/dashboard/admin/admissions/ManualEntryEditForm.tsx
 - components/dashboard/admin/admissions/ManualEntryForm.tsx
 - components/dashboard/admin/academic/CourseForm.tsx
 - components/dashboard/admin/academic/ProgramForm.tsx
 - components/dashboard/admin/academic/SessionForm.tsx
 - prisma/seed.ts
 - specs/002-apply-online/contracts/lookup-data.ts
 - specs/002-apply-online/tasks.md
tests:
 - npx tsc --noEmit (PASS, 0 errors; previously 23 errors masked by a syntax error)
 - eslint on changed files (9 pre-existing unused-var errors, none introduced)
---

## Prompt

inspect the tasks completed and tasks to be completed. Proceed with the remaining tasks if there are no conflicts.

## Response snapshot

Inspected tasks.md: Phases 1-9 and 12 complete; open were Phase 10 (T083-T088) and Phase 11 tests (T089-T097). No checklists directory, so no gate.

Completed Phase 10:
- T083: Student nav already had Open Admissions / My Applications; renamed Profile to "My Profile".
- T084: New admissions layout.tsx with tab sub-nav (Windows, Applications, Manual Entry, Claims, Merit), aria-current, no duplicate h1.
- T085: Student dashboard query now includes courseSelections → course → programLevel; ApplicationView shows class (derived from course ProgramLevel, since AdmissionWindow has no ProgramLevel relation) plus compulsory/elective badges.
- T086: Profile-completion banner on student dashboard for APPLICANT with incomplete profile (same rule as profile/actions.ts); ApplicationView empty state switches to "Ready to Apply" when complete.
- T087: tsc was failing on a `*/` inside a JSDoc in contracts/lookup-data.ts, which masked 23 real errors. Fixed all: missing required Student.fullName in auth createUser, admin users create/role-change, and seed; stale applicationDate in auth; concat→spread in bulk $transaction; nullable changedBy.name; ManualEntryDetail type aligned to AcademicRecord schema; react-hook-form input/output generics split for 4 forms; explicit return type for verifyStudentApplicant.
- T088: Audit script verified every exported action has auth + role/ownership checks. Added Zod cuid validation to approveClaim, rejectClaim, submitClaimRequest. Remaining non-Zod functions are read-only single-primitive-ID getters.

Halted before Phase 11: DATABASE_URL points to the local dev DB (imcghumakDB) with no test DB, and Vitest is not installed — integration tests would mutate dev data. Asked the user to decide.

## Outcome

- ✅ Impact: Phase 10 complete; project type-checks cleanly for the first time since Phase 2 migration; three runtime Student.create bugs fixed (OAuth signup, admin user creation, role change).
- 🧪 Tests: tsc PASS; no automated tests exist yet (Phase 11 pending).
- 📁 Files: 20 files modified/created (see list).
- 🔁 Next prompts: Decide test DB + framework, then implement T089-T097; restore seed enrollments/windows/applications.
- 🧠 Reflection: A syntax error in a spec contract file silently hid all semantic type errors — tsconfig includes specs/**.

## Evaluation notes (flywheel)

- Failure modes observed: Bash heredoc + perl edits failed on CRLF files; switched to Edit tool.
- Graders run and results (PASS/FAIL): tsc --noEmit PASS.
- Prompt variant (if applicable): null
- Next experiment (smallest change to try): Exclude `specs/` from tsconfig or add `tsc --noEmit` to a pre-commit check.
