# Implementation Plan: Apply Online — Admission Management System

**Branch**: `002-apply-online` | **Date**: 2026-03-20 | **Spec**: `specs/002-apply-online/spec.md`
**Input**: Feature specification from `specs/002-apply-online/spec.md`

## Summary

Build a complete online admission management system allowing Admin/Staff to manage academic lookup data (Programs, Disciplines, Courses, Sessions), open admission windows, enter manual applications, and process applications with merit list support. Students complete profiles, browse open admissions with course details, select elective courses, and submit applications with preference ordering. The system supports CNIC-based profile claim flow for manual-to-online student merging.

**Technical approach**: Server Actions with Zod validation (matching existing pattern in `app/(dashboard)/dashboard/admin/users/actions.ts`), Prisma ORM for all database operations, Next.js App Router with route groups for dashboard pages, and shadcn/ui components for the UI layer.

## Technical Context

**Language/Version**: TypeScript (strict mode), Next.js 15.3.8 (App Router)
**Primary Dependencies**: Prisma 6.11.1, Auth.js v5 (next-auth 5.0.0-beta.30), Zod 3.25, React Hook Form 7.71, shadcn/ui (Radix primitives), Tailwind CSS v4, date-fns 4.1
**Storage**: PostgreSQL with Prisma ORM (connection pooling via @prisma/extension-accelerate on Vercel)
**Testing**: To be configured (constitution requires unit, integration, component, E2E tests)
**Target Platform**: Web (Vercel or self-hosted)
**Project Type**: Web application (Next.js App Router, single project)
**Performance Goals**: SC-001 through SC-014 per spec (e.g., application submission < 3 min, merit list for 500 applicants < 5 sec, bulk process 100 apps < 30 sec)
**Constraints**: ~2000 students, 10-20 Admin/Staff. All bulk operations must be atomic (transactional). Profile locked after status change.
**Scale/Scope**: ~2000 students, 17 schema changes, 8 user stories, 44 functional requirements, 19 edge cases

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Article | Gate | Status | Notes |
|---------|------|--------|-------|
| I — Spec-First | Spec approved before planning | PASS | Spec complete with 5 clarification sessions, 20 Q&A entries |
| II — Quality & Validation | Tests defined for acceptance criteria | PASS | 70+ acceptance scenarios defined as Given/When/Then; test tasks T089–T097 in Phase 11 cover all user stories |
| IV.4 — Smallest Viable Diff | Changes minimal and focused | PASS | 17 schema changes all traced to spec requirements; no unrelated changes |
| V.1 — Official Stack | No stack deviations | PASS | Using Next.js 15, TypeScript, PostgreSQL/Prisma, Tailwind/shadcn, Auth.js, Zod, RHF — all per constitution |
| VI — Security | Server-side auth/validation | PASS | All actions use server-side auth checks (existing pattern); Zod validation on server; RBAC via role checks |
| VII — Accessibility | WCAG 2.2 AA for public pages | PASS | Dashboard pages are authenticated (not public); forms will use proper labels/ARIA per shadcn defaults |
| VIII — Performance | DB queries optimized | PASS | All new entities include @@index directives; merit list query uses indexed marksObtained sort |
| IX — Structure | Follows directory conventions | PASS | Server actions in route dirs, components in components/, validations in lib/validations/ |

**Gate result**: ALL PASS — proceed to Phase 0.

**Phase J re-check (2026-03-28)**: ALL PASS — no new dependencies, no schema changes, no stack deviations. Phase J enhances existing Phase F code using the same patterns (Server Actions, Prisma queries, shadcn components). Constitution compliance maintained.

## Project Structure

### Documentation (this feature)

```text
specs/002-apply-online/
├── plan.md              # This file
├── research.md          # Phase 0 output
├── data-model.md        # Phase 1 output
├── quickstart.md        # Phase 1 output
├── contracts/           # Phase 1 output (server action contracts)
│   ├── lookup-data.ts   # Program, Discipline, Course, Session CRUD
│   ├── admission-window.ts  # Window CRUD + lifecycle
│   ├── student-profile.ts   # Profile management
│   ├── application.ts       # Submit, view applications
│   ├── admin-applications.ts # Dashboard, filtering, processing
│   ├── merit-list.ts        # Merit generation + bulk approve
│   └── manual-entry.ts      # Manual admission + claim flow
└── tasks.md             # Phase 2 output (/sp.tasks command)
```

### Source Code (repository root)

```text
prisma/
├── schema.prisma              # 17 schema changes (new models, field additions, relation fixes)
└── migrations/                # New migration for 002-apply-online

app/(dashboard)/dashboard/
├── admin/
│   ├── academic/              # US1: Program, Discipline, Course, Section, Session CRUD
│   │   ├── programs/
│   │   │   ├── page.tsx
│   │   │   └── actions.ts
│   │   ├── disciplines/
│   │   │   ├── page.tsx
│   │   │   └── actions.ts
│   │   ├── courses/
│   │   │   ├── page.tsx
│   │   │   └── actions.ts
│   │   ├── sections/
│   │   │   ├── page.tsx
│   │   │   └── actions.ts
│   │   └── sessions/
│   │       ├── page.tsx
│   │       └── actions.ts
│   ├── admissions/            # US2, US5, US5A, US6, US7: Window mgmt, applications, merit
│   │   ├── windows/
│   │   │   ├── page.tsx       # List + create windows
│   │   │   ├── [id]/
│   │   │   │   └── page.tsx   # Window detail + applications
│   │   │   └── actions.ts
│   │   ├── applications/
│   │   │   ├── page.tsx       # Dashboard stats + filterable list
│   │   │   ├── [id]/
│   │   │   │   └── page.tsx   # Application detail
│   │   │   └── actions.ts
│   │   ├── manual-entry/
│   │   │   ├── page.tsx       # Manual application form
│   │   │   └── actions.ts
│   │   ├── merit/
│   │   │   ├── page.tsx       # Merit list view
│   │   │   └── actions.ts
│   │   └── claims/
│   │       ├── page.tsx       # Profile claim requests
│   │       └── actions.ts
│   └── users/                 # Existing (spec 001)
├── student/
│   ├── profile/               # US3A: Tabbed profile management
│   │   ├── page.tsx
│   │   └── actions.ts
│   ├── admissions/            # US3, US4, US8: Browse + apply + view outcomes
│   │   ├── page.tsx           # Open admissions list
│   │   ├── apply/
│   │   │   ├── [windowId]/
│   │   │   │   └── page.tsx   # Application form
│   │   │   └── actions.ts
│   │   └── my-applications/
│   │       └── page.tsx       # My applications list
│   └── page.tsx               # Existing student dashboard

components/dashboard/
├── admin/
│   ├── academic/              # CRUD forms/tables for lookup data
│   │   ├── ProgramForm.tsx
│   │   ├── ProgramList.tsx
│   │   ├── DisciplineForm.tsx
│   │   ├── DisciplineList.tsx
│   │   ├── CourseForm.tsx
│   │   ├── CourseList.tsx
│   │   ├── SectionForm.tsx
│   │   ├── SessionForm.tsx
│   │   └── CourseDisciplineManager.tsx
│   ├── admissions/
│   │   ├── WindowForm.tsx
│   │   ├── WindowList.tsx
│   │   ├── ApplicationDashboard.tsx
│   │   ├── ApplicationList.tsx
│   │   ├── ApplicationDetail.tsx
│   │   ├── BulkActions.tsx
│   │   ├── MeritList.tsx
│   │   ├── ManualEntryForm.tsx
│   │   └── ClaimRequestList.tsx
│   └── UserList.tsx           # Existing
├── student/
│   ├── profile/
│   │   ├── ProfileTabs.tsx
│   │   ├── PersonalInfoTab.tsx
│   │   ├── ContactDetailsTab.tsx
│   │   ├── GuardianInfoTab.tsx
│   │   └── AcademicRecordsTab.tsx
│   ├── admissions/
│   │   ├── OpenAdmissionsList.tsx
│   │   ├── ApplicationForm.tsx
│   │   ├── CourseSelectionPanel.tsx
│   │   └── MyApplicationsList.tsx
│   ├── ApplicationView.tsx    # Existing
│   └── ...                    # Existing status views

lib/
├── validations/
│   ├── auth.ts                # Existing
│   ├── user.ts                # Existing
│   ├── academic.ts            # New: Program, Discipline, Course, Section, Session schemas
│   ├── admission-window.ts    # New: Window CRUD + lifecycle schemas
│   ├── student-profile.ts     # New: Profile tab schemas
│   ├── application.ts         # New: Application submission schemas
│   └── admin-applications.ts  # New: Filtering, processing, merit schemas
├── prisma.ts                  # Existing
├── auth.ts                    # Existing
└── auth-utils.ts              # Existing
```

**Structure Decision**: Follows existing Next.js App Router conventions established in spec 001. Server actions colocated with route pages. Components organized by role → feature. Validation schemas in `lib/validations/`. No new top-level directories needed.

## Implementation Phases

### Phase A — Schema Migration (Foundation)

All 17 schema changes applied in a single migration. This is the foundation for all subsequent phases.

**Changes** (detailed in `data-model.md`):
1. New `ApplicationSource` enum (ONLINE, MANUAL)
2. New `ClaimStatus` enum (PENDING, APPROVED, REJECTED)
3. New `CourseDiscipline` model (many-to-many Course↔Discipline)
4. New `ApplicationCourseSelection` model (application↔course join)
5. New `ApplicationStatusHistory` model (status change audit trail)
6. New `ProfileClaimRequest` model (claim flow tracking)
7. Add `minElectives`, `maxElectives` to `ProgramDiscipline`
8. Add `maxApplicationsPerStudent` to `Program`
9. Remove `maxApplicationsPerStudent` from `AdmissionWindow`
10. Add guardian fields to `Student` (5 fields)
11. Make `Student.userId` nullable
12. Add `fullName` to `Student`
13. Fix `Student.parentId` → `Parent.id` relation
14. Remove `Student.applicationDate`
15. Add `source` field to `AdmissionApplication`
16. Remove `Course.disciplineId` FK (replaced by CourseDiscipline)
17. Update `Course` discipline relation → `CourseDiscipline[]`

**Dependency**: None — this is the first phase.

### Phase B — Lookup Data CRUD (US1)

Admin CRUD for Programs, Disciplines, Courses (with CourseDiscipline), Sections, Sessions. This must complete before windows can be opened.

**Routes**: `app/(dashboard)/dashboard/admin/academic/*`
**Server Actions**: `actions.ts` per entity with Zod validation
**Components**: Form dialogs + data tables for each entity
**Validations**: `lib/validations/academic.ts`

**Dependency**: Phase A (schema)

### Phase C — Student Profile Management (US3A)

Tabbed profile page for students. Required before application submission can be built.

**Routes**: `app/(dashboard)/dashboard/student/profile/`
**Components**: `ProfileTabs.tsx` + 4 tab components
**Server Actions**: Per-tab save with status-based lock enforcement
**Validations**: `lib/validations/student-profile.ts`

**Dependency**: Phase A (guardian fields, fullName on Student)

### Phase D — Admission Window Management (US2)

Admin creates/manages admission windows with lifecycle transitions.

**Routes**: `app/(dashboard)/dashboard/admin/admissions/windows/`
**Components**: `WindowForm.tsx`, `WindowList.tsx`
**Server Actions**: Create, update status, enforce uniqueness
**Validations**: `lib/validations/admission-window.ts`

**Dependency**: Phase B (Programs, Disciplines, Sessions must exist)

### Phase E — Student Browsing & Application (US3, US4, US8)

Students browse open admissions (with startDate/endDate filtering), submit applications with preference order and elective course selection, and view outcomes.

**Routes**: `app/(dashboard)/dashboard/student/admissions/*`
**Components**: `OpenAdmissionsList.tsx`, `ApplicationForm.tsx`, `CourseSelectionPanel.tsx`, `MyApplicationsList.tsx`
**Server Actions**: Browse windows, submit application (with course selection), view own applications
**Validations**: `lib/validations/application.ts`

**Dependency**: Phase C (profile must be complete), Phase D (windows must exist)

### Phase F — Admin Application Management (US5, US6)

Dashboard stats, filterable application list, individual and bulk processing.

**Routes**: `app/(dashboard)/dashboard/admin/admissions/applications/*`
**Components**: `ApplicationDashboard.tsx`, `ApplicationList.tsx`, `ApplicationDetail.tsx`, `BulkActions.tsx`
**Server Actions**: Filter, approve, reject, bulk operations (transactional)
**Validations**: `lib/validations/admin-applications.ts`

**Dependency**: Phase E (applications must exist to manage)

### Phase G — Manual Entry & Claim Flow (US5A)

Admin enters manual applications. CNIC-based claim flow for profile linking.

**Routes**: `app/(dashboard)/dashboard/admin/admissions/manual-entry/`, `claims/`
**Components**: `ManualEntryForm.tsx`, `ClaimRequestList.tsx`
**Server Actions**: Create manual student + application, claim request management
**Validations**: Reuses `student-profile.ts` + `application.ts` schemas

**Dependency**: Phase F (same admin interface context), Phase A (ProfileClaimRequest model)

### Phase H — Merit List (US7)

Generate merit lists for closed windows, approve top N, manual overrides.

**Routes**: `app/(dashboard)/dashboard/admin/admissions/merit/`
**Components**: `MeritList.tsx`
**Server Actions**: Generate ranked list, approve top N, individual overrides
**Validations**: `lib/validations/admin-applications.ts` (extended)

**Dependency**: Phase F (applications must be processable)

### Phase I — Dashboard & Navigation Updates

Update admin and student dashboard navigation to include new sections. Update student dashboard `ApplicationView` to show richer application data with course selections.

**Dependency**: All previous phases

## Complexity Tracking

No constitution violations detected. All design decisions use the official stack.

## Architectural Decisions

### AD-1: Server Actions over API Routes

**Decision**: Use Next.js Server Actions (colocated `actions.ts` files) for all mutations and data fetching.
**Rationale**: Matches existing pattern (`app/(dashboard)/dashboard/admin/users/actions.ts`). Type-safe end-to-end. No separate API layer to maintain. Automatic `revalidatePath` integration.
**Alternative rejected**: REST API routes — would introduce a separate API surface inconsistent with existing codebase.

### AD-2: Single Migration for All Schema Changes

**Decision**: Apply all 14+ schema changes in one Prisma migration.
**Rationale**: The changes are interdependent (e.g., removing `Course.disciplineId` requires `CourseDiscipline` to exist first). A single migration ensures atomicity and avoids intermediate broken states.
**Alternative rejected**: Multiple sequential migrations — risk of partial application and harder rollback.

### AD-3: CourseCombination as Derived, Not Stored

**Decision**: `CourseCombination` (the unique set of electives a student selected) is computed at query time from `ApplicationCourseSelection` joins, not stored as a separate entity.
**Rationale**: Storing would require maintaining denormalized data. At ~2000 students, the join query is performant. Avoids consistency issues when course names change.
**Alternative rejected**: Materialized `CourseCombination` table — premature optimization for this scale.

### AD-4: ActionResult Pattern for Server Actions

**Decision**: All server actions return `ActionResult<T> = { success: true; data: T } | { success: false; error: string }`.
**Rationale**: Already established in `actions.ts` (spec 001). Provides consistent error handling across all features.

### AD-5: Tabbed Profile with Independent Saves

**Decision**: Student profile uses client-side tabs (shadcn Tabs component) with each tab having its own form and save action.
**Rationale**: Matches spec requirement (FR-010A). Independent saves reduce data loss risk and allow progressive completion.

📋 **Architectural decision detected**: Server Actions vs API Routes for admission management + Single migration strategy for 17 schema changes. Document reasoning and tradeoffs? Run `/sp.adr "server-actions-and-migration-strategy"`

---

## Phase J — Admin Application Processing Extensions (Phase 7 Enhancement)

**Date added**: 2026-03-28
**Spec sessions**: Clarifications 2026-03-27 (5 Q&A), 2026-03-28 (5 Q&A), 2026-03-28 validation
**Dependency**: Phase F (fully implemented) — this phase enhances existing Phase F code
**No schema changes required** — all enhancements are query-level and UI-level

### Summary

Extends the existing Admin Application Management (US5/US6) with grouped applicant views, preference-aware bulk operations, merit-based sorting, and "Superseded" choice handling. No new database models or fields — all changes are in server actions, components, and query logic.

### J.1 — Grouped Applicant View (Query-Level)

**What changes**: The admin application list currently shows one row per `AdmissionApplication`. It must now show **one row per student** (grouped by `studentId` + session) with nested choice details.

**Files to modify**:
- `app/(dashboard)/dashboard/admin/admissions/applications/actions.ts` — `listApplications()` must GROUP BY studentId+sessionId, aggregate choices as nested array
- `components/dashboard/admin/admissions/ApplicationList.tsx` — render grouped rows with expandable nested choices
- `lib/validations/admin-applications.ts` — no schema changes needed

**Query approach**:
```
1. Query distinct students with applications in the filtered scope
2. For each student, include all their AdmissionApplication records (with window → program/discipline)
3. Derive student-level status: APPROVED > PENDING (non-superseded) > REJECTED
4. Sort by merit percentage (best AcademicRecord marksObtained/totalMarks)
5. Paginate on distinct students (not individual applications): page size = 25 students per page
```

**Pagination**: Page size changes from 50 (per-application rows) to **25** (per-student grouped rows). Each student row is expandable to show up to 3 nested choices, so 25 rows balances density with readability. Pagination uses `skip/take` on distinct studentIds, then fetches all applications for those students.

**Derived student-level status rules**:
- If ANY choice is APPROVED → row shows "Approved"
- Else if ANY choice is PENDING (and student has no approved choice in session) → "Pending"
- Else if ALL choices are REJECTED → "Rejected"

**UI changes to ApplicationList.tsx**:
- Each row shows: Student Name, CNIC, Program, Choices summary (e.g., "ICS (1st), Pre-Med (2nd)"), Derived Status, Marks %, Source
- Expandable row shows individual choice details (discipline, preference, individual status)
- Checkbox selects the student's relevant application (for bulk ops)

### J.2 — Dashboard Counts Reflect Unique Students

**What changes**: `getDashboardStats()` currently counts individual applications. Must count unique students.

**Files to modify**:
- `app/(dashboard)/dashboard/admin/admissions/applications/actions.ts` — `getDashboardStats()` must use `DISTINCT studentId` for counts
- `components/dashboard/admin/admissions/ApplicationDashboard.tsx` — label changes ("Total Applicants" not "Total Applications")

**Count logic**:
- Total Applicants = COUNT(DISTINCT studentId) in scope
- Pending = COUNT(DISTINCT studentId) where student has at least one PENDING choice and no APPROVED choice in session
- Approved = COUNT(DISTINCT studentId) where student has at least one APPROVED choice
- Rejected = COUNT(DISTINCT studentId) where ALL choices are REJECTED

### J.3 — Merit-Based Sorting

**What changes**: Current sort uses `applicationDate` (default) or in-memory marks sort. Must sort by merit percentage from best AcademicRecord.

**Files to modify**:
- `app/(dashboard)/dashboard/admin/admissions/applications/actions.ts` — `listApplications()` sort logic

**Merit formula**: `MAX(marksObtained / totalMarks)` across all student's AcademicRecords. This is the canonical sorting metric for admin list, bulk operations, and merit list.

**Implementation**:
- Join AcademicRecord, compute percentage, use as primary sort (descending)
- Tie-breaking: applicationDate (earlier first, per FR-038)
- Precompute in the grouped query to avoid N+1

### J.4 — Preference-Aware Bulk Operations

**What changes**: Current bulk approve/reject accepts arbitrary selected IDs. Must now enforce preference-aware auto-selection rules.

**Files to modify**:
- `components/dashboard/admin/admissions/BulkActions.tsx` — auto-selection logic, updated confirmation dialogs
- `components/dashboard/admin/admissions/ApplicationList.tsx` — window selector triggers button enable/disable
- `app/(dashboard)/dashboard/admin/admissions/applications/actions.ts` — `bulkApprove()` and `bulkReject()` enhanced

**Bulk Approve rules (FR-033A)**:
1. Requires a specific window selected (buttons disabled without selection, tooltip: "Select a specific window to enable")
2. Default status filter = PENDING
3. Auto-select only applications with `preferenceOrder = 1` for the selected window
4. Applications with preferenceOrder 2 or 3 are deselected (unchecked)
5. Confirmation dialog: "N applications with 1st-choice preference will be approved. M applicants with 2nd/3rd choice preference are excluded and must be handled individually. Proceed?"
6. On confirm: all selected → APPROVED in single transaction

**Bulk Reject rules (FR-033B)**:
1. Same window selection requirement
2. Auto-select `preferenceOrder = 1` applications
3. If a student's 1st choice is already REJECTED (in another window), their 2nd choice for this window is selected instead
4. Single shared remark entered in dialog, applied to all
5. On confirm: all selected → REJECTED in single transaction

**Concurrent operation handling (new)**:
- Both bulk actions check each application's current status at execution time
- Skip applications already processed since page load
- Report: "N processed, M skipped (already processed by another admin)"

### J.5 — Superseded Choice Hiding

**What changes**: When a student has an APPROVED choice, their other PENDING choices must be hidden from the admin pending list.

**Files to modify**:
- `app/(dashboard)/dashboard/admin/admissions/applications/actions.ts` — `listApplications()` filter logic
- `components/dashboard/admin/admissions/ApplicationDetail.tsx` — "All Applications by Student" card

**Query filter logic**:
- When listing PENDING applications for a window: EXCLUDE applications where the same student has ANY APPROVED application in the same session
- This is a subquery/NOT EXISTS filter: `WHERE NOT EXISTS (SELECT 1 FROM AdmissionApplication WHERE studentId = a.studentId AND status = 'APPROVED' AND window.sessionId = target_sessionId)`

**DB status**: Stays PENDING (no write). "Superseded" is derived at query time. Fully reversible — if Admin reverses an approval, the student's other choices automatically reappear in the pending list.

### J.6 — Application Detail Card Redesign

**What changes**: The "All Applications by Student" card (currently at bottom of detail view) must move to the top with radio buttons for choice selection and Approve/Reject buttons.

**Files to modify**:
- `components/dashboard/admin/admissions/ApplicationDetail.tsx` — restructure card order, add radio buttons + action buttons

**New card layout**:
```
┌──────────────────────────────────────────────┐
│ All Applications by Student                   │
│                                               │
│ ○ ICS (1st choice) — PENDING                 │
│ ● Pre-Med (2nd choice) — PENDING  [selected] │
│ ○ Humanities (3rd choice) — REJECTED          │
│                                               │
│ [Approve]  [Reject]                           │
│                                               │
│ If any choice APPROVED:                       │
│   ✓ ICS (1st choice) — APPROVED ★            │
│   ○ Pre-Med (2nd choice) — Superseded         │
│   ○ Humanities (3rd choice) — Superseded      │
└──────────────────────────────────────────────┘
```

- Radio buttons select which choice to act on
- Approve/Reject buttons act on the selected choice
- Approved choice highlighted; others show "Superseded" label
- Same approve/reject dialogs (remarks, confirmation) as current

### J.7 — Student Portal: Rejection Remarks & Superseded Labels

**What changes**: Student dashboard must show rejection remarks and "Superseded" labels on their application list.

**Files to modify**:
- `components/dashboard/student/admissions/MyApplicationsList.tsx` (or equivalent)
- `app/(dashboard)/dashboard/student/admissions/` actions (if not already returning remarks)

**Display rules**:
- Approved choice: highlighted with "Approved" badge + decision date + "Please visit the administration office for enrollment"
- Rejected choice: "Rejected" badge + decision date + rejection remarks text
- Superseded choice (PENDING in DB but student has another APPROVED): "Superseded" label, muted styling
- All choices always visible (none hidden from student)

### Implementation Order

```
J.1 (Grouped View)
  └─→ J.2 (Dashboard Counts)      ← depends on J.1 grouping query
  └─→ J.3 (Merit Sorting)         ← depends on J.1 query structure
        └─→ J.4 (Bulk Ops)        ← depends on J.3 sort + J.5 filter
J.5 (Superseded Hiding)           ← independent query filter, can parallel J.1
  └─→ J.6 (Detail Card)           ← depends on J.5 derived labels
        └─→ J.7 (Student Portal)  ← depends on J.5 + J.6 patterns
```

**Recommended execution order**: J.1 → J.5 → J.2 → J.3 → J.6 → J.4 → J.7

### Files Impact Summary

| File | Change Type | Sub-phases |
|------|-------------|------------|
| `actions.ts` (admin applications) | Major refactor — grouped queries, merit sort, superseded filter, bulk logic | J.1, J.2, J.3, J.4, J.5 |
| `ApplicationList.tsx` | Major refactor — grouped rows, expandable, window-gated bulk buttons | J.1, J.4 |
| `ApplicationDashboard.tsx` | Minor — label changes, distinct count logic | J.2 |
| `ApplicationDetail.tsx` | Moderate — card reorder, radio buttons, superseded labels | J.6 |
| `BulkActions.tsx` | Moderate — auto-selection, preference-aware logic, concurrent skip | J.4 |
| `MyApplicationsList.tsx` (student) | Minor — rejection remarks display, superseded label | J.7 |
| `admin-applications.ts` (validations) | Minor — no new schemas needed, existing schemas sufficient | — |

### Architectural Decisions (Extension)

#### AD-6: Query-Level Grouping Over Schema Change

**Decision**: Student application grouping is done at the Prisma query level (GROUP BY studentId + sessionId), not via a new `ApplicationGroup` database entity.
**Rationale**: Avoids schema migration. The grouping is purely a presentation concern. At ~2000 students, the query overhead is negligible. Keeps the data model clean and the change fully reversible.
**Alternative rejected**: New `ApplicationGroup` entity — would require migration, FK changes, and data backfill for existing applications.

#### AD-7: Superseded as Derived Label, Not Stored Status

**Decision**: "Superseded" is computed at query time (check if student has APPROVED application in same session). No new enum value or DB write.
**Rationale**: Keeps the logic fully reversible — if Admin reverses an approval, superseded choices automatically return to the pending list without rollback writes. Avoids adding complexity to the ApplicationStatus enum.
**Alternative rejected**: New `SUPERSEDED` enum value — would require migration, rollback handling on approval reversal, and distinction from admin-rejected.

#### AD-8: Merit Percentage as Canonical Sort Metric

**Decision**: All merit-based sorting uses `MAX(marksObtained / totalMarks)` across the student's AcademicRecords. This single formula is used in admin list sorting, bulk operation ordering, and merit list generation.
**Rationale**: Consistent, unambiguous, and matches common Pakistani college admission practice. Avoids confusion about "which degree" or "most recent" record.
**Alternative rejected**: Specific degree matching (admin picks which degree level) — adds complexity with minimal value at this institution's scale.
