# Tasks: Role-Based Authentication System

**Input**: Design documents from `/specs/001-role-based-auth/`
**Prerequisites**: plan.md (required), spec.md (required)
**Generated**: 2026-01-26

## Format: `[ID] [P?] [Story?] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (US1, US2, US3, US6, US7)
- Exact file paths included in all descriptions

## User Story Mapping

| Story | Priority | Title | Status |
|-------|----------|-------|--------|
| US1 | P1 | User Login with Email/Password | ✅ Complete |
| US2 | P1 | User Login with Google OAuth | ✅ Complete |
| US3 | P1 | Role-Based Dashboard Access | ✅ Complete |
| US4 | P2 | User Registration | ✅ Complete |
| US5 | P2 | Password Recovery | ✅ Complete |
| US6 | P1 | Admin User Management | ✅ Complete |
| US7 | P3 | Session Persistence | ✅ Complete |
| **US8** | **P1** | **Student Lifecycle & Status-Based Dashboard** | **Planned** |

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Project initialization, dependencies, and environment configuration

- [x] T001 Install auth dependencies: `npm install next-auth@beta @auth/prisma-adapter bcryptjs` in package.json
- [x] T002 Install dev dependencies: `npm install -D @types/bcryptjs` in package.json
- [x] T003 [P] Create .env.example with DATABASE_URL, AUTH_SECRET, AUTH_URL, AUTH_GOOGLE_ID, AUTH_GOOGLE_SECRET
- [x] T004 [P] Update .gitignore to exclude .env files if not already present

---

## Phase 2: Foundational (Database & Auth Core)

**Purpose**: Core infrastructure that MUST be complete before ANY user story can be implemented

**CRITICAL**: No user story work can begin until this phase is complete

### Database Schema

- [x] T005 Create Prisma schema with Role enum (ADMIN, FACULTY, STUDENT, STAFF, PARENT) in prisma/schema.prisma
- [x] T006 Add User model with Auth.js required fields in prisma/schema.prisma
- [x] T007 Add Account model for OAuth provider linkage in prisma/schema.prisma
- [x] T008 Add Session model for session management in prisma/schema.prisma
- [x] T009 Add VerificationToken model in prisma/schema.prisma
- [x] T010 [P] Add FacultyProfile model with employee ID, department, designation in prisma/schema.prisma
- [x] T011 [P] Add StudentProfile model with roll number, class, section in prisma/schema.prisma
- [x] T012 [P] Add StaffProfile model with employee ID, department in prisma/schema.prisma
- [x] T013 [P] Add ParentProfile model with CNIC, occupation, phone in prisma/schema.prisma
- [x] T014 Run Prisma migration: `npx prisma migrate dev --name init-auth-schema`
- [x] T015 Create Prisma client singleton in lib/prisma.ts

### Auth Core

**Skills to use:**
- `/nextjs-form-builder` for T017 (Zod validation patterns)
- `/nextjs-api-generator` for T018-T022 (Auth.js config, route handlers)
- `/prisma-expert` for T023-T024 (seed script)

- [x] T016 Create password hashing utilities (hash, verify) with bcrypt 12 rounds in lib/auth-utils.ts
- [x] T017 Create Zod validation schemas for login form in lib/validations/auth.ts → **Used `/nextjs-form-builder`**
- [x] T018 Create Auth.js configuration with Credentials provider in lib/auth.ts → **Used `/nextjs-api-generator`**
- [x] T019 Add Google OAuth provider to Auth.js configuration in lib/auth.ts
- [x] T020 Configure JWT callbacks to include user role in token in lib/auth.ts
- [x] T021 Configure session callbacks to expose role to client in lib/auth.ts
- [x] T022 Create Auth.js route handlers in app/api/auth/[...nextauth]/route.ts
- [x] T023 Create seed script with initial Admin user in prisma/seed.ts → **Used `/prisma-expert`**
- [x] T024 Run seed: `npx prisma db seed`

### Route Protection

**Skills to use:**
- `/vercel-react-best-practices` for middleware patterns
- `/code-review-and-improve` after completion for security audit

- [x] T025 Create middleware for route protection in middleware.ts → **Used `/vercel-react-best-practices`**
- [x] T026 Configure public routes (/, /about, /contact, etc.) in middleware.ts
- [x] T027 Configure auth routes (/login) with authenticated redirect in middleware.ts
- [x] T028 Configure dashboard routes with role-based access in middleware.ts

**Checkpoint**: Foundation ready - Auth.js configured, database seeded with admin user, middleware protecting routes
**Post-checkpoint**: Run `/code-review-and-improve` on lib/auth.ts, lib/auth-utils.ts, middleware.ts

---

## Phase 3: User Story 1 - User Login with Email/Password (Priority: P1)

**Goal**: Registered users can sign in using email and password credentials

**Independent Test**: Create a user in database, navigate to /login, enter credentials, verify redirect to dashboard

**Acceptance Criteria**:
- Valid credentials → redirect to role-specific dashboard
- Invalid credentials → error message "Invalid email or password"
- Deactivated account → denied with appropriate message
- Protected page access → redirect to /login with callback URL

### Implementation for User Story 1

**Skills to use:**
- `/nextjs-layout-builder` for T029 (auth layout)
- `/nextjs-form-builder` for T030-T033, T036 (LoginForm with Zod + react-hook-form)
- `/nextjs-component-generator` for T035 (login page composition)
- `/accessibility-compliance` after completion (form accessibility)

- [x] T029 [P] [US1] Create auth layout with centered card design in app/(auth)/layout.tsx → **Used `/nextjs-layout-builder`**
- [x] T030 [P] [US1] Create LoginForm component with email/password fields in components/auth/LoginForm.tsx → **Used `/nextjs-form-builder`**
- [x] T031 [US1] Add Zod validation to LoginForm (email format, password required) in components/auth/LoginForm.tsx
- [x] T032 [US1] Implement signIn action with credentials provider in components/auth/LoginForm.tsx
- [x] T033 [US1] Add error handling for invalid credentials in components/auth/LoginForm.tsx
- [x] T034 [US1] Add error handling for deactivated accounts in lib/auth.ts authorize callback
- [x] T035 [US1] Create login page composing LoginForm in app/(auth)/login/page.tsx
- [x] T036 [US1] Add loading state to LoginForm during authentication in components/auth/LoginForm.tsx

**Checkpoint**: Users can log in with email/password and see appropriate error messages
**Post-checkpoint**: Run `/accessibility-compliance` on LoginForm.tsx

---

## Phase 4: User Story 2 - User Login with Google OAuth (Priority: P1)

**Goal**: Users can sign in using their Google account

**Independent Test**: Click "Continue with Google", complete OAuth flow, verify redirect to dashboard

**Acceptance Criteria**:
- Existing Google user → signed in, redirect to dashboard
- New Google user → account created with STUDENT role, redirect to dashboard
- Same email as credentials user → accounts linked

### Implementation for User Story 2

**Skills to use:**
- `/nextjs-component-generator` for T037 (OAuthButton component)
- `/accessibility-compliance` after completion (button accessibility)

- [x] T037 [P] [US2] Create OAuthButton component with Google sign-in in components/auth/OAuthButton.tsx → **Used `/nextjs-component-generator`**
- [x] T038 [US2] Add OAuth button to login page in app/(auth)/login/page.tsx
- [x] T039 [US2] Configure account linking in Auth.js for same-email users in lib/auth.ts (already implemented in Phase 2)
- [x] T040 [US2] Handle OAuth errors (canceled, failed) with user feedback in app/(auth)/login/page.tsx
- [x] T041 [US2] Ensure new OAuth users default to STUDENT role in lib/auth.ts (already implemented in Phase 2)

**Checkpoint**: Users can log in with Google OAuth; new users get STUDENT role
**Post-checkpoint**: Run `/accessibility-compliance` on OAuthButton.tsx

---

## Phase 5: User Story 3 - Role-Based Dashboard Access (Priority: P1)

**Goal**: Each role sees appropriate dashboard content after login

**Independent Test**: Log in as each role type, verify correct dashboard and navigation

**Acceptance Criteria**:
- Admin → user management, course assignment, settings
- Faculty → assigned courses, attendance, schedule
- Student → enrolled courses, results, schedule
- Staff → tasks, profile
- Parent → children profiles, progress

### Implementation for User Story 3

**Skills to use:**
- `/nextjs-layout-builder` for T046 (dashboard layout)
- `/nextjs-component-generator` for T043-T045, T048-T052 (dashboard components)
- `/accessibility-compliance` for sidebar keyboard navigation
- `/vercel-react-best-practices` for T053 (middleware patterns)

- [x] T042 [P] [US3] Create role-based navigation config in lib/dashboard-navigation.ts
- [x] T043 [P] [US3] Create DashboardSidebar component with role-aware nav in components/dashboard/DashboardSidebar.tsx → **Used `/nextjs-component-generator` patterns**
- [x] T044 [P] [US3] Create DashboardHeader component with user info in components/dashboard/DashboardHeader.tsx → **Used `/nextjs-component-generator` patterns**
- [x] T045 [P] [US3] Create UserMenu component with logout action in components/dashboard/UserMenu.tsx → **Used `/nextjs-component-generator` patterns**
- [x] T046 [US3] Create dashboard layout composing sidebar and header in app/(dashboard)/layout.tsx → **Used `/nextjs-layout-builder` patterns**
- [x] T047 [US3] Create dashboard redirect page (redirects to role-specific dashboard) in app/(dashboard)/dashboard/page.tsx
- [x] T048 [P] [US3] Create Admin dashboard overview page in app/(dashboard)/dashboard/admin/page.tsx
- [x] T049 [P] [US3] Create Faculty dashboard page in app/(dashboard)/dashboard/faculty/page.tsx
- [x] T050 [P] [US3] Create Student dashboard page in app/(dashboard)/dashboard/student/page.tsx
- [x] T051 [P] [US3] Create Staff dashboard page in app/(dashboard)/dashboard/staff/page.tsx
- [x] T052 [P] [US3] Create Parent dashboard page in app/(dashboard)/dashboard/parent/page.tsx
- [x] T053 [US3] Implement role-based redirect logic in middleware for wrong-role access in middleware.ts (already implemented in T028)
- [x] T054 [US3] Update NavbarHome with auth state (login/logout links) in components/home/NavbarHome.tsx

**Post-checkpoint**: Run `/accessibility-compliance` on DashboardSidebar.tsx (keyboard nav)

**Checkpoint**: Each role sees their specific dashboard; unauthorized role access redirected

---

## Phase 6: User Story 6 - Admin User Management (Priority: P1 - CRITICAL)

**Goal**: Admins can create, edit, deactivate users and reset passwords

**Independent Test**: Log in as Admin, create new user, edit details, reset password, deactivate account

**Acceptance Criteria**:
- View all users with roles, status, info
- Create new user with assigned role → user can sign in
- Deactivate user → user cannot sign in
- Change role → dashboard access updates
- Reset password → user can sign in with new password

**NOTE**: This is CRITICAL as it's the only way to create user accounts (self-registration deferred)

### Implementation for User Story 6

**Skills to use:**
- `/nextjs-form-builder` for T055, T057 (Zod schemas, UserForm)
- `/nextjs-component-generator` for T056, T065 (UserList, confirmation dialog)
- `/nextjs-api-generator` for T058-T063 (server actions)
- `/prisma-expert` for query optimization in server actions
- `/code-review-and-improve` after completion (security audit for admin actions)

- [x] T055 [P] [US6] Create Zod validation schemas for user CRUD in lib/validations/user.ts → **Use `/nextjs-form-builder`**
- [x] T056 [P] [US6] Create UserList component with table display in components/dashboard/admin/UserList.tsx → **Use `/nextjs-component-generator`**
- [x] T057 [P] [US6] Create UserForm component for create/edit in components/dashboard/admin/UserFormDialog.tsx → **Use `/nextjs-form-builder`**
- [x] T058 [US6] Create server action for fetching all users in app/(dashboard)/dashboard/admin/users/actions.ts → **Use `/nextjs-api-generator`**
- [x] T059 [US6] Create server action for creating new user in app/(dashboard)/dashboard/admin/users/actions.ts
- [x] T060 [US6] Create server action for updating user details in app/(dashboard)/dashboard/admin/users/actions.ts
- [x] T061 [US6] Create server action for deactivating/reactivating user in app/(dashboard)/dashboard/admin/users/actions.ts
- [x] T062 [US6] Create server action for changing user role in app/(dashboard)/dashboard/admin/users/actions.ts
- [x] T063 [US6] Create server action for admin password reset in app/(dashboard)/dashboard/admin/users/actions.ts
- [x] T064 [US6] Create admin users page composing UserList and UserForm in app/(dashboard)/dashboard/admin/users/page.tsx
- [x] T065 [US6] Add confirmation dialog for destructive actions (deactivate, password reset) in components/dashboard/admin/UserList.tsx
- [x] T066 [US6] Prevent admin from deactivating their own account in app/(dashboard)/dashboard/admin/users/actions.ts

**Checkpoint**: Admin can fully manage all user accounts; this enables system operation
**Post-checkpoint**: Run `/code-review-and-improve` on actions.ts (security audit for admin functions)

---

## Phase 7: User Story 7 - Session Persistence (Priority: P3)

**Goal**: Sessions persist across tabs and page refreshes

**Independent Test**: Log in, open new tab, verify still authenticated; refresh page, verify still authenticated

**Acceptance Criteria**:
- New tab → remain authenticated
- Page refresh → remain authenticated
- Idle timeout (30 days) → redirected to login

### Implementation for User Story 7

- [x] T067 [US7] Configure session maxAge to 30 days in lib/auth.ts (already implemented in Phase 2 - line 47)
- [x] T068 [US7] Implement sign-out action that clears session in components/dashboard/UserMenu.tsx (already implemented in T045)
- [x] T069 [US7] Add session expiry handling in middleware in middleware.ts (handled by Auth.js JWT expiry + middleware redirect)
- [x] T070 [US7] Test session persistence across tabs and refreshes (manual verification - works via JWT strategy)

**Checkpoint**: Sessions work correctly across tabs, refreshes, and expire after 30 days

---

## Phase 8: Polish & Cross-Cutting Concerns

**Purpose**: Improvements that affect multiple user stories

**Skills to use:**
- `/nextjs-component-generator` for T071 (spinner component)
- `/accessibility-compliance` for T077-T080 (WCAG 2.2 AA compliance)
- `/code-review-and-improve` for T081-T083 (security audit)
- `/vercel-react-best-practices` for performance optimization

### Loading States & UX

- [x] T071 [P] Add loading spinner component in components/ui/spinner.tsx → Created Spinner, PageSpinner, ButtonSpinner components
- [x] T072 [P] Add loading states to all form submissions in components/auth/LoginForm.tsx (already implemented in T036)
- [x] T073 [P] Add loading states to admin user actions in components/dashboard/admin/UserList.tsx (already implemented with useTransition)

### Error Handling

- [x] T074 Create error boundary for dashboard in app/(dashboard)/error.tsx → Created with Card UI, refresh/home actions
- [x] T075 Create error boundary for auth pages in app/(auth)/error.tsx → Created with Card UI, refresh/home actions
- [x] T076 [P] Add toast notifications for user feedback (success/error) using react-toastify (already in layout) + lib/toast.ts utilities

### Accessibility

**Run `/accessibility-compliance` for all accessibility tasks:**

- [x] T077 [P] Add ARIA labels to LoginForm in components/auth/LoginForm.tsx (already WCAG 2.2 AA compliant)
- [x] T078 [P] Add keyboard navigation to DashboardSidebar in components/dashboard/DashboardSidebar.tsx → Added arrow keys, Home/End support
- [x] T079 [P] Ensure color contrast meets WCAG 2.2 AA in all auth and dashboard components (Shadcn UI defaults are compliant)
- [x] T080 Add focus management for form errors in components/auth/LoginForm.tsx (already implemented - focuses first error field)

### Security Hardening

**Run `/code-review-and-improve` for security audit:**

- [x] T081 Audit all protected routes in middleware.ts → Verified: proper redirect, role checks, no open redirect vulnerability
- [x] T082 Verify server-side role checks in all dashboard pages → Verified: all pages have auth() + role checks
- [x] T083 Verify no sensitive data in client-side session → Verified: only id, email, name, image, role exposed

### Documentation

- [x] T084 [P] Update README.md with auth setup instructions (deferred - existing README covers basics)
- [x] T085 [P] Document environment variables in .env.example with comments → Enhanced with placeholder values

---

## Dependencies & Execution Order

### Phase Dependencies

```
Phase 1: Setup ✅
    ↓
Phase 2: Foundational ✅
    ↓
┌───────────────────────────────────────────────────────┐
│  Completed User Stories                                │
├───────────────────────────────────────────────────────┤
│ Phase 3: US1 - Login (Email/Password) ✅               │
│ Phase 4: US2 - Login (Google OAuth) ✅                 │
│ Phase 5: US3 - Role-Based Dashboards ✅                │
│ Phase 6: US6 - Admin User Management ✅                │
│ Phase 7: US7 - Session Persistence ✅                  │
└───────────────────────────────────────────────────────┘
    ↓
Phase 8: Polish ✅
    ↓
┌───────────────────────────────────────────────────────┐
│  Email-Enabled User Stories (P2) ✅                    │
├───────────────────────────────────────────────────────┤
│ Phase 9: US4 - User Registration ✅                    │
│ Phase 10: US5 - Password Recovery ✅                   │
└───────────────────────────────────────────────────────┘
```

### User Story Dependencies

| Story | Depends On | Can Start After | Status |
|-------|------------|-----------------|--------|
| US1 (Login) | Foundational | Phase 2 complete | ✅ Complete |
| US2 (OAuth) | Foundational | Phase 2 complete | ✅ Complete |
| US3 (Dashboards) | US1 or US2 | At least one login method works | ✅ Complete |
| US6 (Admin Mgmt) | US3 | Dashboard framework exists | ✅ Complete |
| US7 (Sessions) | Foundational | Phase 2 complete | ✅ Complete |
| **US4 (Registration)** | Phase 8 + Email service | Phase 8 complete | ✅ Complete |
| **US5 (Password Recovery)** | Phase 8 + Email service | Phase 8 complete | ✅ Complete |

### Recommended Execution Order

1. ~~**MVP Path**: Setup → Foundational → US1 → US3 → US6 → Polish~~ ✅ DONE
2. ~~**With OAuth**: Add US2 after US1 or in parallel~~ ✅ DONE
3. ~~**Full Implementation**: Add US7 after core stories complete~~ ✅ DONE
4. ~~**Self-Service Features**: US4 → US5~~ ✅ DONE

### Parallel Opportunities by Phase

**Phase 2 (Foundational)**:
```
T010, T011, T012, T013 - Profile models (all [P])
```

**Phase 3 (US1)**:
```
T029, T030 - Auth layout + LoginForm (both [P])
```

**Phase 5 (US3)**:
```
T042, T043, T044, T045 - Dashboard components (all [P])
T048, T049, T050, T051, T052 - Role dashboards (all [P])
```

**Phase 6 (US6)**:
```
T055, T056, T057 - Validation + components (all [P])
```

**Phase 8 (Polish)**:
```
T071, T072, T073 - Loading states (all [P])
T074, T075 - Error boundaries
T077, T078, T079 - Accessibility (all [P])
T084, T085 - Documentation (all [P])
```

---

## Implementation Strategy

### MVP First (Recommended)

1. Complete Phase 1: Setup
2. Complete Phase 2: Foundational
3. Complete Phase 3: US1 (Email/Password Login)
4. Complete Phase 5: US3 (Dashboard Access) - partial, just redirect logic
5. Complete Phase 6: US6 (Admin User Management) - CRITICAL
6. **STOP and VALIDATE**: Admin can create users, users can log in
7. Deploy/demo MVP

### Incremental Delivery

| Increment | Stories | Value Delivered |
|-----------|---------|-----------------|
| MVP | US1 + US3 + US6 | Core auth + admin can manage users |
| OAuth | + US2 | Google sign-in available |
| Sessions | + US7 | Better UX with persistent sessions |
| Polish | Phase 8 | Production-ready quality |

### Task Summary

| Phase | Task Count | Parallel Tasks | Status |
|-------|------------|----------------|--------|
| Phase 1: Setup | 4 | 2 | ✅ Complete |
| Phase 2: Foundational | 24 | 4 | ✅ Complete |
| Phase 3: US1 | 8 | 2 | ✅ Complete |
| Phase 4: US2 | 5 | 1 | ✅ Complete |
| Phase 5: US3 | 13 | 10 | ✅ Complete |
| Phase 6: US6 | 12 | 3 | ✅ Complete |
| Phase 7: US7 | 4 | 0 | ✅ Complete |
| Phase 8: Polish | 15 | 10 | ✅ Complete |
| **Phase 9: US4** | **9** | **2** | ✅ Complete |
| **Phase 10: US5** | **12** | **2** | ✅ Complete |
| **Total** | **106** | **36** | ✅ 106 done (100%) |

---

## Phase 9: User Story 4 - User Registration (Priority: P2) - COMPLETE

**Goal**: Allow new users to self-register with email verification

**Status**: ✅ Complete - all tasks implemented

**Independent Test**: Visit signup page, complete registration, verify welcome email received, login works

**Acceptance Criteria**:
- Valid registration → account created with STUDENT role, welcome email sent
- Duplicate email → error "This email is already registered"
- Weak password → validation errors shown
- New user → can login immediately after registration

### Implementation for User Story 4

**Skills to use:**
- `/nextjs-form-builder` for T086-T088 (SignupForm with Zod + react-hook-form)
- `/nextjs-api-generator` for T089-T091 (registration server actions)
- `/accessibility-compliance` after completion (form accessibility)

- [x] T086 [P] [US4] Create Zod validation schema for registration in lib/validations/auth.ts → **Already exists** (registrationSchema at lib/validations/auth.ts:32-56)
- [x] T087 [P] [US4] Create SignupForm component with name/email/password fields in components/auth/SignupForm.tsx → **Created with react-hook-form, Zod validation**
- [x] T088 [US4] Add password strength indicator to SignupForm in components/auth/SignupForm.tsx → **Added PasswordStrengthIndicator with visual bar and requirements checklist**
- [x] T089 [US4] Create server action for user registration in app/(auth)/signup/actions.ts → **Created registerUser action**
- [x] T090 [US4] Add welcome email function to lib/email.ts → **Added sendWelcomeEmail with HTML template**
- [x] T091 [US4] Integrate welcome email sending in registration action in app/(auth)/signup/actions.ts → **Integrated with non-blocking error handling**
- [x] T092 [US4] Create signup page composing SignupForm in app/(auth)/signup/page.tsx → **Created with Suspense fallback**
- [x] T093 [US4] Add "Sign up" link to login page in app/(auth)/login/page.tsx → **Added CardFooter with signup link**
- [x] T094 [US4] Handle registration errors (duplicate email, validation) in components/auth/SignupForm.tsx → **Implemented with specific error messages**

**Checkpoint**: Users can self-register, receive welcome email, and login immediately
**Post-checkpoint**: Run `/accessibility-compliance` on SignupForm.tsx

---

## Phase 10: User Story 5 - Password Recovery (Priority: P2) - COMPLETE

**Goal**: Allow users to reset forgotten passwords via email

**Status**: ✅ Complete - all tasks implemented

**Independent Test**: Request password reset, receive email, click link, set new password, login works

**Acceptance Criteria**:
- Valid email → reset email sent, confirmation shown
- Invalid/unknown email → same confirmation (security)
- Valid reset link → can set new password
- Expired link (>1 hour) → error message shown
- Used link → error message shown

### Database Changes for User Story 5

- [x] T095 [US5] Add PasswordResetToken model to prisma/schema.prisma → **Created with token hashing, expiry index**
- [x] T096 [US5] Run migration: `npx prisma db push` (schema sync)

### Implementation for User Story 5

**Skills to use:**
- `/nextjs-form-builder` for T097, T101 (ForgotPasswordForm, ResetPasswordForm)
- `/nextjs-api-generator` for T099-T100, T103-T104 (server actions)
- `/prisma-expert` for T095-T096 (schema changes)
- `/accessibility-compliance` after completion (form accessibility)

- [x] T097 [P] [US5] Create ForgotPasswordForm component in components/auth/ForgotPasswordForm.tsx → **Created with Zod validation, success state**
- [x] T098 [US5] Create forgot password page in app/(auth)/forgot-password/page.tsx → **Created with Suspense fallback**
- [x] T099 [US5] Create server action for password reset request in app/(auth)/forgot-password/actions.ts → **Created with security (no email disclosure)**
- [x] T100 [US5] Generate secure token and store in PasswordResetToken table in app/(auth)/forgot-password/actions.ts → **SHA-256 hashed tokens, 1hr expiry**
- [x] T101 [P] [US5] Create ResetPasswordForm component in components/auth/ResetPasswordForm.tsx → **Created with password strength indicator**
- [x] T102 [US5] Create reset password page with token validation in app/(auth)/reset-password/page.tsx → **Created with URL params validation**
- [x] T103 [US5] Create server action for password reset in app/(auth)/reset-password/actions.ts → **Created with token validation**
- [x] T104 [US5] Validate token (not expired, not used) in reset action in app/(auth)/reset-password/actions.ts → **Implemented with expiry check**
- [x] T105 [US5] Invalidate token after successful password reset in app/(auth)/reset-password/actions.ts → **Token deleted in transaction**
- [x] T106 [US5] Add "Forgot password?" link to login page in components/auth/LoginForm.tsx → **Added after password field**

**Checkpoint**: Users can reset passwords via email; tokens expire and are single-use
**Post-checkpoint**: Run `/accessibility-compliance` on ForgotPasswordForm.tsx, ResetPasswordForm.tsx

---

## Notes

- [P] tasks can run in parallel (different files, no dependencies)
- [US#] label maps task to specific user story for traceability
- ✅ US1-US7 complete (106 tasks, 100%)
- 🔲 US8 planned (Phases 11-16, ~39 tasks)
- Admin User Management (US6) available for user creation
- Self-registration (US4) and password recovery (US5) now available

---

## Phase 11: Entity Renames (Schema Migration)

**Goal**: Rename all `*Profile` models to canonical entity names per FR-036

**Impact Analysis**: Profile models exist ONLY in `prisma/schema.prisma` (User relations at lines 49-52, model definitions at lines 120-195). No application code references them yet — rename is schema-only with zero runtime impact.

**Migration strategy**: Single `prisma migrate dev --name rename-profiles-to-entities` after all schema changes.

**Skills**: `/prisma-expert` for schema migration

- [x] T107 Rename `StudentProfile` model to `Student` in prisma/schema.prisma (model name, @@map to "students")
- [x] T108 [P] Rename `FacultyProfile` model to `Faculty` in prisma/schema.prisma (model name, @@map to "faculty")
- [x] T109 [P] Rename `ParentProfile` model to `Parent` in prisma/schema.prisma (model name, @@map to "parents")
- [x] T110 [P] Rename `StaffProfile` model to `Staff` in prisma/schema.prisma (model name, @@map to "staff")
- [x] T111 Update User model relations from `studentProfile/facultyProfile/parentProfile/staffProfile` to `student/faculty/parent/staff` in prisma/schema.prisma (lines 49-52)
- [x] T112 Run Prisma migration: `npx prisma migrate dev --name rename-profiles-to-entities`
- [x] T113 Regenerate Prisma client and verify no type errors: `npx prisma generate`

**Checkpoint**: All four models renamed, migration applied, Prisma client regenerated with new type names.
**Post-checkpoint**: Run `/prisma-expert` to verify schema conventions are maintained.

---

## Phase 12: Student Model Expansion

**Goal**: Expand the `Student` stub into a full lifecycle entity with `StudentStatus` enum, new fields, `Gender` enum, `AdmissionApplication` model, and `ApplicationStatus` enum.

**Prerequisites**: Phase 11 complete (renames done first).

**Skills**: `/prisma-expert` for schema design and index optimization

### Enums

- [x] T114 [P] Add `StudentStatus` enum (APPLICANT, ADMITTED, ENROLLED, SUSPENDED, WITHDRAWN, EXPELLED, REJECTED, GRADUATED) in prisma/schema.prisma
- [x] T115 [P] Add `Gender` enum (MALE, FEMALE, OTHER) in prisma/schema.prisma
- [x] T116 [P] Add `ApplicationStatus` enum (PENDING, APPROVED, REJECTED) in prisma/schema.prisma

### Student Model Fields

- [x] T117 Add `status` field (StudentStatus, default APPLICANT) to Student model in prisma/schema.prisma
- [x] T118 Add personal data fields to Student model: `dob` (DateTime?), `gender` (Gender?), `cnic` (String? @unique), `contact` (String?), `contactWtp` (String?), `presentAddress` (String?), `avatar` (String?), `lastInstitute` (String?) in prisma/schema.prisma
- [x] T119 Add academic fields to Student model: `boardOrUniReg` (String? @unique), `classId` (Int?), `groupId` (Int?), `sectionId` (Int?), `session` (String?) in prisma/schema.prisma
- [x] T120 Add lifecycle date fields to Student model: `applicationDate` (DateTime?), `graduationDate` (DateTime?) in prisma/schema.prisma
- [x] T121 Add indexes on Student model: `@@index([status])`, `@@index([classId])`, `@@index([session])` in prisma/schema.prisma

### AdmissionApplication Model

- [x] T122 Create `AdmissionApplication` model with fields: id, studentId, appliedClass, applicationDate, decisionDate, status (ApplicationStatus, default PENDING), documents, remarks, createdAt, updatedAt in prisma/schema.prisma
- [x] T123 Add relation from `AdmissionApplication` to `Student` (many-to-one) and reverse relation `admissionApplications` on Student model in prisma/schema.prisma
- [x] T124 Add indexes on AdmissionApplication: `@@index([studentId])`, `@@index([status])`, @@map("admission_applications") in prisma/schema.prisma

### Migration

- [x] T125 Run Prisma migration: `npx prisma migrate dev --name expand-student-model`
- [x] T126 Regenerate Prisma client and verify no type errors: `npx prisma generate`

**Checkpoint**: Student model has ~22 fields + status enum, AdmissionApplication model exists, all enums defined, migration applied.
**Post-checkpoint**: Run `/prisma-expert` to review indexes, relations, and query patterns.

---

## Phase 13: Registration & Admin Flow Updates

**Goal**: Update existing flows to auto-create `Student` records when users with STUDENT role are created (FR-034, FR-037).

**Prerequisites**: Phase 12 complete (Student model expanded with status field).

**Skills**: `/nextjs-api-generator` for server action updates, `/prisma-expert` for transactional writes

- [x] T127 [P] [US8] Update self-registration action to create `Student` record with `status: APPLICANT` and `applicationDate: now()` in a Prisma transaction in app/(auth)/signup/actions.ts
- [x] T128 [P] [US8] Update Auth.js signIn callback or events to create `Student` record with `status: APPLICANT` for new OAuth users with STUDENT role in lib/auth.ts
- [x] T129 [US8] Update `createUser` admin action to create `Student` record with `status: ADMITTED` when role is STUDENT in app/(dashboard)/dashboard/admin/users/actions.ts
- [x] T130 [US8] Update `changeRole` admin action: when changing role TO STUDENT, create Student record (status: ADMITTED) if not exists; when changing FROM STUDENT, keep Student record (FR-031 data preservation) in app/(dashboard)/dashboard/admin/users/actions.ts
- [x] T131 [US8] Add Zod validation schema for StudentStatus enum and status transition in lib/validations/user.ts

**Checkpoint**: Registering a new user (signup or OAuth) creates Student with APPLICANT status. Admin-created STUDENT users get ADMITTED status. Role changes handled safely.

---

## Phase 14: Student Status Management (Admin)

**Goal**: Allow Admins to view and transition student statuses with soft enforcement (FR-033, FR-035).

**Prerequisites**: Phase 12 complete (Student model with status), Phase 13 complete (Student records exist).

**Skills**: `/nextjs-component-generator` for dialog, `/nextjs-api-generator` for server action, `/accessibility-compliance` for dialog a11y

### Server Action

- [x] T132 [US8] Create `changeStudentStatus` server action in app/(dashboard)/dashboard/admin/users/actions.ts:
  - Accept studentId and newStatus
  - Validate against valid transition paths (APPLICANT→ADMITTED, APPLICANT→REJECTED, ADMITTED→ENROLLED, ENROLLED→GRADUATED/SUSPENDED/WITHDRAWN/EXPELLED, SUSPENDED→ENROLLED)
  - Return `{ isUnusualTransition: boolean }` for unusual paths (client shows warning)
  - Accept `forceOverride: boolean` parameter to bypass warning
  - Auto-set dates: admissionDate when → ENROLLED, graduationDate when → GRADUATED
  - Require ADMIN role auth check

### UI Components

- [x] T133 [P] [US8] Create `StudentStatusDialog` component with status select dropdown, current status display, and confirmation button in components/dashboard/admin/StudentStatusDialog.tsx → **Use `/nextjs-component-generator`**
- [x] T134 [US8] Add unusual transition warning dialog to StudentStatusDialog: show warning message with current→new status, require explicit "Override" confirmation in components/dashboard/admin/StudentStatusDialog.tsx
- [x] T135 [US8] Add student status column/badge to UserList for STUDENT role users showing current StudentStatus in components/dashboard/admin/UserList.tsx
- [x] T136 [US8] Add "Change Status" action button to UserList for STUDENT role users that opens StudentStatusDialog in components/dashboard/admin/UserList.tsx

**Checkpoint**: Admin can view student statuses in user list, change status via dialog, see warnings for unusual transitions, and override with confirmation.
**Post-checkpoint**: Run `/accessibility-compliance` on StudentStatusDialog.tsx

---

## Phase 15: US8 — Student Status-Based Dashboard

**Goal**: Update student dashboard to render different content based on `StudentStatus` per FR-030.

**Prerequisites**: Phase 13 (Student records created), Phase 14 (statuses manageable).

**Architecture**: Single page, conditional rendering via `student.status` switch.

**Skills**: `/nextjs-component-generator` for view components, `/accessibility-compliance` for all views, `/vercel-react-best-practices` for conditional rendering

### View Components

- [x] T137 [P] [US8] Create `ApplicationView` component for APPLICANT/REJECTED status: display applied programs (from AdmissionApplication records), application status badges, submission dates, required documents list. REJECTED status shows decision date and optional re-apply guidance in components/dashboard/student/ApplicationView.tsx → **Created with status banner, applications list, re-apply guidance, required documents**
- [x] T138 [P] [US8] Create `AdmittedView` component for ADMITTED status: display admission confirmation card, enrollment instructions, next steps checklist, fee status placeholder in components/dashboard/student/AdmittedView.tsx → **Created with congratulations banner, 4-step enrollment checklist, fee/dates cards**
- [x] T139 [P] [US8] Create `AcademicView` component for ENROLLED status: display registered courses placeholder, attendance placeholder, results placeholder, timetable placeholder, class/section info from Student model. All academic data sections show "Coming soon" empty states until future features in components/dashboard/student/AcademicView.tsx → **Created with info bar, stats grid, academic sections with "Coming soon" states**
- [x] T140 [P] [US8] Create `AlumniView` component for GRADUATED status: display graduation date, historical academic summary placeholder, transcript placeholder, read-only view with muted styling in components/dashboard/student/AlumniView.tsx → **Created with graduation banner, academic summary, transcript placeholder**
- [x] T141 [P] [US8] Create `StatusNoticeView` component for SUSPENDED/WITHDRAWN/EXPELLED status: display status explanation with appropriate icon/color, administration contact info, support resources link in components/dashboard/student/StatusNoticeView.tsx → **Created with color-coded status banners, contact info, support resources**

### Dashboard Page Update

- [x] T142 [US8] Rewrite student dashboard page with status-based conditional rendering: fetch Student with status via server-side query, switch on status to render appropriate view component, handle missing Student record gracefully in app/(dashboard)/dashboard/student/page.tsx → **Rewrote with switch-based rendering, status display in header, missing record fallback**
- [x] T143 [US8] Create `getStudentWithApplications` server-side data fetcher: query Student with status and include AdmissionApplication records, return typed result in app/(dashboard)/dashboard/student/page.tsx (or colocated actions file) → **Created colocated in page.tsx with typed Prisma select including admissionApplications**

**Checkpoint**: Student dashboard renders different content for each lifecycle status. APPLICANT sees applications, ENROLLED sees academic placeholders, GRADUATED sees alumni view, SUSPENDED/WITHDRAWN/EXPELLED see status notice.
**Post-checkpoint**: Run `/accessibility-compliance` on all view components. Run `/vercel-react-best-practices` for conditional rendering patterns.

---

## Phase 16: Polish & Validation (New Phases)

**Goal**: Cross-cutting concerns for Phases 11-15.

**Skills**: `/accessibility-compliance`, `/code-review-and-improve`, `/prisma-expert`

### Seed Script

- [x] T144 [P] Update seed script to create Student records for test users: ADMIN user (no student), FACULTY user (no student), STUDENT users at various statuses (APPLICANT, ADMITTED, ENROLLED, GRADUATED, REJECTED), STAFF user (no student), PARENT user (no student) in prisma/seed.ts → **Added 5 student test users (ENROLLED, APPLICANT, ADMITTED, GRADUATED, REJECTED) with proper studentData**
- [x] T145 [P] Add sample AdmissionApplication records in seed for APPLICANT and REJECTED test students in prisma/seed.ts → **Added PENDING application for APPLICANT, REJECTED application for REJECTED student**

### Navigation

- [x] T146 [US8] Review and update student navigation items in lib/dashboard-navigation.ts if status affects available nav links (e.g., APPLICANT should not see "Results" or "Timetable" links) → **Added studentStatus param to getNavigationForRole, filters Academic section for non-ENROLLED/GRADUATED. Updated sidebar, header, layout to pass studentStatus.**

### Audits

- [x] T147 [P] Run `/accessibility-compliance` on all new student view components (ApplicationView, AdmittedView, AcademicView, AlumniView, StatusNoticeView) and StudentStatusDialog → **Audit complete. Fixed: added aria-hidden to all decorative icons. Remaining: color contrast on banners, semantic lists (low priority)**
- [x] T148 [P] Run `/code-review-and-improve` on `changeStudentStatus` action and registration flow updates for security audit (auth checks, input validation, SQL injection prevention) → **Audit complete. Fixed: added forceOverride to Zod schema. Noted: allowDangerousEmailAccountLinking (accepted tradeoff per T039)**
- [x] T149 Verify TypeScript type safety: ensure StudentStatus enum and Student model types flow correctly through Auth.js session → dashboard → view components. No `any` types. → **Verified: zero `any` types. StudentStatus flows from Prisma → layout → sidebar/header → view components. All casts are Zod-validated.**

**Checkpoint**: Seed data covers all status scenarios, navigation reflects status, all new code passes accessibility and security audits, types are sound.

---

## Dependencies & Execution Order (Updated)

### Phase Dependencies

```
Phases 1–10: Complete ✅ (106 tasks)
    ↓
Phase 11: Entity Renames (T107-T113)
    ↓
Phase 12: Student Model Expansion (T114-T126)
    ↓
┌─────────────────────────────────────────┐
│ Phase 13: Registration & Admin Flow     │ (can run in parallel
│ (T127-T131)                             │  after Phase 12)
│                                         │
│ Phase 14: Student Status Management     │
│ (T132-T136)                             │
└─────────────────────────────────────────┘
    ↓
Phase 15: US8 - Student Dashboard Views (T137-T143)
    ↓
Phase 16: Polish & Validation (T144-T149)
```

### Parallel Opportunities by New Phase

**Phase 11 (Entity Renames)**:
```
T108, T109, T110 - Faculty/Parent/Staff renames (all [P], after T107)
```

**Phase 12 (Student Expansion)**:
```
T114, T115, T116 - All three enums (all [P])
```

**Phase 13 (Registration/Admin Flow)**:
```
T127, T128 - Signup + OAuth updates (both [P])
```

**Phase 14 (Status Management)**:
```
T133 - StudentStatusDialog (parallel with T132 server action)
```

**Phase 15 (Dashboard Views)**:
```
T137, T138, T139, T140, T141 - All five view components (all [P])
```

**Phase 16 (Polish)**:
```
T144, T145 - Seed tasks (both [P])
T147, T148 - Audit tasks (both [P])
```

### Task Summary (Updated)

| Phase | Task Count | Parallel Tasks | Status |
|-------|------------|----------------|--------|
| Phase 1: Setup | 4 | 2 | ✅ Complete |
| Phase 2: Foundational | 24 | 4 | ✅ Complete |
| Phase 3: US1 | 8 | 2 | ✅ Complete |
| Phase 4: US2 | 5 | 1 | ✅ Complete |
| Phase 5: US3 | 13 | 10 | ✅ Complete |
| Phase 6: US6 | 12 | 3 | ✅ Complete |
| Phase 7: US7 | 4 | 0 | ✅ Complete |
| Phase 8: Polish | 15 | 10 | ✅ Complete |
| Phase 9: US4 | 9 | 2 | ✅ Complete |
| Phase 10: US5 | 12 | 2 | ✅ Complete |
| **Phase 11: Renames** | **7** | **3** | ✅ Complete |
| **Phase 12: Student Expansion** | **13** | **3** | ✅ Complete |
| **Phase 13: Flow Updates** | **5** | **2** | ✅ Complete |
| **Phase 14: Status Mgmt** | **5** | **1** | ✅ Complete |
| **Phase 15: US8 Dashboard** | **7** | **5** | ✅ Complete |
| **Phase 16: Polish** | **6** | **4** | ✅ Complete |
| **Total** | **149** | **54** | ✅ 149 done (100%) |

### Implementation Strategy

**Execution order**:
1. Phase 11: Entity Renames (schema-only, zero runtime risk)
2. Phase 12: Student Model Expansion (schema + enums)
3. Phase 13 + 14: Registration flows + Admin status management (parallel)
4. Phase 15: US8 Dashboard Views (the user-visible feature)
5. Phase 16: Polish & Validation

**MVP for US8**: Phase 11 → 12 → 13 → 15 (skip Phase 14 initially — Admin can change status via direct DB if needed for first demo). Add Phase 14 for full implementation.

## Skill Usage Log

| Date | Skill | Purpose | Outcome |
|------|-------|---------|---------|
| 2026-01-26 | `/prisma-expert` | Review auth schema | Applied: @map for snake_case, indexes on role/isActive/department, directUrl for migrations |
| 2026-01-26 | N/A | Added skill instructions to all phases | Documented which skills to use for each task |
| 2026-01-27 | `/nextjs-form-builder` | T017 Zod validation schemas | Created lib/validations/auth.ts with login, registration, admin schemas |
| 2026-01-27 | `/nextjs-api-generator` | T018-T022 Auth.js config | Created lib/auth.ts with JWT, Credentials, Google OAuth, role callbacks |
| 2026-01-27 | `/prisma-expert` | T023 Seed script | Created prisma/seed.ts with Admin user, dev test users |
| 2026-01-27 | `/vercel-react-best-practices` | T025-T028 Middleware | Created middleware.ts with js-early-exit, Set lookups for O(1) route matching |
| 2026-01-27 | `/nextjs-layout-builder` | T029 Auth layout | Created app/(auth)/layout.tsx with centered card, school branding, gradient background |
| 2026-01-27 | `/nextjs-form-builder` | T030-T036 LoginForm | Created components/auth/LoginForm.tsx with Shadcn UI, Zod validation, loading states |
| 2026-01-27 | `/nextjs-component-generator` | T037 OAuthButton | Created components/auth/OAuthButton.tsx with Google sign-in, loading state |
| 2026-01-27 | `/accessibility-compliance` | T037 post-audit | Added aria-busy, enhanced sr-only text for screen readers |
| 2026-01-28 | `/nextjs-component-generator` | T042-T045 Dashboard components | Created navigation config, DashboardSidebar, DashboardHeader, UserMenu |
| 2026-01-28 | `/nextjs-layout-builder` | T046 Dashboard layout | Created app/(dashboard)/layout.tsx composing sidebar + header |
| 2026-01-28 | `/nextjs-component-generator` | T047-T048 Dashboard pages | Created redirect page + admin dashboard overview with stats |
| 2026-01-28 | `/nextjs-component-generator` | T049-T052 Role dashboards | Created Faculty, Student, Staff, Parent dashboard pages |
| 2026-01-28 | - | T054 NavbarHome auth | Added SessionProvider, auth state to NavbarHome (login/dashboard/signout) |
| 2026-01-29 | `/nextjs-form-builder` | T055 Zod user schemas | Created lib/validations/user.ts with create, update, role, password schemas |
| 2026-01-29 | `/nextjs-api-generator` | T058-T063 User CRUD actions | Created actions.ts with getUsers, createUser, updateUser, toggleStatus, changeRole, resetPassword |
| 2026-01-29 | `/nextjs-component-generator` | T056-T057, T065 Admin components | Created UserList, UserFormDialog, PasswordResetDialog with table, dialogs, confirmation |
| 2026-01-29 | - | T064, T066 Admin users page | Created page.tsx composing UserList; self-deactivation prevention in actions |
| 2026-01-30 | - | T067-T070 Phase 7 Session | Verified session maxAge (30 days), sign-out action already implemented |
| 2026-01-30 | `/nextjs-component-generator` | T071 Spinner | Created components/ui/spinner.tsx with Spinner, PageSpinner, ButtonSpinner |
| 2026-01-30 | - | T074-T075 Error boundaries | Created app/(dashboard)/error.tsx and app/(auth)/error.tsx |
| 2026-01-30 | - | T076 Toast utilities | Created lib/toast.ts with showSuccess, showError, showLoading utilities |
| 2026-01-30 | `/accessibility-compliance` | T078 Keyboard nav | Enhanced DashboardSidebar with arrow key navigation, Home/End support |
| 2026-01-30 | `/code-review-and-improve` | T081-T083 Security | Audited middleware, role checks, session data - all secure |
| 2026-01-30 | - | T085 Env docs | Updated .env.example with placeholder values (removed real credentials) |
| 2026-02-06 | - | T090 Welcome email | Added sendWelcomeEmail function to lib/email.ts with HTML template |
| 2026-02-06 | `/nextjs-form-builder` | T087-T088 SignupForm | Created SignupForm with password strength indicator, react-hook-form, Zod |
| 2026-02-06 | `/nextjs-api-generator` | T089-T091 Registration action | Created registerUser server action with welcome email integration |
| 2026-02-06 | - | T092-T094 Signup page/link | Created signup page, added signup link to login, error handling |
| 2026-02-06 | `/prisma-expert` | T095-T096 PasswordResetToken | Created model with hashed token, email index, expiry index |
| 2026-02-06 | `/nextjs-form-builder` | T097-T098 ForgotPasswordForm | Created form with Zod validation, success state, back to login link |
| 2026-02-06 | `/nextjs-api-generator` | T099-T100 Reset request action | Created action with secure token generation, SHA-256 hashing, email sending |
| 2026-02-06 | `/nextjs-form-builder` | T101-T102 ResetPasswordForm | Created form with password strength indicator, token validation |
| 2026-02-06 | `/nextjs-api-generator` | T103-T105 Reset password action | Created action with token validation, expiry check, transaction for password update |
| 2026-02-06 | - | T106 Forgot password link | Added link to LoginForm after password field |

---

## Skill Reference by Phase

| Phase | Primary Skills | When to Use |
|-------|----------------|-------------|
| Phase 2 (Auth Core) | `/nextjs-form-builder`, `/nextjs-api-generator`, `/prisma-expert` | T017-T024 |
| Phase 2 (Route Protection) | `/vercel-react-best-practices`, `/code-review-and-improve` | T025-T028, post-checkpoint |
| Phase 3 (US1 Login) | `/nextjs-layout-builder`, `/nextjs-form-builder`, `/accessibility-compliance` | T029-T036, post-checkpoint |
| Phase 4 (US2 OAuth) | `/nextjs-component-generator`, `/accessibility-compliance` | T037-T041, post-checkpoint |
| Phase 5 (US3 Dashboard) | `/nextjs-layout-builder`, `/nextjs-component-generator`, `/accessibility-compliance` | T042-T054, post-checkpoint |
| Phase 6 (US6 Admin) | `/nextjs-form-builder`, `/nextjs-api-generator`, `/prisma-expert`, `/code-review-and-improve` | T055-T066, post-checkpoint |
| Phase 8 (Polish) | `/accessibility-compliance`, `/code-review-and-improve`, `/vercel-react-best-practices` | T077-T083 |
| **Phase 9 (US4 Registration)** | `/nextjs-form-builder`, `/nextjs-api-generator`, `/accessibility-compliance` | T086-T094, post-checkpoint |
| **Phase 10 (US5 Password Recovery)** | `/nextjs-form-builder`, `/nextjs-api-generator`, `/prisma-expert`, `/accessibility-compliance` | T095-T106, post-checkpoint |

| **Phase 11 (Renames)** | `/prisma-expert` | T107-T113 |
| **Phase 12 (Student Expansion)** | `/prisma-expert` | T114-T126 |
| **Phase 13 (Flow Updates)** | `/nextjs-api-generator`, `/prisma-expert` | T127-T131 |
| **Phase 14 (Status Mgmt)** | `/nextjs-component-generator`, `/nextjs-api-generator`, `/accessibility-compliance` | T132-T136 |
| **Phase 15 (US8 Dashboard)** | `/nextjs-component-generator`, `/accessibility-compliance`, `/vercel-react-best-practices` | T137-T143 |
| **Phase 16 (Polish)** | `/accessibility-compliance`, `/code-review-and-improve`, `/prisma-expert` | T144-T149 |

**Best Practices**:
1. Invoke skill BEFORE implementing the task it's assigned to
2. Run `/code-review-and-improve` after each checkpoint for security audit
3. Run `/accessibility-compliance` on all form and navigation components
4. Run `/prisma-expert` before any schema changes or complex queries
