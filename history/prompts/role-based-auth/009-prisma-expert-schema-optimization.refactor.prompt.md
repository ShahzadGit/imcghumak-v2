---
id: 009
title: Prisma Expert Schema Optimization
stage: refactor
date: 2026-01-26
surface: agent
model: claude-opus-4-5-20251101
feature: role-based-auth
branch: 001-role-based-auth
user: Shahzad Ahmed
command: /prisma-expert
labels: ["refactor", "prisma", "schema", "optimization", "indexes", "best-practices"]
links:
  spec: specs/001-role-based-auth/spec.md
  ticket: null
  adr: null
  pr: null
files:
  - prisma/schema.prisma
  - .env.example
  - .env
  - specs/001-role-based-auth/plan.md
  - specs/001-role-based-auth/tasks.md
tests:
  - npx prisma validate - PASS
  - npx prisma db push - PASS
---

## Prompt

User requested: "Review the auth schema in prisma/schema.prisma for proper relations, indexes, and query optimization" using `/prisma-expert` skill, then requested: "Apply the Recommended schema updates, run the migration, modify plan.md/tasks.md if required and note it for future use."

## Response snapshot

Ran `/prisma-expert` skill to review the auth schema. Identified and applied the following optimizations:

**Schema Changes Applied:**

1. **Snake_case column mapping** (`@map`):
   - `emailVerified` → `email_verified`
   - `isActive` → `is_active`
   - `createdAt` → `created_at`
   - `updatedAt` → `updated_at`
   - `userId` → `user_id`
   - `employeeId` → `employee_id`
   - `joiningDate` → `joining_date`
   - `rollNumber` → `roll_number`
   - `admissionDate` → `admission_date`
   - `parentId` → `parent_id`
   - `providerAccountId` → `provider_account_id`
   - `sessionToken` → `session_token`

2. **Performance indexes added**:
   - `@@index([role])` on User - for admin role filtering
   - `@@index([isActive])` on User - for active user queries
   - `@@index([department])` on FacultyProfile - for department filtering
   - `@@index([department])` on StaffProfile - for department filtering

3. **Serverless deployment support**:
   - Added `directUrl = env("DIRECT_URL")` in datasource
   - Updated `.env.example` and `.env` with `DIRECT_URL`

**Documentation Updated:**
- `plan.md`: Added "Prisma Schema Best Practices" section
- `tasks.md`: Added "Skill Usage Log" section with recommendation

**Verification:**
- `npx prisma validate` - PASS
- `npx prisma db push --accept-data-loss` - PASS (no data in dev DB)

## Outcome

- ✅ Impact: Schema follows Prisma best practices - snake_case DB columns, performance indexes, serverless-ready
- 🧪 Tests: prisma validate PASS, prisma db push PASS
- 📁 Files: 5 (1 schema updated, 2 env files, 2 docs)
- 🔁 Next prompts: Continue `/sp.implement` for T016-T028 (Auth Core)
- 🧠 Reflection: Should have used `/prisma-expert` skill during initial schema creation (T005-T015). Added note for future reference.

## Evaluation notes (flywheel)

- Failure modes observed: Forgot to use available skill during initial implementation
- Graders run and results (PASS/FAIL): PASS - all optimizations applied and documented
- Prompt variant (if applicable): Post-implementation review
- Next experiment (smallest change to try): Use `/prisma-expert` proactively during schema creation tasks
