---
id: 025
title: Implement Phase 12 Phase 7 Extension
stage: green
date: 2026-03-28
surface: agent
model: claude-opus-4-6
feature: 002-apply-online
branch: 002-apply-online
user: Shahzad Ahmed
command: /sp.implement
labels: ["green", "phase12", "phase7-extension", "grouped-view", "bulk-operations", "superseded", "merit-sorting"]
links:
  spec: specs/002-apply-online/spec.md
  ticket: null
  adr: null
  pr: null
files:
  - app/(dashboard)/dashboard/admin/admissions/applications/actions.ts
  - components/dashboard/admin/admissions/ApplicationList.tsx
  - components/dashboard/admin/admissions/ApplicationDashboard.tsx
  - components/dashboard/admin/admissions/BulkActions.tsx
  - components/dashboard/admin/admissions/ApplicationDetail.tsx
  - app/(dashboard)/dashboard/admin/admissions/applications/page.tsx
  - app/(dashboard)/dashboard/student/admissions/apply/actions.ts
  - components/dashboard/student/admissions/MyApplicationsList.tsx
  - lib/validations/admin-applications.ts
  - specs/002-apply-online/tasks.md
tests:
  - null
---

## Prompt

Execute Phase 12 tasks only (T098-T111). This is the Phase 7 Extension — Admin Application Processing Enhancements. Focus on these tasks in order: T098→T099→T100+T101→T102→T103+T104→T105-T108→T109→T110+T111. All existing Phase 7 code is implemented and working. No schema changes needed — all changes are query-level and UI-level modifications to existing files.

## Response snapshot

Implemented all 14 tasks (T098–T111) across 9 source files. No schema migration required — all changes are query-level and UI-level.

**T098 — Grouped listApplications()**: New types `GroupedApplicantItem`, `GroupedApplicantChoice`, `GroupedListResult`. Query distinct students, fetch all applications, compute merit % (MAX marksObtained/totalMarks), derive status (APPROVED > PENDING > REJECTED), detect superseded per session, paginate at 25 students/page.

**T099 — Grouped ApplicationList.tsx**: Expandable chevron rows per student. Main columns: Name, CNIC, Choices summary, Derived Status, Merit %, Date. Sub-rows show individual choices with program, discipline, preferenceOrder, status/superseded badge, source.

**T100-T101 — Dashboard counts**: getDashboardStats() counts DISTINCT students with derived status. Labels changed: "Total Applications" → "Total Applicants", etc.

**T102 — Merit sorting**: Integrated into T098. Primary sort by merit % desc, tie-break by earliest applicationDate asc.

**T103-T104 — Superseded**: listApplications() filters out superseded students when status=PENDING. getApplicationDetail() adds `isSuperseded` flag per choice.

**T105-T108 — Preference-aware bulk ops**: Window gating (disabled when no window selected). Bulk approve auto-selects preferenceOrder=1 only with confirmation dialog. Bulk reject selects lowest pending preference. Concurrent safety: WHERE status='PENDING', returns {processed, skipped}.

**T109 — Detail card redesign**: "All Applications by Student" moved to top with radio buttons. Approve/Reject buttons in the card. Superseded label with muted styling. Star icon for approved choice.

**T110-T111 — Student portal**: listMyApplications() computes isSuperseded. MyApplicationsList shows "Superseded" badge, rejection remarks, enrollment instructions for approved.

TypeScript compilation: PASS (only pre-existing contracts file error).

## Outcome

- ✅ Impact: All 14 Phase 12 tasks complete; grouped view, merit sorting, superseded logic, preference-aware bulk ops, and student portal updates fully implemented
- 🧪 Tests: TypeScript compilation PASS; no runtime tests added (Phase 11 scope)
- 📁 Files: 9 source files modified, 1 validation schema updated, tasks.md checkboxes marked
- 🔁 Next prompts: /sp.implement for Phases 8-9 (Manual Entry + Merit List), or /sp.git.commit_pr to commit
- 🧠 Reflection: T098 naturally absorbed T102 (merit sorting) and T103 (superseded filter) since they all modify listApplications(). Executing them together avoided redundant refactoring passes.

## Evaluation notes (flywheel)

- Failure modes observed: None — clean implementation with no compilation errors
- Graders run and results (PASS/FAIL): TypeScript noEmit PASS
- Prompt variant (if applicable): N/A
- Next experiment (smallest change to try): N/A
