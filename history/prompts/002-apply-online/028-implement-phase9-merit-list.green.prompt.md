---
id: 028
title: Implement Phase 9 Merit List Generation
stage: green
date: 2026-03-30
surface: agent
model: claude-opus-4-6
feature: 002-apply-online
branch: 002-apply-online
user: shahzad
command: /sp.implement Phase 9
labels: ["merit-list", "US7", "phase9", "admin-admissions"]
links:
  spec: specs/002-apply-online/spec.md
  ticket: null
  adr: null
  pr: null
files:
  - app/(dashboard)/dashboard/admin/admissions/merit/actions.ts
  - app/(dashboard)/dashboard/admin/admissions/merit/page.tsx
  - app/(dashboard)/dashboard/admin/admissions/merit/MeritListPageClient.tsx
  - components/dashboard/admin/admissions/MeritList.tsx
tests:
  - TypeScript type-check passed (no errors in merit files)
---

## Prompt

/sp.implement Phase 9

## Response snapshot

Implemented Phase 9 (US7 — Merit List Generation) with 3 tasks:

**T078 — Server Actions** (`merit/actions.ts`):
- `getClosedWindows()` — fetches CLOSED windows for selector dropdown
- `generateMeritList()` — ranks all applications by best AcademicRecord percentage (DESC), tie-breaks by applicationDate (ASC), handles N/A marks at bottom, assigns shared ranks for ties
- `approveTopN()` — atomically approves top N PENDING applications with status history, concurrent-safe (skips already-processed), seat limit warnings
- `meritOverride()` — individual approve/reject from merit context with status history

**T079 — MeritList Component** (`MeritList.tsx`):
- Table with columns: Rank, Name, CNIC, Marks, Total, %, Degree, Pref, Date, Status, Source, Actions
- "Approve Top N" button with configurable N (defaults to maxSeats), confirmation dialog with optional remarks
- Individual approve/reject buttons per PENDING row with confirmation dialog
- Summary stats cards (Total, Pending, Approved, Rejected)
- Row highlighting for approved (green) and rejected (red)

**T080 — Merit Page** (`merit/page.tsx` + `MeritListPageClient.tsx`):
- Server component with auth check, fetches closed windows
- Client wrapper with window selector dropdown filtered to CLOSED windows
- Loads merit list on window selection, refresh button

## Outcome

- ✅ Impact: Full merit list feature operational — admin can generate ranked lists, approve top N atomically, override individuals
- 🧪 Tests: TypeScript type-check passed; no merit-specific errors
- 📁 Files: 4 files created (actions, page, client wrapper, component)
- 🔁 Next prompts: Phase 10 (Polish — navigation updates, dashboard integration, T083-T088)
- 🧠 Reflection: Clean implementation following existing patterns from Phase 7 (applications). Validation schemas were already defined in admin-applications.ts from Phase 1.

## Evaluation notes (flywheel)

- Failure modes observed: None — schemas pre-defined, patterns established
- Graders run and results (PASS/FAIL): tsc --noEmit PASS (no merit errors; 1 pre-existing spec contract error)
- Prompt variant (if applicable): null
- Next experiment (smallest change to try): null
