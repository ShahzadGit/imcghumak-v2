---
id: 027
title: Implement Phase 8 Manual Entry & Claims
stage: green
date: 2026-03-28
surface: agent
model: claude-opus-4-6
feature: 002-apply-online
branch: 002-apply-online
user: Shahzad Ahmed
command: /sp.implement Phase 8: US5A — Admin Manual Entry & Claim Flow (Priority: P1)
labels: ["manual-entry", "claim-flow", "US5A", "phase-8", "admin"]
links:
  spec: specs/002-apply-online/spec.md
  ticket: null
  adr: null
  pr: null
files:
  - app/(dashboard)/dashboard/admin/admissions/manual-entry/actions.ts
  - app/(dashboard)/dashboard/admin/admissions/manual-entry/page.tsx
  - components/dashboard/admin/admissions/ManualEntryForm.tsx
  - app/(dashboard)/dashboard/admin/admissions/claims/actions.ts
  - app/(dashboard)/dashboard/admin/admissions/claims/page.tsx
  - components/dashboard/admin/admissions/ClaimRequestList.tsx
  - app/(auth)/signup/actions.ts
  - lib/validations/auth.ts
  - lib/dashboard-navigation.ts
  - specs/002-apply-online/tasks.md
tests:
  - TypeScript compilation check (npx tsc --noEmit) — PASS (0 source errors)
---

## Prompt

Phase 8: US5A — Admin Manual Entry & Claim Flow (Priority: P1)

## Response snapshot

Implemented all 7 Phase 8 tasks (T071–T077) plus navigation update (T082):

**Manual Entry (T071–T073):**
- Server actions: `createManualEntry` (creates Student userId=null + AcademicRecords + AdmissionApplication source=MANUAL + CourseSelections in $transaction), `createManualApplicationForExisting` (for existing manual students), `checkCnicExists` (CNIC duplicate detection), `getOpenWindows`, `getCoursesForWindow`
- ManualEntryForm: Multi-section form (personal, contact, guardian, academic records, application details with window/preference/course selection), CNIC duplicate warning with "Use existing profile" checkbox, AlertDialog for CNIC conflict resolution
- Manual entry page with admin/staff auth guard

**Claim Flow (T074–T077):**
- Server actions: `listClaimRequests` (with status filter), `approveClaim` (links targetStudent.userId to claimant in $transaction, auto-rejects other pending claims), `rejectClaim` (creates new Student for claimant in $transaction)
- ClaimRequestList: Table with claimant/target details, approve/reject buttons, confirmation dialogs
- Claims page with admin auth guard
- Extended signup action: optional CNIC field in registration schema, checks for manual students with matching CNIC, creates ProfileClaimRequest instead of Student when match found

**Navigation (T082):**
- Added Manual Entry, Profile Claims, and Merit List links to admin admissions nav

## Outcome

- ✅ Impact: Full Phase 8 (US5A) implemented — admin manual entry + CNIC claim flow
- 🧪 Tests: TypeScript compilation passes with 0 source errors
- 📁 Files: 10 files created/modified
- 🔁 Next prompts: Phase 9 (Merit List), Phase 10 (Polish), T084 (admissions layout)
- 🧠 Reflection: Followed existing patterns for server actions, form components, and page structure. Reused validation schemas from student-profile.ts and application.ts.

## Evaluation notes (flywheel)

- Failure modes observed: None — clean implementation following established patterns
- Graders run and results (PASS/FAIL): tsc --noEmit PASS
- Prompt variant (if applicable): Standard /sp.implement
- Next experiment (smallest change to try): Consider integration tests for claim flow edge cases
