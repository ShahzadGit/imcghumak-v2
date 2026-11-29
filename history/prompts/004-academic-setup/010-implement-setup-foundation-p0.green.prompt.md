---
id: 010
title: Implement Setup Foundation and P0
stage: green
date: 2026-11-30
surface: agent
model: claude-opus-5-5
feature: 004-academic-setup
branch: 004-academic-setup
user: ShahzadGit
command: /sp.implement
labels: ["academic-setup", "p0", "enrollment", "permissions", "middleware", "audit", "migration"]
links:
  spec: specs/004-academic-setup/spec.md
  ticket: null
  adr: history/adr/0002-class-group-assignment-and-timetable-model.md
  pr: null
files:
 - package.json
 - middleware.ts
 - lib/route-access.ts
 - lib/merit.ts
 - lib/audit.ts
 - lib/academic-setup/permissions.ts
 - lib/academic-setup/require-permission.ts
 - lib/academic-setup/types.ts
 - lib/academic-setup/tabs.ts
 - lib/academic-setup/electives.ts
 - lib/academic-setup/approval.ts
 - lib/academic-setup/enrollment.ts
 - lib/validations/enrollment.ts
 - lib/validations/admin-applications.ts
 - lib/dashboard-navigation.ts
 - prisma/schema.prisma
 - prisma/migrations/20261129184350_004_p0_enrollment_audit/migration.sql
 - prisma/rollbacks/004_p0_enrollment_audit.down.sql
 - prisma/seed.ts
 - app/(dashboard)/dashboard/admin/academic-setup/layout.tsx
 - app/(dashboard)/dashboard/admin/academic-setup/AcademicSetupTabs.tsx
 - app/(dashboard)/dashboard/admin/academic-setup/page.tsx
 - app/(dashboard)/dashboard/admin/academic-setup/enrollment/page.tsx
 - app/(dashboard)/dashboard/admin/academic-setup/enrollment/actions.ts
 - app/(dashboard)/dashboard/admin/academic-setup/enrollment/EnrollmentClient.tsx
 - app/(dashboard)/dashboard/admin/admissions/applications/actions.ts
 - app/(dashboard)/dashboard/admin/admissions/merit/actions.ts
 - app/(dashboard)/dashboard/admin/admissions/layout.tsx
 - app/(dashboard)/dashboard/student/admissions/apply/actions.ts
 - components/dashboard/admin/admissions/ApplicationDetail.tsx
 - components/dashboard/admin/admissions/ApprovedElectivesEditor.tsx
 - components/dashboard/student/admissions/MyApplicationsList.tsx
 - __tests__/helpers/factories.ts
 - __tests__/unit/permissions.test.ts
 - __tests__/unit/route-access.test.ts
 - __tests__/unit/merit.test.ts
 - __tests__/actions/admin-applications.test.ts
 - __tests__/actions/enrollment.test.ts
 - specs/004-academic-setup/tasks.md
tests:
 - npx vitest run → 15 files, 217 tests passed (new: permissions 28, route-access 7, merit 3, approve-with-electives 7, enrollment 15)
 - npx tsc --noEmit → clean
 - next lint on changed files → clean (pre-existing errors in 12 untouched files make plain `next build` fail)
 - next build --no-lint → OK; enrollment page first-load JS 169 kB
 - Migration rollback tested on a restored DB copy (up → down OK)
---

## Prompt

/sp.implement Setup, Foundation and P0 (T001–T028)

## Response snapshot

Implemented T001–T027; T028 is done except the manual steps.

- **Foundation:**
  - Permission matrix with `can()`, plus a server-only `requirePermission()` in a separate file so client bundles don't pull in auth.
  - Pure `lib/route-access.ts` with longest-prefix matching, used by the middleware. STAFF can now reach academic-setup and admissions/applications.
  - Admissions tabs are filtered for STAFF, and STAFF/ADMIN navigation includes Academic Setup.
  - `lib/merit.ts` extracted from the merit actions.
  - Academic-setup layout with a permission-filtered tab bar.
- **P0 migration:** applied via `--create-only` + `migrate deploy` to avoid any reset prompt. It adds `isRequested`/`isApproved` and `audit_logs`; the data fill marked 6 rows. pg_dump backup and preflight counts were taken first, and the rollback was tested on a temporary database.
- **Approved combination in every approval path:** single approve (with an optional elective set, validated against min/max/discipline/level, plus an audit row), bulk approve, reprocess, merit top-N and merit override. The approve dialog has an electives editor with a live counter. The student portal shows "Approved subjects", and approver-added rows are ignored in the student's combination checks.
- **Enrollment:** `confirmOne`/`reverseOne` with typed errors, one transaction per student, the current compulsory courses plus the approved electives, warnings for differences, and P2002 mapped to CONFLICT. Server actions and an enrollment page with filters, an application picker, per-item results, and an ADMIN reverse dialog with a reason.
- **Seed:** an idempotent block with 6 approved ICS applicants.

## Outcome

- ✅ Impact: P0 works end to end at the automated level, and the 002 approval regression suite is green.
- 🧪 Tests: 217/217 passed.
- 📁 Files: see the list above.
- 🔁 Next prompts: manual quickstart P0 steps 1–7 and an NVDA pass (T028), then /sp.implement P1 (T029–T049).
- 🧠 Reflection: approvals happen in five places (two of them in merit). Finding that up front kept "approved combination" true for every APPROVED application, not just those approved from the detail screen.
