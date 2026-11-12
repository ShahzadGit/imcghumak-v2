---
id: 014
title: Implement Phase 4 Student Profile
stage: green
date: 2026-03-23
surface: agent
model: claude-opus-4-6
feature: 002-apply-online
branch: 002-apply-online
user: Shahzad Ahmed
command: /sp.implement
labels: ["server-actions", "forms", "components", "phase-4", "US3A", "student-profile"]
links:
  spec: specs/002-apply-online/spec.md
  ticket: null
  adr: null
  pr: null
files:
  - app/(dashboard)/dashboard/student/profile/actions.ts
  - app/(dashboard)/dashboard/student/profile/page.tsx
  - components/dashboard/student/profile/ProfileTabs.tsx
  - components/dashboard/student/profile/PersonalInfoTab.tsx
  - components/dashboard/student/profile/ContactDetailsTab.tsx
  - components/dashboard/student/profile/GuardianInfoTab.tsx
  - components/dashboard/student/profile/AcademicRecordsTab.tsx
  - components/ui/calendar.tsx
  - components/ui/popover.tsx
  - components/ui/textarea.tsx
  - specs/002-apply-online/tasks.md
tests:
  - npx tsc --noEmit (excluding spec contracts — PASS)
---

## Prompt

Phase 4 US3A

## Response snapshot

Implemented all 8 Phase 4 tasks (T039–T046) for US3A — Student Completes Profile:

**Server Actions (1 file)**:
1. **Student profile actions** (`profile/actions.ts`): getProfile (with tab completion status computation), savePersonalInfo (with CNIC uniqueness check), saveContact, saveGuardian, addAcademicRecord, updateAcademicRecord, deleteAcademicRecord — all with APPLICANT status lock enforcement
2. **Admin edit** (`profile/actions.ts`): adminEditProfile — no status restriction, Admin/Staff auth only, partial field updates

**Components (5 files)**:
- **ProfileTabs**: Container with 4 tabs (Personal, Contact, Guardian, Academic Records) using shadcn Tabs, completion indicators (CheckCircle2/Circle icons) per tab
- **PersonalInfoTab**: fullName, dob (Calendar date picker via Popover), gender (Select), CNIC (13-digit), avatar URL, boardOrUniReg — React Hook Form + Zod
- **ContactDetailsTab**: contact phone, contactWtp, presentAddress (Textarea)
- **GuardianInfoTab**: guardianName, guardianContact, guardianCNIC, guardianOccupation, guardianAddress
- **AcademicRecordsTab**: Data table with add/edit/delete via Dialog, form fields: degreeName, boardName, passingYear, boardRollNo, totalMarks, marksObtained, grade

**Page (1 file)**: Client component with loading state, read-only mode + lock message when status ≠ APPLICANT, completion banner for APPLICANT status

**New UI components installed**: calendar (react-day-picker), popover, textarea via shadcn

## Outcome

- ✅ Impact: Phase 4 complete — Students can fill personal, contact, guardian, and academic record data via tabbed interface with independent per-tab saves and completion indicators. Profile locked for non-APPLICANT students. Admin can edit any profile without status restriction.
- 🧪 Tests: TypeScript compilation passes (excluding pre-existing spec contracts error)
- 📁 Files: 7 new files created, 3 UI components installed, 1 file updated (tasks.md T039–T046 marked [X])
- 🔁 Next prompts: Phase 5 (US2 — Admin Opens Admission Window, T047–T051) depends on Phase 3 which is complete
- 🧠 Reflection: Clean implementation following Phase 3 patterns. All server actions use status-based lock enforcement (verifyStudentApplicant helper). Calendar/Popover installed for date picker in PersonalInfoTab. Each tab saves independently with success/error feedback. Tab completion computed from database state.

## Evaluation notes (flywheel)

- Failure modes observed: shadcn calendar install required separate command (button overwrite prompt blocked batch install)
- Graders run and results (PASS/FAIL): tsc --noEmit PASS (excluding spec contracts)
- Prompt variant (if applicable): N/A
- Next experiment (smallest change to try): N/A
