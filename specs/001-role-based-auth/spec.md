# Feature Specification: Role-Based Authentication System

**Feature Branch**: `001-role-based-auth`
**Created**: 2026-01-25
**Status**: Draft
**Input**: Role-Based Authentication with NextAuth v5 for IMCG Humak educational portal with 5 roles: Admin, Faculty, Student, Staff, Parent

## User Scenarios & Testing _(mandatory)_

### User Story 1 - User Login with Email/Password (Priority: P1)

A registered user (of any role) visits the login page and signs in using their email address and password. Upon successful authentication, they are redirected to their role-specific dashboard.

**Why this priority**: Core authentication is the foundation for all other features. Without login, no user can access protected content.

**Independent Test**: Can be fully tested by creating a user account and attempting to sign in. Delivers immediate access to the dashboard.

**Acceptance Scenarios**:

1. **Given** a registered user with valid credentials, **When** they enter their email and password and click "Sign In", **Then** they are redirected to their role-specific dashboard.
2. **Given** a user with invalid credentials, **When** they attempt to sign in, **Then** they see an error message "Invalid email or password" and remain on the login page.
3. **Given** a deactivated user account, **When** they attempt to sign in with correct credentials, **Then** they are denied access with an appropriate message.
4. **Given** an unauthenticated user, **When** they try to access a protected page, **Then** they are redirected to the login page with a callback URL preserved.

---

### User Story 2 - User Login with Google OAuth (Priority: P1)

A user can sign in using their Google account as an alternative to email/password. First-time Google users are automatically registered with a default role (Student).

**Why this priority**: OAuth provides a frictionless sign-in experience and reduces password management burden.

**Independent Test**: Can be tested by clicking "Continue with Google" and completing the OAuth flow.

**Acceptance Scenarios**:

1. **Given** a user with a Google account, **When** they click "Continue with Google" and authorize access, **Then** they are signed in and redirected to their dashboard.
2. **Given** a new user signing in with Google for the first time, **When** they complete OAuth, **Then** a new account is created with the STUDENT role and a `Student` record with `status = APPLICANT` by default.
3. **Given** an existing user who previously signed up with email/password, **When** they sign in with the same email via Google, **Then** the accounts are linked and they can use either method.

---

### User Story 3 - Role-Based Dashboard Access (Priority: P1)

After signing in, each user sees a dashboard tailored to their role. Admins see user management and course assignment controls, Faculty see their assigned courses, Staff see task management, and Parents see their children's progress. **Students see different dashboard content based on their lifecycle status** (see User Story 8).

**Why this priority**: The value of authentication is realized through role-appropriate content and actions.

**Independent Test**: Can be tested by logging in as each role type and verifying the correct dashboard content is displayed.

**Acceptance Scenarios**:

1. **Given** a logged-in Admin, **When** they access the dashboard, **Then** they see user statistics, management links, and system settings.
2. **Given** a logged-in Faculty member, **When** they access the dashboard, **Then** they see their assigned courses (assigned by Admin), attendance tools, and schedule.
3. **Given** a logged-in Student with ENROLLED status, **When** they access the dashboard, **Then** they see their registered courses, attendance, results, and timetable.
4. **Given** a logged-in Staff member, **When** they access the dashboard, **Then** they see their assigned tasks and profile.
5. **Given** a logged-in Parent, **When** they access the dashboard, **Then** they see their children's profiles and academic progress.

---

### User Story 4 - User Registration (Priority: P2)

**Status**: Active - email service now available via nodemailer.

A new user (with default role of "Student") can create an account by providing their name, email, and password. They receive a welcome email and can immediately sign in.

**Why this priority**: Self-registration reduces admin burden and allows students/parents to onboard themselves. P2 because core auth (P1 stories) must work first.

**Independent Test**: Can be tested by visiting the signup page, completing registration, and verifying login works.

**Acceptance Scenarios**:

1. **Given** a visitor on the signup page, **When** they provide valid name, email, and password, **Then** their account is created with STUDENT role and a `Student` record with `status = APPLICANT`, and they can sign in.
2. **Given** an email already registered, **When** a visitor tries to sign up with it, **Then** they see an error "This email is already registered" and remain on the signup page.
3. **Given** a weak password (less than 8 characters, missing uppercase/lowercase/number), **When** they try to submit, **Then** they see validation errors explaining password requirements.
4. **Given** a successful registration, **When** the account is created, **Then** a welcome email is sent to the user's email address.
5. **Given** a newly registered user, **When** they attempt to login immediately, **Then** they can access their Student dashboard.

---

### User Story 5 - Password Recovery (Priority: P2)

**Status**: Active - email service now available via nodemailer.

A user who has forgotten their password can request a reset link via email. They can then set a new password and regain access.

**Why this priority**: Password recovery is essential for user self-service and reduces admin support burden. P2 because it enhances the core auth experience.

**Independent Test**: Can be tested by requesting a password reset, receiving the email, clicking the link, and setting a new password.

**Acceptance Scenarios**:

1. **Given** a registered user on the forgot password page, **When** they enter their registered email and submit, **Then** they see a confirmation message "If an account exists, a reset link has been sent."
2. **Given** a password reset request, **When** the email is registered, **Then** an email with a secure reset link is sent within 1 minute.
3. **Given** an unregistered email, **When** a visitor requests password reset, **Then** they see the same confirmation message (no information leakage).
4. **Given** a valid reset link (not expired, not used), **When** the user clicks it, **Then** they are taken to a page to set a new password.
5. **Given** the reset password form, **When** the user sets a new password meeting requirements, **Then** their password is updated and they can sign in with it.
6. **Given** an expired reset link (older than 1 hour), **When** the user tries to use it, **Then** they see an error "This link has expired" and can request a new one.
7. **Given** a used reset link, **When** the user tries to use it again, **Then** they see an error "This link has already been used."

---

### User Story 6 - Admin User Management (Priority: P1)

Administrators can view all users, create new users with assigned roles, edit user details, reset passwords, and deactivate/reactivate accounts.

**Why this priority**: CRITICAL - Since self-registration is deferred, admin user management is the ONLY way to create user accounts. This is essential for system operation.

**Independent Test**: Can be tested by an Admin creating, editing, and deactivating a test user.

**Acceptance Scenarios**:

1. **Given** an Admin on the user management page, **When** they view the user list, **Then** they see all users with their roles, status, and basic info.
2. **Given** an Admin, **When** they create a new user with a specified role, **Then** that user can sign in with the assigned role.
3. **Given** an Admin, **When** they deactivate a user account, **Then** that user can no longer sign in.
4. **Given** an Admin, **When** they change a user's role, **Then** the user's dashboard access updates accordingly.
5. **Given** an Admin, **When** they reset a user's password, **Then** the user can sign in with the new password set by Admin.

---

### User Story 7 - Session Persistence (Priority: P3)

A user's session persists across browser tabs and survives page refreshes. Sessions expire after a reasonable period of inactivity.

**Why this priority**: Improves user experience by not requiring frequent re-authentication.

**Independent Test**: Can be tested by signing in, opening a new tab, and verifying the session is maintained.

**Acceptance Scenarios**:

1. **Given** a logged-in user, **When** they open the site in a new browser tab, **Then** they remain authenticated.
2. **Given** a logged-in user, **When** they refresh the page, **Then** they remain authenticated.
3. **Given** a user session that has been idle beyond the timeout period, **When** they try to access a protected page, **Then** they are redirected to login.

---

### User Story 8 - Student Lifecycle & Status-Based Dashboard (Priority: P1)

Students progress through a lifecycle: from applicant (online application) to admitted, enrolled, and eventually graduated. A single `Student` model tracks this entire journey via a `StudentStatus` enum. The dashboard content adapts based on the student's current status.

**Why this priority**: Many students apply online but not all get admitted. Both categories need different dashboard experiences. This is core to how the student-facing part of the system works.

**Independent Test**: Can be tested by creating students at different lifecycle stages and verifying each sees the correct dashboard content.

**Lifecycle Stages**:

```
APPLICANT → ADMITTED → ENROLLED → GRADUATED
              ↓
           REJECTED    SUSPENDED / WITHDRAWN / EXPELLED
```

**Acceptance Scenarios**:

1. **Given** a student with status `APPLICANT`, **When** they access their dashboard, **Then** they see their applied program(s), application status, submission date, and any required documents — but NO academic data (courses, attendance, results, timetable).
2. **Given** a student with status `REJECTED`, **When** they access their dashboard, **Then** they see their application(s) marked as rejected with the decision date, and optionally a re-apply option if policy allows.
3. **Given** a student with status `ADMITTED`, **When** they access their dashboard, **Then** they see admission confirmation, enrollment instructions, and fee status — but academic data is not yet available.
4. **Given** a student with status `ENROLLED`, **When** they access their dashboard, **Then** they see full academic data: registered courses, attendance, results, timetable, and class/section info.
5. **Given** a student with status `GRADUATED`, **When** they access their dashboard, **Then** they see historical academic data (transcript, results history, completion date) in a read-only alumni view.
6. **Given** a student with status `SUSPENDED` or `WITHDRAWN`, **When** they attempt to access their dashboard, **Then** they see a status notice explaining their situation with contact information for the administration.
7. **Given** an Admin, **When** they change a student's status (e.g., APPLICANT → ADMITTED → ENROLLED), **Then** the student's dashboard content updates accordingly on their next visit.
8. **Given** a student at any lifecycle stage, **When** their status changes, **Then** the system preserves all previous data (application history, academic records) — no data is deleted or migrated.

---

### Edge Cases

- What happens when a user tries to access another role's dashboard directly via URL? → Redirected to their own role's dashboard.
- What happens when a user signs in on multiple devices? → All sessions remain valid until explicit logout or expiry.
- What happens when an Admin tries to delete their own account? → Action is prevented with a warning.
- What happens when the database is unavailable during login? → User sees a friendly error message to try again later.
- What happens when Google OAuth fails or is canceled? → User returns to login page with an appropriate message.
- What happens when a user tries to register with an email that exists via OAuth? → They see "This email is already registered" error.
- What happens when email delivery fails during registration? → User account is created, registration succeeds, but a warning is logged (non-blocking).
- What happens when email delivery fails during password reset? → User sees standard confirmation message (no indication of failure for security).
- What happens when a user requests multiple password resets? → Each new request invalidates previous tokens, only latest link works.
- What happens when a deactivated user tries to reset their password? → Standard confirmation message shown, but no email sent (security).
- What happens when a student applies to multiple programs? → Each application is a separate `AdmissionApplication` record linked to the same Student.
- What happens when a rejected student re-applies? → A new `AdmissionApplication` is created; previous application(s) remain in history with REJECTED status.
- What happens when fields like rollNumber, class, section are not yet assigned (applicant stage)? → These fields are nullable and only populated when the student reaches ENROLLED status.
- What happens when a student is SUSPENDED and later reinstated? → Admin changes status back to ENROLLED; all previous academic data remains intact.
- What happens when a GRADUATED student's data is queried? → All historical data (courses, attendance, results) is available read-only.

## Requirements _(mandatory)_

### Functional Requirements

- **FR-001**: System MUST allow users to sign in using email and password credentials.
- **FR-002**: System MUST allow users to sign in using Google OAuth.
- **FR-003**: System MUST support five distinct user roles: Admin, Faculty, Student, Staff, Parent.
- **FR-004**: System MUST redirect authenticated users to their role-specific dashboard.
- **FR-005**: System MUST prevent unauthenticated users from accessing protected pages.
- **FR-006**: System MUST redirect unauthenticated users to login with original URL preserved as callback.
- **FR-007**: System MUST allow new users to register with name, email, and password.
- **FR-008**: System MUST validate passwords meet security requirements (8+ chars, uppercase, lowercase, number).
- **FR-009**: System MUST hash all passwords before storage using secure algorithm.
- **FR-010**: System MUST allow users to request password reset via email.
- **FR-011**: System MUST generate time-limited (1 hour), single-use password reset tokens.
- **FR-023**: System MUST allow Admins to reset user passwords directly (backup option).
- **FR-024**: System MUST send password reset emails within 1 minute of request.
- **FR-025**: System MUST send welcome emails to newly registered users.
- **FR-026**: System MUST invalidate password reset tokens after use.
- **FR-027**: System MUST NOT reveal whether an email is registered during password reset request.
- **FR-012**: System MUST allow Admins to view all user accounts.
- **FR-013**: System MUST allow Admins to create new users with assigned roles.
- **FR-014**: System MUST allow Admins to edit user details including role changes.
- **FR-015**: System MUST allow Admins to deactivate/reactivate user accounts.
- **FR-016**: System MUST prevent deactivated users from signing in.
- **FR-017**: System MUST maintain user sessions across page refreshes and browser tabs.
- **FR-018**: System MUST expire sessions after period of inactivity (default: 30 days).
- **FR-019**: System MUST provide a sign-out action that clears the session.
- **FR-020**: System MUST display appropriate error messages for authentication failures.
- **FR-021**: Admins MUST have access to all role-specific dashboards.
- **FR-022**: Non-admin users MUST only access their own role's dashboard.
- **FR-028**: System MUST track student lifecycle via a `StudentStatus` enum with states: APPLICANT, ADMITTED, ENROLLED, SUSPENDED, WITHDRAWN, EXPELLED, REJECTED, GRADUATED.
- **FR-029**: System MUST use a single `Student` model (not separate tables) for all lifecycle stages, with nullable fields progressively populated as the student advances.
- **FR-034**: System MUST create a `Student` record with `status = APPLICANT` when a new user registers (self-registration or OAuth) with the STUDENT role.
- **FR-036**: All profile models MUST be renamed to their canonical entity names in a single clean migration: `StudentProfile→Student`, `FacultyProfile→Faculty`, `ParentProfile→Parent`, `StaffProfile→Staff`. This applies across the Prisma schema and all code references (User model relations, Auth.js callbacks, dashboard pages, admin actions). No backward-compatibility aliases.
- **FR-037**: When Admin creates a user with STUDENT role via user management (US6), a `Student` record MUST be auto-created with `status = ADMITTED` (Admin creation implies acceptance).
- **FR-030**: System MUST render different student dashboard content based on `StudentStatus` using a single `/dashboard/student` page with conditional sections (e.g., `ApplicationView` for APPLICANT/REJECTED, `AcademicView` for ENROLLED, `AlumniView` for GRADUATED, `StatusNoticeView` for SUSPENDED/WITHDRAWN/EXPELLED). No separate sub-routes per status.
- **FR-031**: System MUST preserve all student data across status transitions — no data deletion or table migration when status changes.
- **FR-032**: System MUST support multiple `AdmissionApplication` records per student to track application history, re-applications, and multi-program applications.
- **FR-033**: System MUST allow Admins to transition student status (e.g., APPLICANT → ADMITTED → ENROLLED, or APPLICANT → REJECTED).
- **FR-035**: System SHOULD warn Admins when attempting an unusual status transition (e.g., APPLICANT → GRADUATED) but MUST allow override with confirmation. Valid transition paths: APPLICANT→ADMITTED→ENROLLED→GRADUATED, APPLICANT→REJECTED, ENROLLED→SUSPENDED, ENROLLED→WITHDRAWN, ENROLLED→EXPELLED. Any transition outside these paths triggers a warning dialog.

### Key Entities

- **User**: Represents any person who can authenticate. Attributes: name, email, password (optional for OAuth), role, active status, profile image, verification status.
- **Account**: Represents OAuth provider linkage. Attributes: provider name, provider account ID, tokens, linked to User.
- **Session**: Represents an active authentication session. Attributes: token, expiry, linked to User.
- **VerificationToken**: Used for email verification. Attributes: identifier, token, expiry.
- **PasswordResetToken**: Used for password recovery. Attributes: email, token, expiry, creation time.
- **Faculty** _(renamed from FacultyProfile)_: Full entity for faculty members. Attributes: employee ID, department, designation, qualifications, joining date. Will grow to include relations: assigned courses, attendance, results, timetable entries.
- **Student** _(renamed from StudentProfile)_: Single model tracking the full student lifecycle from application to alumni. Attributes: status (StudentStatus enum), roll number (nullable — assigned at enrollment), boardOrUniReg (nullable String — board/university registration number, assigned at enrollment when institute registers the student with the examination board), class/group/section (nullable — assigned at enrollment), session, date of birth, gender, CNIC, contact, WhatsApp contact, present address, avatar, last institute, admission date (nullable), graduation date (nullable), application date, parent link. Relations: admission applications, academic records, registered courses, monthly attendance, results.
- **StudentStatus** _(enum)_: Lifecycle stages — `APPLICANT`, `ADMITTED`, `ENROLLED`, `SUSPENDED`, `WITHDRAWN`, `EXPELLED`, `REJECTED`, `GRADUATED`.
- **AdmissionApplication**: Tracks individual admission applications. A student may have multiple applications (e.g., re-apply after rejection, apply to multiple programs). Attributes: student link, applied program/class, application date, decision date, status (PENDING/APPROVED/REJECTED), documents submitted, remarks.
- **Parent** _(renamed from ParentProfile)_: Full entity for parents/guardians. Attributes: CNIC, occupation, phone, address. Will grow to include relation: children (Student[]).
- **Staff** _(renamed from StaffProfile)_: Full entity for staff members. Attributes: employee ID, department, designation, joining date.

## Success Criteria _(mandatory)_

### Measurable Outcomes

- **SC-001**: Users can complete the login process in under 10 seconds (from page load to dashboard).
- **SC-002**: Users can complete registration in under 2 minutes.
- **SC-003**: Password reset emails are delivered within 1 minute of request.
- **SC-011**: Admin can create a new user account in under 2 minutes.
- **SC-012**: Admin can reset a user's password in under 30 seconds.
- **SC-004**: 95% of login attempts by valid users succeed on first try.
- **SC-005**: Zero unauthorized access to role-restricted dashboards (100% access control accuracy).
- **SC-006**: System supports at least 100 concurrent authenticated users.
- **SC-007**: Session management works correctly across all major browsers (Chrome, Firefox, Safari, Edge).
- **SC-008**: OAuth login success rate matches or exceeds credentials login success rate.
- **SC-009**: Admin user management operations complete in under 3 seconds.
- **SC-010**: Deactivated accounts are immediately blocked from all access.

## Assumptions

- Email delivery service is configured via nodemailer with SMTP settings in environment variables.
- Google OAuth credentials (Client ID and Secret) will be configured in production.
- An initial Admin user will be seeded during deployment.
- Users accept that Google OAuth users and self-registered users default to Student role (can be changed by Admin).
- Session timeout of 30 days is acceptable for the educational context.
- All users have valid email addresses.
- Password reset tokens expire after 1 hour for security.
- Welcome emails are sent on successful registration.

## Out of Scope

- Two-factor authentication (can be added in future iteration).
- Social login providers other than Google (Facebook, GitHub, etc.).
- Email verification for new registrations (users can sign in immediately after registration).
- User self-service role changes (only Admins can modify roles).
- Bulk user import/export functionality.
- Audit logging of authentication events (can be added later).

## Clarifications

### Session 2026-01-26

- Q: Should shadcn/ui be explicitly mentioned in plan? → A: Yes, added to Technical Context as "Tailwind CSS v4 + shadcn/ui (new-york style)" per constitution Article V.
- Q: What does Faculty see on dashboard - Classes or Courses? → A: Courses (assigned by Admin). Updated User Story 3 and plan navigation.
- Q: What is the expected user scale? → A: ~2000 users (increased from 500).
- Q: Target platform clarification? → A: Web (Vercel or self-hosted).

### Session 2026-02-06

- **Email Service Available**: Nodemailer SMTP service is now configured in `lib/email.ts`.
- **US4 (User Registration)**: Changed from DEFERRED to P2 priority. Users can now self-register with welcome emails.
- **US5 (Password Recovery)**: Changed from DEFERRED to P2 priority. Password reset via email is now implementable.
- **New Requirements**: Added FR-024 through FR-027 for email-related functionality.
- **Updated Assumptions**: Removed "email service not available" notes, added email configuration assumptions.
- **Updated Out of Scope**: Removed deferred stories from out of scope.

### Session 2026-02-06 (Conflict Check)

- Q: Registration schema reuse - T086 creates Zod schema but `registrationSchema` already exists in lib/validations/auth.ts. → A: Reuse existing `registrationSchema` - mark T086 as complete, SignupForm will use the existing schema.

### Session 2026-02-24 (Student Lifecycle Design)

- **Problem**: Students apply online but not all get admitted. Applicants, enrolled students, and alumni need different dashboard experiences.
- **Decision**: Single `Student` model with `StudentStatus` enum — NOT separate tables per lifecycle stage.
- **Rationale**: A student is the same entity from application to alumni. Separate tables would require row migration between tables, breaking foreign keys to attendance/results/courses. Single table with status enum preserves identity continuity, keeps all relations stable, and makes dashboard routing trivial via status checks.
- **Model Rename**: `StudentProfile` → `Student` (it's a full entity, not just a profile extension).
- **Progressive Data**: Nullable fields (rollNumber, class, section, etc.) are populated as the student advances through lifecycle stages. Applicants won't have academic fields filled yet — this is expected, not a data gap.
- **Application Tracking**: Separate `AdmissionApplication` model (many-to-one with Student) tracks what programs/classes were applied to, decision status, and history. Supports re-applications and multi-program applications.
- **New Requirements**: Added FR-028 through FR-033 for student lifecycle management.
- **New User Story**: Added US8 (Student Lifecycle & Status-Based Dashboard) at P1 priority.
- **Updated US3**: Student dashboard scenario now references lifecycle status (delegates to US8 for detail).

### Session 2026-02-24 (Clarification — Student Lifecycle)

- Q: What initial StudentStatus for self-registered/OAuth users? → A: `APPLICANT` — they must be admitted by Admin before becoming ENROLLED. Added FR-034, updated US2 scenario 2 and US4 scenario 1.
- Q: What is `boardOrUniReg` and when is it populated? → A: Nullable String on Student — board/university registration number assigned at ENROLLED stage when institute registers the student with the examination board. Added to Student entity attributes.
- Q: Should status transitions be enforced? → A: Soft enforcement — warn Admin on unusual transitions (e.g., APPLICANT→GRADUATED) but allow override with confirmation. Valid paths defined in FR-035.
- Q: How to handle StudentProfile→Student rename in running codebase? → A: Clean rename in one migration across schema and all code references. No backward-compatibility aliases. Added FR-036.
- Q: When Admin creates a STUDENT user, what Student record is created? → A: Auto-create Student with `status = ADMITTED` (Admin creation implies acceptance). Added FR-037.

### Session 2026-02-24 (Clarification — Profile Model Renames)

- Q: Should FacultyProfile, ParentProfile, and StaffProfile also be renamed like StudentProfile→Student? → A: Yes — rename all three (`FacultyProfile→Faculty`, `ParentProfile→Parent`, `StaffProfile→Staff`) in the same migration. These will grow into full entities with relations (courses, attendance, children, etc.). Updated FR-036 to cover all four renames, updated Key Entities section.

### Session 2026-02-24 (Clarification — Student Dashboard Structure)

- Q: How should the student dashboard be structured given different views per status? → A: Single `/dashboard/student` page with conditional sections based on `student.status` (ApplicationView, AcademicView, AlumniView, StatusNoticeView). No separate sub-routes. Updated FR-030.
