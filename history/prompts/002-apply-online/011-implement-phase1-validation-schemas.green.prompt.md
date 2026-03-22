---
id: 011
title: Implement Phase 1 Validation Schemas
stage: green
date: 2026-03-22
surface: agent
model: claude-opus-4-6
feature: 002-apply-online
branch: main
user: Shahzad Ahmed
command: /sp.implement
labels: ["validation", "zod", "phase-1", "setup"]
links:
  spec: specs/002-apply-online/spec.md
  ticket: null
  adr: null
  pr: null
files:
  - lib/validations/academic.ts
  - lib/validations/admission-window.ts
  - lib/validations/student-profile.ts
  - lib/validations/application.ts
  - lib/validations/admin-applications.ts
  - specs/002-apply-online/tasks.md
tests:
  - npx tsc --noEmit (validation files compile cleanly)
---

## Prompt

implement Phase 1

## Response snapshot

Created all 5 Zod validation schema files for Phase 1 (Setup — Shared Infrastructure):

1. **academic.ts** (T001): Program CRUD (create, update, toggle, form), Discipline CRUD, ProgramDiscipline (link with elective limits, update, unlink), Course CRUD (with CourseDiscipline links, manage disciplines), Section CRUD, Session CRUD with date validation. Includes both server-side and form schemas (with z.coerce for form inputs).

2. **admission-window.ts** (T002): Create window with date range validation, update status (lifecycle transitions), update details (DRAFT only), list/filter query, form schema. Includes valid transition map (DRAFT→OPEN/CANCELLED, OPEN→CLOSED/CANCELLED).

3. **student-profile.ts** (T003): Per-tab schemas — PersonalInfo (fullName, dob, gender, CNIC 13-digit), Contact (phone, WhatsApp, address), Guardian (name, contact required; CNIC, occupation, address optional), AcademicRecords (add/update with marksObtained ≤ totalMarks refinement, delete). Admin edit profile schema (no status restriction, all fields optional).

4. **application.ts** (T004): Submit application (windowId, preferenceOrder, selectedElectiveCourseIds), application form schema. Exports applicationStatuses and applicationSources enums for reuse.

5. **admin-applications.ts** (T005): Dashboard stats filter, list applications (filter/sort/paginate with 9 filter dimensions), approve/reject individual, bulk approve/reject (atomic), reprocess, merit list generation, approve top N, merit override.

All files follow existing patterns (Zod schemas with exported types, z.coerce for form inputs, .refine for cross-field validation). TypeScript compilation verified clean.

## Outcome

- ✅ Impact: Phase 1 complete — all shared validation infrastructure ready for Phases 2–11
- 🧪 Tests: TypeScript compilation passes (npx tsc --noEmit)
- 📁 Files: 5 new validation files created, tasks.md updated (T001–T005 marked [X])
- 🔁 Next prompts: Phase 2 (Schema Migration) — apply 17 Prisma schema changes
- 🧠 Reflection: Pure schema creation with no runtime dependencies made this phase straightforward. Form schemas use z.coerce for HTML form compatibility while server schemas use strict types.

## Evaluation notes (flywheel)

- Failure modes observed: None — clean implementation
- Graders run and results (PASS/FAIL): tsc --noEmit PASS
- Prompt variant (if applicable): N/A
- Next experiment (smallest change to try): N/A
