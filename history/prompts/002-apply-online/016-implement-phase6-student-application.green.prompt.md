---
id: "016"
title: Implement Phase 6 Student Application
stage: green
date: 2026-03-25
surface: agent
model: claude-opus-4-6
feature: 002-apply-online
branch: main
user: shahzad
command: /sp.implement Phase 6
labels: ["US3", "US4", "US8", "student-admissions", "application-submission", "course-selection"]
links:
  spec: specs/002-apply-online/spec.md
  ticket: null
  adr: null
  pr: null
files:
  - app/(dashboard)/dashboard/student/admissions/apply/actions.ts
  - app/(dashboard)/dashboard/student/admissions/page.tsx
  - app/(dashboard)/dashboard/student/admissions/apply/[windowId]/page.tsx
  - app/(dashboard)/dashboard/student/admissions/my-applications/page.tsx
  - components/dashboard/student/admissions/OpenAdmissionsList.tsx
  - components/dashboard/student/admissions/CourseSelectionPanel.tsx
  - components/dashboard/student/admissions/ApplicationForm.tsx
  - components/dashboard/student/admissions/MyApplicationsList.tsx
tests:
  - npx tsc --noEmit (PASS — only pre-existing contracts error)
---

## Prompt

Phase 6

## Response snapshot

Implemented Phase 6 (US3, US4, US8 — Student Browsing, Application & Outcomes) with 10 tasks (T052–T061):

**Server Actions** (`actions.ts`):
- `listOpenAdmissions`: Fetches OPEN windows within date range with course info, elective limits, canApply checks (max apps, existing app, pending claim, seats)
- `getWindowForApplication`: Window detail for application form with full course lists
- `submitApplication`: Full validation pipeline (profile completeness, window status/dates, duplicate check, max apps per program+session, preference uniqueness, elective count validation, elective validity) → creates Application + CourseSelections + StatusHistory in $transaction
- `getStudentProfileSummary`: Profile summary with completeness check for application form display
- `getUsedPreferences`: Returns used preference orders for preference selector
- `listMyApplications`: All student applications with course selections, status, remarks

**Components**:
- `OpenAdmissionsList`: Card grid with expandable course info, days remaining, seats, Apply/View buttons with disabled states and reasons
- `CourseSelectionPanel`: Compulsory courses (disabled checked) + elective checkboxes with min/max counter and validation
- `ApplicationForm`: Multi-card form (window info, profile summary, preference selector, course selection, confirmation dialog, success view with reference ID)
- `MyApplicationsList`: Application cards with status badges, expandable course selections, approval/rejection details

**Pages**:
- Student admissions page with profile-completion banner
- Application form page with window validation and profile redirect
- My applications page with refresh capability

## Outcome

- ✅ Impact: Students can browse open admissions, submit applications with elective selection and preference order, and view outcomes
- 🧪 Tests: TypeScript compilation PASS
- 📁 Files: 8 new files created (1 actions, 4 components, 3 pages)
- 🔁 Next prompts: Phase 7 (US5/US6 — Admin Views & Processes Applications)
- 🧠 Reflection: All 10 server-side validations from contract implemented; course selection uses CourseDiscipline join table per data model

## Evaluation notes (flywheel)

- Failure modes observed: None — clean compilation
- Graders run and results (PASS/FAIL): tsc --noEmit PASS
- Prompt variant (if applicable): null
- Next experiment (smallest change to try): Test with real data after seeding
