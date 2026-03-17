# Implementation Plan: Role-Based Authentication System

**Branch**: `001-role-based-auth` | **Date**: 2026-01-25 | **Spec**: [spec.md](./spec.md)
**Input**: Feature specification from `specs/001-role-based-auth/spec.md`

## Summary

Implement role-based authentication for IMCG Humak educational portal using Auth.js v5 (NextAuth) with JWT sessions, supporting 5 roles (Admin, Faculty, Student, Staff, Parent), Credentials + Google OAuth providers, and PostgreSQL database with Prisma ORM. The system will protect dashboard routes while maintaining public access to informational pages.

**Update 2026-02-24**: Extend the Student model from a thin profile stub to a full lifecycle entity with `StudentStatus` enum (APPLICANT→ADMITTED→ENROLLED→GRADUATED + REJECTED/SUSPENDED/WITHDRAWN/EXPELLED). Rename all `*Profile` models to canonical entity names (`Faculty`, `Student`, `Parent`, `Staff`). Add `AdmissionApplication` model and status-based conditional dashboard rendering.

**Note**: Self-registration (US-4) and password recovery via email (US-5) are now ACTIVE (P2 priority) - email delivery service is available via nodemailer. Admin User Management remains available as a backup option.

## Technical Context

**Language/Version**: TypeScript 5.8+ (strict mode)
**Primary Dependencies**: Next.js 15.3.8, Auth.js v5 (next-auth@beta), Prisma ORM 6.11, bcryptjs
**UI Components**: Tailwind CSS v4 + shadcn/ui (new-york style)
**Storage**: PostgreSQL with Prisma ORM
**Testing**: Vitest (unit), Playwright (E2E) - to be configured
**Target Platform**: Web (Vercel or self-hosted)
**Project Type**: Web application (Next.js App Router)
**Performance Goals**: Login < 10s, 100 concurrent users
**Constraints**: JWT sessions, bcrypt 12 rounds, WCAG 2.2 AA compliant
**Scale/Scope**: ~2000 users (students, faculty, staff, parents)

## Constitution Check

*GATE: Must pass before implementation. All items verified against `.specify/memory/constitution.md`*

| Article | Requirement | Status |
|---------|-------------|--------|
| I - Spec-First | Specification exists and approved | ✅ PASS |
| II - Quality | Tests required for all features | ⏳ Plan includes test tasks |
| III - Documentation | ADRs for significant decisions | ⏳ Will suggest during implementation |
| IV - Development | Smallest viable diff, clarity over cleverness | ✅ Phased approach |
| V - Tech Stack | Auth.js v5, Prisma, TypeScript strict | ✅ Aligned |
| VI - Security | bcrypt 12 rounds, server-side auth, no hardcoded secrets | ✅ Planned |
| VII - Accessibility | WCAG 2.2 AA for auth forms | ⏳ Plan includes a11y |
| VIII - Performance | Core Web Vitals targets | ⏳ Will monitor |
| IX - Structure | App Router, components structure | ✅ Following conventions |
| X - Workflow | SDD workflow, conventional commits | ✅ Following |

## Project Structure

### Documentation (this feature)

```text
specs/001-role-based-auth/
├── spec.md              # Feature specification (complete)
├── plan.md              # This file
├── checklists/
│   └── requirements.md  # Specification quality checklist (complete)
└── tasks.md             # Implementation tasks (to be generated)
```

### Source Code (repository root)

```text
app/
├── (auth)/                    # Auth route group (public)
│   ├── login/page.tsx         # Login page ✅
│   ├── signup/page.tsx        # Signup page ✅
│   ├── forgot-password/       # Forgot password ✅
│   ├── reset-password/        # Reset password ✅
│   ├── layout.tsx             # Auth layout ✅
│   └── error.tsx              # Auth error boundary ✅
├── (dashboard)/               # Protected dashboard route group
│   ├── layout.tsx             # Dashboard layout with sidebar ✅
│   ├── error.tsx              # Dashboard error boundary ✅
│   └── dashboard/
│       ├── page.tsx           # Role-based redirect ✅
│       ├── admin/
│       │   ├── page.tsx       # Admin overview ✅
│       │   └── users/         # User management ✅
│       ├── faculty/page.tsx   # Faculty dashboard ✅
│       ├── student/page.tsx   # Student dashboard (to be updated: conditional sections by status)
│       ├── staff/page.tsx     # Staff dashboard ✅
│       └── parent/page.tsx    # Parent dashboard ✅
├── (public)/                  # Public pages ✅
│   └── layout.tsx             # Public layout ✅
├── api/auth/[...nextauth]/    # Auth.js route handler ✅
└── layout.tsx                 # Root layout ✅

components/
├── auth/                      # Auth components ✅
│   ├── LoginForm.tsx
│   ├── SignupForm.tsx
│   ├── OAuthButton.tsx
│   ├── ForgotPasswordForm.tsx
│   └── ResetPasswordForm.tsx
├── dashboard/                 # Dashboard components ✅
│   ├── DashboardSidebar.tsx
│   ├── DashboardHeader.tsx
│   ├── UserMenu.tsx
│   ├── admin/                 # Admin components ✅
│   │   ├── UserList.tsx
│   │   ├── UserFormDialog.tsx
│   │   └── PasswordResetDialog.tsx
│   └── student/               # NEW: Student status-based views
│       ├── ApplicationView.tsx    # For APPLICANT/REJECTED status
│       ├── AcademicView.tsx       # For ENROLLED status
│       ├── AlumniView.tsx         # For GRADUATED status
│       └── StatusNoticeView.tsx   # For SUSPENDED/WITHDRAWN/EXPELLED
├── providers/                 # Context providers ✅
└── ui/                        # shadcn/ui components ✅

lib/
├── auth.ts                    # Auth.js configuration ✅
├── auth-utils.ts              # Password hashing utilities ✅
├── prisma.ts                  # Prisma client singleton ✅
├── email.ts                   # Email utilities ✅
├── toast.ts                   # Toast utilities ✅
├── dashboard-navigation.ts    # Navigation config ✅ (to be updated for student status)
└── validations/
    ├── auth.ts                # Auth form schemas ✅
    └── user.ts                # User CRUD schemas ✅

prisma/
├── schema.prisma              # Database schema (to be updated: renames + Student expansion)
├── seed.ts                    # Seed script ✅ (to be updated)
└── migrations/                # Prisma migrations

middleware.ts                  # Route protection ✅
```

**Structure Decision**: Next.js App Router with route groups for auth, dashboard, and public pages. Components organized by feature domain. This update adds `components/dashboard/student/` for status-based view components.

---

## Completed Phases (US1–US7)

> All phases below are **complete** (106/106 tasks). They are preserved here for reference and traceability. See tasks.md for full task details.

### Phase 1: Setup (4 tasks) ✅

Dependencies installed (next-auth@beta, @auth/prisma-adapter, bcryptjs), .env.example created, .gitignore updated.

### Phase 2: Foundational — Database & Auth Core (24 tasks) ✅

Prisma schema with Role enum, User/Account/Session/VerificationToken/profile models, migrations run, seed script with Admin user, Auth.js configuration with Credentials + Google OAuth, JWT callbacks with role, middleware for route protection.

### Phase 3: US1 — User Login with Email/Password (8 tasks) ✅

Auth layout, LoginForm with Zod validation + react-hook-form, signIn action, error handling for invalid credentials and deactivated accounts, loading states.

### Phase 4: US2 — User Login with Google OAuth (5 tasks) ✅

OAuthButton component, Google sign-in integration, account linking for same-email users, OAuth error handling, STUDENT default role for new OAuth users.

### Phase 5: US3 — Role-Based Dashboard Access (13 tasks) ✅

Dashboard layout with sidebar + header, role-based navigation config, redirect logic, Admin/Faculty/Student/Staff/Parent dashboard pages, NavbarHome auth state.

### Phase 6: US6 — Admin User Management (12 tasks) ✅

Zod validation schemas, UserList table, UserFormDialog, server actions (CRUD, role change, password reset, toggle status), confirmation dialogs, self-deactivation prevention.

### Phase 7: US7 — Session Persistence (4 tasks) ✅

Session maxAge 30 days, sign-out action, session expiry handling.

### Phase 8: Polish & Cross-Cutting (15 tasks) ✅

Spinner component, loading states, error boundaries, toast utilities, keyboard navigation, WCAG 2.2 AA compliance, security audit.

### Phase 9: US4 — User Registration (9 tasks) ✅

SignupForm with password strength indicator, registerUser server action, welcome email, signup page, error handling.

### Phase 10: US5 — Password Recovery (12 tasks) ✅

PasswordResetToken model, ForgotPasswordForm, ResetPasswordForm, server actions with SHA-256 token hashing, token expiry/single-use validation.

---

## New Phases (Entity Renames + US8)

> The following phases extend the completed system with Student lifecycle management and entity renames per the updated spec (Session 2026-02-24).

### Phase 11: Entity Renames (Schema Migration)

**Goal**: Rename all `*Profile` models to canonical entity names per FR-036.
**Impact**: Schema + all code references (User model relations, Auth.js callbacks, dashboard pages, admin actions, seed script).

**Renames**:
| Current Name | New Name | Table Map |
|---|---|---|
| `StudentProfile` | `Student` | `student_profiles` → `students` |
| `FacultyProfile` | `Faculty` | `faculty_profiles` → `faculty` |
| `ParentProfile` | `Parent` | `parent_profiles` → `parents` |
| `StaffProfile` | `Staff` | `staff_profiles` → `staff` |

**Files affected** (code reference updates):
- `prisma/schema.prisma` — model names, User relations, @@map values
- `lib/auth.ts` — JWT/session callbacks referencing profile models
- `prisma/seed.ts` — seed script creating profiles
- `app/(dashboard)/dashboard/admin/users/actions.ts` — user CRUD includes profile
- `components/dashboard/admin/UserFormDialog.tsx` — if referencing profile types
- `components/dashboard/admin/UserList.tsx` — if referencing profile types
- `app/(dashboard)/dashboard/student/page.tsx` — studentProfile → student
- `app/(dashboard)/dashboard/faculty/page.tsx` — facultyProfile → faculty
- `app/(dashboard)/dashboard/staff/page.tsx` — staffProfile → staff
- `app/(dashboard)/dashboard/parent/page.tsx` — parentProfile → parent
- `app/(dashboard)/layout.tsx` — if accessing profile data
- `lib/dashboard-navigation.ts` — if referencing profile types

**Migration strategy**: Single `prisma migrate dev --name rename-profiles-to-entities` after all schema changes. Since no production data exists, this is safe.

**Skills**: `/prisma-expert` for schema migration, `/code-review-and-improve` for post-rename audit

### Phase 12: Student Model Expansion

**Goal**: Expand the thin `Student` stub into the full lifecycle entity per spec, adding `StudentStatus` enum, `AdmissionApplication` model, and all new fields.

**Prerequisites**: Phase 11 complete (renames done first, then expand).

#### StudentStatus Enum

```prisma
enum StudentStatus {
  APPLICANT
  ADMITTED
  ENROLLED
  SUSPENDED
  WITHDRAWN
  EXPELLED
  REJECTED
  GRADUATED
}
```

#### Student Model (expanded from current 7 fields to ~20+ fields)

New fields to add (all nullable except status):
| Field | Type | When Populated | From |
|---|---|---|---|
| `status` | `StudentStatus` | On creation | FR-028 |
| `boardOrUniReg` | `String?` | ENROLLED | Clarification Q2 |
| `classId` | `Int?` (FK) | ENROLLED | pre_schema |
| `groupId` | `Int?` (FK) | ENROLLED | pre_schema |
| `sectionId` | `Int?` (FK) | ENROLLED | pre_schema |
| `session` | `String?` | ENROLLED | pre_schema |
| `dob` | `DateTime?` | APPLICATION | pre_schema |
| `gender` | `Gender?` (enum) | APPLICATION | pre_schema |
| `cnic` | `String?` | APPLICATION | pre_schema |
| `contact` | `String?` | APPLICATION | pre_schema |
| `contactWtp` | `String?` | APPLICATION | pre_schema |
| `presentAddress` | `String?` | APPLICATION | pre_schema |
| `avatar` | `String?` | Anytime | pre_schema |
| `lastInstitute` | `String?` | APPLICATION | pre_schema |
| `applicationDate` | `DateTime?` | On creation | FR-034 |
| `graduationDate` | `DateTime?` | GRADUATED | spec |

Existing fields retained: `id`, `userId`, `rollNumber`, `admissionDate`, `parentId`, `createdAt`, `updatedAt`.

#### AdmissionApplication Model (new)

```prisma
model AdmissionApplication {
  id              String    @id @default(cuid())
  studentId       String    @map("student_id")
  appliedClass    String?   @map("applied_class")     // What program/class applied for
  applicationDate DateTime  @default(now()) @map("application_date")
  decisionDate    DateTime? @map("decision_date")
  status          ApplicationStatus @default(PENDING)
  documents       String?                              // JSON or comma-separated list
  remarks         String?
  createdAt       DateTime  @default(now()) @map("created_at")
  updatedAt       DateTime  @updatedAt @map("updated_at")

  student         Student   @relation(fields: [studentId], references: [id], onDelete: Cascade)

  @@index([studentId])
  @@index([status])
  @@map("admission_applications")
}

enum ApplicationStatus {
  PENDING
  APPROVED
  REJECTED
}
```

#### Gender Enum (from pre_schema)

```prisma
enum Gender {
  MALE
  FEMALE
  OTHER
}
```

**Migration**: `prisma migrate dev --name expand-student-model` after Phase 11 migration.

**Skills**: `/prisma-expert` for schema design and index optimization

### Phase 13: Registration & Admin Flow Updates

**Goal**: Update existing flows to create `Student` records on STUDENT user creation per FR-034 and FR-037.

**Changes**:

1. **Self-registration** (`app/(auth)/signup/actions.ts`):
   - After creating User with `role: STUDENT`, also create `Student` record with `status: APPLICANT` and `applicationDate: now()` in the same transaction.

2. **OAuth first-time sign-in** (`lib/auth.ts` — signIn callback or events):
   - When a new OAuth user is created with default STUDENT role, also create `Student` record with `status: APPLICANT`.

3. **Admin user creation** (`app/(dashboard)/dashboard/admin/users/actions.ts`):
   - When Admin creates a user with STUDENT role, also create `Student` record with `status: ADMITTED` per FR-037.
   - Update `createUser` server action.

4. **Admin role change** (`app/(dashboard)/dashboard/admin/users/actions.ts`):
   - When Admin changes a user's role TO STUDENT, create Student record if not exists.
   - When Admin changes a user's role FROM STUDENT, keep Student record (data preservation per FR-031).

**Skills**: `/nextjs-api-generator` for server action updates, `/prisma-expert` for transactional writes

### Phase 14: Student Status Management (Admin)

**Goal**: Allow Admins to view and transition student statuses per FR-033 and FR-035.

**Components**:

1. **Student status management UI** — Admin needs a way to:
   - View student status on user list or student detail page
   - Change student status with a dropdown/select
   - See warning dialog for unusual transitions (FR-035)
   - Confirm override for unusual transitions

2. **Valid transition paths** (FR-035):
   ```
   APPLICANT → ADMITTED
   APPLICANT → REJECTED
   ADMITTED  → ENROLLED
   ENROLLED  → GRADUATED
   ENROLLED  → SUSPENDED
   ENROLLED  → WITHDRAWN
   ENROLLED  → EXPELLED
   SUSPENDED → ENROLLED (reinstatement)
   ```
   Any transition not in this list triggers a warning dialog.

3. **Server action**: `changeStudentStatus` in admin actions
   - Input: studentId, newStatus
   - Validate transition (soft: warn if unusual, allow override)
   - Update Student.status
   - Set relevant dates (admissionDate when → ENROLLED, graduationDate when → GRADUATED)

**Files**:
- `app/(dashboard)/dashboard/admin/users/actions.ts` — new `changeStudentStatus` action
- `components/dashboard/admin/StudentStatusDialog.tsx` — new component
- `components/dashboard/admin/UserList.tsx` — add status column/action for STUDENT users
- `lib/validations/user.ts` — add status transition validation schema

**Skills**: `/nextjs-component-generator` for dialog, `/nextjs-api-generator` for server action, `/accessibility-compliance` for dialog a11y

### Phase 15: US8 — Student Status-Based Dashboard

**Goal**: Update the student dashboard page to render different content based on `StudentStatus` per FR-030.

**Prerequisites**: Phase 12 (Student model expanded), Phase 13 (Student records created).

**Architecture**: Single `/dashboard/student/page.tsx` with conditional sections:

```tsx
// Pseudocode structure
async function StudentDashboard() {
  const student = await getStudentWithStatus(session.user.id)

  switch (student.status) {
    case 'APPLICANT':
    case 'REJECTED':
      return <ApplicationView student={student} />
    case 'ADMITTED':
      return <AdmittedView student={student} />
    case 'ENROLLED':
      return <AcademicView student={student} />
    case 'GRADUATED':
      return <AlumniView student={student} />
    case 'SUSPENDED':
    case 'WITHDRAWN':
    case 'EXPELLED':
      return <StatusNoticeView student={student} />
  }
}
```

**View Components** (`components/dashboard/student/`):

| Component | Status(es) | Content |
|---|---|---|
| `ApplicationView` | APPLICANT, REJECTED | Applied programs, application status, submission date, documents. REJECTED shows decision date. |
| `AdmittedView` | ADMITTED | Admission confirmation, enrollment instructions, fee status info |
| `AcademicView` | ENROLLED | Registered courses, attendance, results, timetable, class/section info (placeholder cards for now — data models come in future features) |
| `AlumniView` | GRADUATED | Historical academic data, completion date, read-only transcript view |
| `StatusNoticeView` | SUSPENDED, WITHDRAWN, EXPELLED | Status explanation, admin contact info |

**Note**: The academic data views (courses, attendance, results, timetable) will show placeholder/empty states until those data models and features are implemented in future feature branches. The dashboard structure and routing should be complete.

**Files**:
- `app/(dashboard)/dashboard/student/page.tsx` — rewrite with status-based conditional rendering
- `components/dashboard/student/ApplicationView.tsx` — new
- `components/dashboard/student/AdmittedView.tsx` — new
- `components/dashboard/student/AcademicView.tsx` — new
- `components/dashboard/student/AlumniView.tsx` — new
- `components/dashboard/student/StatusNoticeView.tsx` — new

**Skills**: `/nextjs-component-generator` for view components, `/accessibility-compliance` for all views, `/vercel-react-best-practices` for conditional rendering patterns

### Phase 16: Polish & Validation (New Phases)

**Goal**: Cross-cutting concerns for the new phases.

1. **Seed script update** — Add students at various lifecycle stages for testing
2. **Navigation update** — Update `lib/dashboard-navigation.ts` if student nav items change by status
3. **Accessibility audit** — All new components (status dialog, student views) meet WCAG 2.2 AA
4. **Security audit** — Status transition server action has proper auth checks
5. **Type safety** — All new models have proper TypeScript types flowing through auth callbacks

**Skills**: `/accessibility-compliance`, `/code-review-and-improve`, `/prisma-expert`

---

## Dependencies & Execution Order

### Phase Dependencies

```
Phases 1–10: Complete ✅ (106 tasks)
    ↓
Phase 11: Entity Renames (schema migration)
    ↓
Phase 12: Student Model Expansion (schema + enums)
    ↓
┌─────────────────────────────────────────┐
│ Phase 13: Registration & Admin Flow     │ (can run in parallel
│ Phase 14: Student Status Management     │  after Phase 12)
└─────────────────────────────────────────┘
    ↓
Phase 15: US8 - Student Dashboard Views
    ↓
Phase 16: Polish & Validation
```

### User Story Dependencies (Updated)

| Story | Depends On | Status |
|-------|------------|--------|
| US1 (Login) | Foundational | ✅ Complete |
| US2 (OAuth) | Foundational | ✅ Complete |
| US3 (Dashboards) | US1 or US2 | ✅ Complete |
| US4 (Registration) | Phase 8 + Email | ✅ Complete |
| US5 (Password Recovery) | Phase 8 + Email | ✅ Complete |
| US6 (Admin Mgmt) | US3 | ✅ Complete |
| US7 (Sessions) | Foundational | ✅ Complete |
| **US8 (Student Lifecycle)** | **US6 + Phase 12** | **Planned** |

### Recommended Execution Order

1. ~~**MVP Path**: Setup → Foundational → US1 → US3 → US6 → Polish~~ ✅ DONE
2. ~~**With OAuth**: Add US2 after US1 or in parallel~~ ✅ DONE
3. ~~**Full Implementation**: Add US7 after core stories complete~~ ✅ DONE
4. ~~**Self-Service Features**: US4 → US5~~ ✅ DONE
5. **Student Lifecycle**: Phase 11 → 12 → 13+14 (parallel) → 15 → 16

### Estimated Task Counts

| Phase | Est. Tasks | Parallel Opportunities |
|-------|-----------|----------------------|
| Phase 11: Entity Renames | ~8 | 4 (code reference updates per entity) |
| Phase 12: Student Model Expansion | ~6 | 2 (enum + model can be parallel) |
| Phase 13: Registration/Admin Flow | ~6 | 2 (signup + admin action parallel) |
| Phase 14: Student Status Management | ~6 | 2 (UI + action parallel) |
| Phase 15: US8 Dashboard Views | ~8 | 5 (view components all parallel) |
| Phase 16: Polish | ~5 | 3 (audit tasks parallel) |
| **Total New** | **~39** | **~18** |
| **Grand Total** | **~145** | (106 complete + ~39 new) |

---

## Complexity Tracking

No constitution violations. All new phases follow existing patterns:
- Prisma schema changes follow established convention (@@map, indexes, cuid)
- New components follow shadcn/ui + Tailwind patterns
- Server actions follow established auth-check-first pattern
- Dashboard views follow existing page structure
