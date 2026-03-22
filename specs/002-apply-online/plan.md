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
