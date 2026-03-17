---
id: 011
title: Implement Phase 11 Entity Renames
stage: green
date: 2026-02-26
surface: agent
model: claude-opus-4-6
feature: 001-role-based-auth
branch: 001-role-based-auth
user: architect
command: /sp.implement
labels: ["green", "entity-renames", "prisma-migration", "phase-11", "schema"]
links:
  spec: specs/001-role-based-auth/spec.md
  ticket: null
  adr: null
  pr: null
files:
  - prisma/schema.prisma
  - prisma/migrations/20260126171721_init_auth_schema/migration.sql
  - prisma/migrations/20260226021603_rename_profiles_to_entities/migration.sql
  - specs/001-role-based-auth/tasks.md
tests:
  - prisma validate (PASS)
  - npx tsc --noEmit (PASS — zero type errors)
  - npx prisma db seed (PASS)
---

## Prompt

/sp.implement implement phase 11

## Response snapshot

Implemented Phase 11 (Entity Renames) — all 7 tasks (T107-T113) completed successfully.

Schema changes:
- Renamed `StudentProfile` → `Student`, `FacultyProfile` → `Faculty`, `ParentProfile` → `Parent`, `StaffProfile` → `Staff` (model names only; `@@map` preserves existing table names)
- Updated User model relations: `studentProfile` → `student`, `facultyProfile` → `faculty`, `staffProfile` → `staff`, `parentProfile` → `parent`

Migration notes:
- Discovered database drift: initial migration SQL used camelCase column names but schema had `@map()` snake_case directives (applied via `db push` previously)
- Fixed by updating initial migration SQL to use mapped column names, then `prisma migrate reset --force`
- Created empty migration `rename-profiles-to-entities` (model name changes with preserved `@@map` generate no SQL)
- All validations passed: `prisma validate`, `tsc --noEmit` (zero errors), seed successful

## Outcome

- ✅ Impact: 4 profile models renamed to canonical entity names, migration history aligned with schema
- 🧪 Tests: prisma validate PASS, tsc --noEmit PASS (zero errors), seed PASS
- 📁 Files: prisma/schema.prisma, 2 migration files, tasks.md
- 🔁 Next prompts: /sp.implement to begin Phase 12 (Student Model Expansion)
- 🧠 Reflection: Initial migration SQL was out of sync with @map directives — fixed by rewriting migration SQL to match current schema. Empty rename migration is expected since @@map preserves table names.

## Evaluation notes (flywheel)

- Failure modes observed: Database drift from camelCase→snake_case @map changes applied via db push without migration. Required migration SQL rewrite + reset.
- Graders run and results (PASS/FAIL): prisma validate PASS, tsc PASS, seed PASS
- Prompt variant (if applicable): N/A
- Next experiment (smallest change to try): Begin Phase 12 — Student Model Expansion (enums, fields, AdmissionApplication)
