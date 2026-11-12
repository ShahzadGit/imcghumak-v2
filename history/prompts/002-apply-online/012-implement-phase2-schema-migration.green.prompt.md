---
id: 012
title: Implement Phase 2 Schema Migration
stage: green
date: 2026-03-22
surface: agent
model: claude-opus-4-6
feature: 002-apply-online
branch: 002-apply-online
user: Shahzad Ahmed
command: /sp.implement
labels: ["prisma", "migration", "schema", "phase-2", "database"]
links:
  spec: specs/002-apply-online/spec.md
  ticket: null
  adr: null
  pr: null
files:
  - prisma/schema.prisma
  - prisma/migrations/20260322000000_002_apply_online/migration.sql
  - prisma/migrations/20260322155852_002_apply_online/migration.sql
  - specs/002-apply-online/tasks.md
tests:
  - npx tsc --noEmit (excluding spec contracts — PASS)
  - npx prisma migrate dev (migration applied — PASS)
  - Prisma client generation (PASS)
  - New model verification via Node.js (CourseDiscipline, ProfileClaimRequest, ApplicationStatusHistory — PASS)
---

## Prompt

implement Phase 2

## Response snapshot

Applied all 17 schema changes (T006–T018) in a single Prisma migration with custom data migration SQL:

1. **New enums**: `ApplicationSource` (ONLINE, MANUAL), `ClaimStatus` (PENDING, APPROVED, REJECTED)
2. **Program**: Added `maxApplicationsPerStudent` (Int, default: 3)
3. **ProgramDiscipline**: Added `minElectives`/`maxElectives` (Int, default: 0)
4. **CourseDiscipline**: New many-to-many join model replacing `Course.disciplineId` FK
5. **Course**: Removed `disciplineId` FK/relation/index, added `courseDisciplines` and `courseSelections` relations
6. **ApplicationCourseSelection**: New model tracking student course selections per application
7. **Student**: Made `userId` optional, added `fullName` (required), 5 guardian fields, `parent` relation, removed `applicationDate`, added `profileClaimRequests`
8. **Parent**: Added `children Student[]` relation
9. **AdmissionWindow**: Removed `maxApplicationsPerStudent`
10. **AdmissionApplication**: Added `source` (ApplicationSource), `courseSelections`, `statusHistory` relations
11. **ApplicationStatusHistory**: New audit trail model for status changes
12. **ProfileClaimRequest**: New CNIC-based claim flow model
13. **User**: Added `claimRequests`, `claimReviews`, `statusChanges` relations

Data migration handled `fullName` population from `User.name` and made it NOT NULL after populating. Migration included academic structure tables that were in schema but not yet migrated.

## Outcome

- ✅ Impact: Phase 2 complete — all schema changes applied, Prisma client regenerated, database in sync
- 🧪 Tests: TypeScript compilation passes, Prisma migrate succeeds, new models verified in client
- 📁 Files: 1 schema file modified, 2 migration files created, tasks.md updated (T006–T018 marked [X])
- 🔁 Next prompts: Phase 3 (US1 — Admin Manages Lookup Data) — CRUD server actions + forms for Programs, Disciplines, Courses, Sections, Sessions
- 🧠 Reflection: Database was behind schema (academic structure tables not yet migrated), so migration covered both outstanding tables and 002-apply-online changes. Custom SQL migration approach was needed for fullName data migration (populate before NOT NULL). Prisma's non-interactive mode limitation required manual migration file creation + `migrate dev` to apply.

## Evaluation notes (flywheel)

- Failure modes observed: Prisma migrate dev fails in non-interactive mode (CI-like environment); required manual migration file creation with `prisma migrate diff` for SQL generation
- Graders run and results (PASS/FAIL): tsc --noEmit PASS (excluding spec contracts), prisma migrate dev PASS, prisma generate PASS
- Prompt variant (if applicable): N/A
- Next experiment (smallest change to try): N/A
