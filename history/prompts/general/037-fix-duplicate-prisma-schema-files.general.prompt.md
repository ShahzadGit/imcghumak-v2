---
id: 037
title: Fix duplicate Prisma schema files
stage: general
date: 2026-11-15
surface: agent
model: claude-opus-5-5
feature: none
branch: 002-apply-online
user: ShahzadGit
command: none
labels: ["prisma", "schema", "tooling"]
links:
  spec: null
  ticket: null
  adr: null
  pr: null
files:
 - prisma/pre_schema.prisma → docs/legacy/pre_schema.prisma (git mv)
tests:
 - npx prisma validate (schema.prisma, prisma folder, legacy file) — all valid
 - npx prisma migrate status — database schema up to date
---

## Prompt

inspect the errors in @prisma/pre_schema.prisma and @prisma/schema.prisma... evaluate the intensity if they are not catastrophic fix them

## Response snapshot

Each file validates on its own. Errors came from both files living in `prisma/`: multi-file schema loading (Prisma 6 folder mode / VS Code extension) merges every .prisma file in the folder, producing 20 duplicate-definition errors (generator client, datasource db, 5 enums, 13 models). Severity: low — CLI defaults to prisma/schema.prisma, so generate/migrate/build/tests were unaffected; risk was editor noise and failure if anyone pointed Prisma at the folder. pre_schema.prisma is an unused legacy reference (only mentioned as a provenance label in specs/001-role-based-auth/plan.md). Moved it to docs/legacy/ with git mv. Folder, default, and legacy validations all pass; migrate status shows DB in sync. migration_lock.toml change is line endings only.

## Outcome

- ✅ Impact: Duplicate-definition errors eliminated with a one-file move; no schema content changed.
- 🧪 Tests: prisma validate ×3 PASS; migrate status up to date.
- 📁 Files: 1 file moved.
- 🔁 Next prompts: Commit with Phase 10–11 work.
- 🧠 Reflection: Validating each file alone hid the real cause; validating the folder reproduced it.

## Evaluation notes (flywheel)

- Failure modes observed: none
- Graders run and results (PASS/FAIL): prisma validate PASS
- Prompt variant (if applicable): null
- Next experiment (smallest change to try): null
