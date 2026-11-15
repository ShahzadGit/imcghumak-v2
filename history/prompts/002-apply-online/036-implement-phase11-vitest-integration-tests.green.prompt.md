---
id: 036
title: Implement Phase 11 Vitest integration tests
stage: green
date: 2026-11-15
surface: agent
model: claude-opus-5-5
feature: 002-apply-online
branch: 002-apply-online
user: ShahzadGit
command: /sp.implement (continuation — Phase 11 decisions)
labels: ["phase-11", "testing", "vitest", "integration-tests", "zod"]
links:
  spec: specs/002-apply-online/spec.md
  ticket: null
  adr: null
  pr: null
files:
 - vitest.config.ts
 - package.json
 - package-lock.json
 - __tests__/setup.ts
 - __tests__/helpers/auth.ts
 - __tests__/helpers/factories.ts
 - __tests__/actions/academic.test.ts
 - __tests__/actions/student-profile.test.ts
 - __tests__/actions/admission-window.test.ts
 - __tests__/actions/application.test.ts
 - __tests__/actions/admin-applications.test.ts
 - __tests__/actions/manual-entry.test.ts
 - __tests__/actions/merit-list.test.ts
 - __tests__/validations/academic.test.ts
 - __tests__/validations/admission-window.test.ts
 - __tests__/validations/student-profile.test.ts
 - __tests__/validations/application.test.ts
 - specs/002-apply-online/tasks.md
tests:
 - npm test → 11 files, 157 tests PASS (95 integration, 62 validation)
 - npx tsc --noEmit PASS; eslint __tests__ PASS
 - Post-run DB check: 0 tagged rows left; sample data untouched
---

## Prompt

Answers to clarification questions before Phase 11:
- Test DB: "Use the existing DB, it contains sample data not live yet"
- Framework: "Vitest (Recommended)"

(Original command: inspect the tasks completed and tasks to be completed. Proceed with the remaining tasks if there are no conflicts.)

## Response snapshot

Installed vitest@3.2.4 + vite-tsconfig-paths@5.1.4; added `test`/`test:watch` scripts.
T089: vitest.config.ts (node env, serial files, silent passed-only), setup.ts mocks `@/lib/auth` (controllable session) and `next/cache`; helpers/auth.ts (signInAs/signOutUser); helpers/factories.ts with per-file random TAG prefix on every name/code/email and `cleanupTag()` that deletes only tagged rows in FK order — non-destructive against the shared sample-data DB.
T090–T096: integration tests calling real server actions against Postgres: academic CRUD + referential integrity (19), profile per-tab/lock/CNIC/admin override/record ownership (13), window lifecycle + cancel auto-reject with history (12), application submission rules (14), admin grouped list/stats/approve/reject/bulk/reprocess/seat warnings/superseded (14), manual entry + claim flow (13), merit ranking/top-N/override (10).
T097: 62 Zod schema unit tests covering valid input, boundaries, and error messages.
One test initially assumed approveTopN meant "within top N ranks"; spec.md US7 #3 says "top N PENDING applications" — code was correct, test fixed.

## Outcome

- ✅ Impact: Phase 11 complete; all 112 tasks in tasks.md marked [X].
- 🧪 Tests: 157/157 passing in ~21s; DB left clean.
- 📁 Files: 17 created/modified (see list).
- 🔁 Next prompts: Commit Phase 10–11 work (/sp.git.commit_pr); restore seed enrollments/windows/applications; consider a dedicated test DB before going live.
- 🧠 Reflection: Tag-scoped fixtures made it safe to test against a shared DB; reading the spec resolved the one ambiguous assertion instead of changing the code.

## Evaluation notes (flywheel)

- Failure modes observed: Misread approveTopN loop semantics (test bug, not code bug); ListApplicationsInput is Zod output type so tests needed a Partial wrapper.
- Graders run and results (PASS/FAIL): vitest PASS, tsc PASS, eslint PASS.
- Prompt variant (if applicable): null
- Next experiment (smallest change to try): Add `npm test` + `tsc --noEmit` to CI or a pre-commit hook.
