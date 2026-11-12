---
id: 026
title: Fix Phase 12 Bug Rounds 1-3
stage: green
date: 2026-03-28
surface: agent
model: claude-opus-4-6
feature: 002-apply-online
branch: 002-apply-online
user: shahzad
command: /sp.implement (bugfix continuation)
labels: ["phase12", "bugfix", "admin-applications", "student-dashboard"]
links:
  spec: specs/002-apply-online/spec.md
  ticket: null
  adr: null
  pr: null
files:
  - app/(dashboard)/dashboard/admin/admissions/applications/actions.ts
  - components/dashboard/admin/admissions/ApplicationList.tsx
  - components/dashboard/admin/admissions/ApplicationDetail.tsx
  - components/dashboard/admin/admissions/BulkActions.tsx
  - app/(dashboard)/dashboard/student/admissions/apply/actions.ts
  - components/dashboard/student/admissions/MyApplicationsList.tsx
  - app/(dashboard)/dashboard/student/page.tsx
  - components/dashboard/student/ApplicationView.tsx
tests:
  - TypeScript compilation check (npx tsc --noEmit) — PASS
---

## Prompt

Round 1: (a) Application Info card should dynamically update when radio button changes in "All Applications by Student" card, (b) Bulk operations should only work on PENDING applicants, (c) asked for remaining issues.

Round 2: (a) Superseded flags should update in real-time on approval, (b) Eye/view button only on main row not sub-rows, (c) Select All should only select PENDING students.

Round 3: Student Dashboard overview page still shows "Application Under Review" even after approval/all-rejected — should match messaging from `/dashboard/student/admissions/my-applications`.

## Response snapshot

Fixed all 8 issues across 3 rounds of feedback:

1. **Dynamic Application Info card** — Enriched `allApplicationsByStudent` data in `getApplicationDetail()` to include applicationDate, decisionDate, remarks, source, courseSelections, isSuperseded. Detail card now renders from `selectedChoice` state driven by radio buttons.

2. **Bulk ops PENDING-only** — Added `pendingItems` filter in ApplicationList. Shows yellow Alert listing non-PENDING students that must be deselected. BulkActions blocked when non-PENDING selected.

3. **Real-time superseded** — `handleApprove` in ApplicationDetail sets `isSuperseded: true` on other PENDING choices in same session. `handleReprocess` re-evaluates superseded flags.

4. **Eye button main row only** — Removed view button from sub-rows, replaced with empty `<TableCell />`.

5. **Select All PENDING only** — `handleSelectAll` and `allSelected` now use `pendingItems` array instead of all items.

6. **Student Dashboard banner fix** — Enriched Prisma query in `page.tsx` to include preferenceOrder, source, admissionWindow (sessionId, program, discipline, session). Rewrote `ApplicationView.tsx` to derive banner from actual application statuses (hasApproved → green, allRejected → red, hasPending → blue, none → amber "Complete Profile").

7. **Student portal superseded** — Added `isSuperseded` to `MyApplicationItem`, computed via `approvedSessionIds` Set pattern. Badge shows "Superseded" label.

8. **Rejection/Approved alerts** — Added fallback rejection message and enrollment instructions to MyApplicationsList.

All changes compile cleanly with `npx tsc --noEmit`.

## Outcome

- ✅ Impact: All 8 user-reported issues fixed across admin and student portals
- 🧪 Tests: TypeScript compilation — PASS
- 📁 Files: 8 files modified (4 admin, 4 student)
- 🔁 Next prompts: Manual QA testing of all fixed scenarios
- 🧠 Reflection: Deriving UI state from actual data (application statuses) rather than stored status fields prevents stale display issues

## Evaluation notes (flywheel)

- Failure modes observed: Static card content when dynamic selection expected; stale status banners relying on student.status instead of application-level data; Select All not respecting derived status
- Graders run and results (PASS/FAIL): tsc --noEmit PASS
- Prompt variant (if applicable): Multi-round bugfix (3 rounds, 8 issues)
- Next experiment: Consider extracting superseded detection into shared utility since pattern is duplicated across admin/student
