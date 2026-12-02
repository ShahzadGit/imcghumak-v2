---
id: 027
title: Phase 7 polish and audit viewer
stage: green
date: 2026-12-02
surface: agent
model: claude-opus-5-5
feature: 004-academic-setup
branch: 004-academic-setup
user: ShahzadGit
command: /sp.implement Phase 7
labels: ["academic-setup", "polish", "coverage", "indexes", "audit-log", "rollbacks"]
links:
  spec: specs/004-academic-setup/spec.md
  ticket: null
  adr: history/adr/0001-roll-number-identity-and-counter.md
  pr: null
files:
 - package.json
 - package-lock.json
 - vitest.config.ts
 - __tests__/unit/clash-engine.test.ts
 - __tests__/unit/action-utils.test.ts
 - __tests__/unit/audit-filters.test.ts
 - __tests__/actions/audit-log.test.ts
 - __tests__/unit/permissions.test.ts
 - lib/academic-setup/permissions.ts
 - lib/academic-setup/tabs.ts
 - lib/academic-setup/audit-filters.ts
 - lib/academic-setup/audit-log.ts
 - app/(dashboard)/dashboard/admin/academic-setup/audit/page.tsx
 - specs/004-academic-setup/tasks.md
tests:
 - npx vitest run → 31 files, 389 passed
 - npx vitest run --coverage → 94.6% statements, 88.8% branches, 94% functions (thresholds 80% enforced)
 - npx tsc --noEmit → clean
 - eslint on the changed files → clean
 - EXPLAIN ANALYZE of the hot queries on the dev DB
 - Fresh migrate deploy + seed + all four rollbacks on a throwaway DB (dropped afterwards)
---

## Prompt

/sp.implement Phase 7

## Response snapshot

- Checklist requirements.md: 16/16 complete.
- **T088 (done):**
  - Added `@vitest/coverage-v8@3.2.4`.
  - Coverage in `vitest.config.ts` now covers `lib/academic-setup/**` and `lib/timetable/**` and enforces 80% thresholds.
  - The SC-006 benchmarks skip under instrumentation (`VITEST_COVERAGE` is set from `--coverage`). They failed at 87 ms under v8 instrumentation and pass normally.
  - New `action-utils.test.ts` brings action-utils.ts and time.ts to 100%.
- **T089 (index half done):**
  - Every listed index is usable.
  - Seq scans are chosen at the current tiny row counts.
  - Every query takes under 1 ms.
  - The bundle check needs `next build`, which is blocked while the dev server runs on :3000.
- **T090 (done):**
  - ADMIN-only `audit.view` and an "Audit log" tab under Academic Setup.
  - Pure filter parsing plus a paged query (newest first, 50 per page, entity and date filters, clamped page).
  - Server page with a GET form, an accessible table, `<details>` for the JSON and Newer/Older paging nav.
  - Tests were written first and failed before the code.
- **T091 (open):** human timing checks for the user.
- **T092 (partly done):**
  - Fresh migrate + seed and all four rollbacks pass on a throwaway DB.
  - First rollback run was invalid: Windows psql ignores options after the connection string, so the files never ran. Fixed with `-d` and rerun.
  - Finding: on a fresh DB the seed's cohort, assignments and timetable data wait for an HSSC/ICS admission window (quickstart P0). This is by design.
  - CLAUDE.md needs no change.
  - The manual quickstart run remains.

## Outcome

- ✅ Impact: coverage is enforced, an admin audit viewer exists (FR-070), and the rollbacks are re-verified from a fresh DB.
- 🧪 Tests: 389/389; 11 new tests (6 audit, 5 action-utils/notices) plus the permission matrix entry.
- 📁 Files: see the list above.
- 🔁 Next prompts: stop the dev server for `npx next build --no-lint` (T089 bundle); T091 timings and the T092 quickstart run (user); commit.
- 🧠 Reflection: a script that reports "OK" must prove the work ran. psql's argument order on Windows made empty runs look like successes.

## Evaluation notes (flywheel)

- Failure modes observed: timing assertions under coverage instrumentation; psql option order on Windows silently ignored `-c`/`-f`.
- Graders run and results (PASS/FAIL): vitest PASS, coverage thresholds PASS, tsc PASS, eslint PASS.
- Prompt variant (if applicable): null
- Next experiment (smallest change to try): null
