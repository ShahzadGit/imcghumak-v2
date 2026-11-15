# Tasks: Apply Online — Admission Management System

**Input**: Design documents from `specs/002-apply-online/`
**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/

**Tests**: Included in Phase 11 (Testing) — covers server action integration tests per user story.

**Organization**: Tasks grouped by user story following plan.md phases (A→I). Each phase is independently testable.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story (US1, US2, US3, US3A, US4, US5, US5A, US6, US7, US8)
- Exact file paths included in every task

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Validation schemas and shared types needed across all phases
**Skills to use**: None — pure Zod schema creation following existing patterns in `lib/validations/`

- [X] T001 [P] Create academic validation schemas (Program, Discipline, Course, Section, Session, ProgramDiscipline, CourseDiscipline) in `lib/validations/academic.ts`
- [X] T002 [P] Create admission window validation schemas (create, update, status transition) in `lib/validations/admission-window.ts`
- [X] T003 [P] Create student profile validation schemas (personal info, contact, guardian, academic record — per-tab) in `lib/validations/student-profile.ts`
- [X] T004 [P] Create application submission validation schemas (submit application, preference order, elective selection) in `lib/validations/application.ts`
- [X] T005 [P] Create admin application management validation schemas (filter, approve, reject, bulk operations, merit list) in `lib/validations/admin-applications.ts`

---

## Phase 2: Foundational — Schema Migration (Blocking)

**Purpose**: All 17 schema changes in a single Prisma migration. BLOCKS all subsequent phases.
**Skills to use**: `/prisma-expert` — invoke BEFORE starting schema changes for relation design, index strategy, and migration best practices.

**⚠️ CRITICAL**: No user story work can begin until this phase is complete.

- [X] T006 Add `ApplicationSource` enum (ONLINE, MANUAL) and `ClaimStatus` enum (PENDING, APPROVED, REJECTED) to `prisma/schema.prisma`
- [X] T007 Add `maxApplicationsPerStudent` (Int, default: 3) field to `Program` model in `prisma/schema.prisma`
- [X] T008 Add `minElectives` (Int, default: 0) and `maxElectives` (Int, default: 0) fields to `ProgramDiscipline` model in `prisma/schema.prisma`
- [X] T009 Create `CourseDiscipline` model (courseId, disciplineId, @@unique, @@index, @@map) in `prisma/schema.prisma` — add `courseDisciplines` relation to both `Course` and `Discipline` models
- [X] T010 Remove `disciplineId` FK, `discipline` relation, and `@@index([disciplineId])` from `Course` model; add `courseDisciplines CourseDiscipline[]` and `courseSelections ApplicationCourseSelection[]` relations in `prisma/schema.prisma`
- [X] T011 Create `ApplicationCourseSelection` model (applicationId, courseId, isCompulsory, @@unique, @@index, @@map) in `prisma/schema.prisma` — add `courseSelections` relation to `AdmissionApplication` model
- [X] T012 Modify `Student` model in `prisma/schema.prisma`: make `userId` optional (String?), change `user` relation to optional, add `fullName` (String, @map("full_name")), add 5 guardian fields (guardianName, guardianContact, guardianCNIC, guardianOccupation, guardianAddress), add `parent` relation (fields: [parentId], references: [id], onDelete: SetNull), remove `applicationDate` field, add `profileClaimRequests ProfileClaimRequest[]` relation
- [X] T013 Add `children Student[]` relation to `Parent` model in `prisma/schema.prisma`
- [X] T014 Remove `maxApplicationsPerStudent` field from `AdmissionWindow` model; add `source ApplicationSource @default(ONLINE)` field to `AdmissionApplication` model in `prisma/schema.prisma`
- [X] T015 Create `ApplicationStatusHistory` model (applicationId, fromStatus, toStatus, changedById, remarks, createdAt, @@index, @@map) in `prisma/schema.prisma` — add `statusHistory` relation to `AdmissionApplication` and `statusChanges` named relation to `User`
- [X] T015B Create `ProfileClaimRequest` model (claimantUserId, targetStudentId, status ClaimStatus, requestedAt, reviewedById, reviewedAt, @@index x3, @@map) in `prisma/schema.prisma` — add `claimRequests` and `claimReviews` relations (named) to `User` model
- [X] T016 Create data migration script to populate `fullName` from `User.name` for existing students and migrate `Course.disciplineId` to `CourseDiscipline` records in `prisma/migrations/` (custom SQL in migration file)
- [X] T017 Run `npx prisma migrate dev --name 002-apply-online` and `npx prisma generate` to apply migration and regenerate client
- [X] T018 Verify migration: run `npx tsc --noEmit` to confirm schema types are correct and no compile errors exist

**Checkpoint**: Schema migration complete. All new models, enums, fields, and relations are available via Prisma Client.

---

## Phase 3: US1 — Admin Manages Lookup Data (Priority: P1) 🎯 MVP

**Goal**: Admin can create/manage Programs (with auto-generated ProgramLevels), Disciplines, ProgramDisciplines (with elective limits), Courses (with CourseDiscipline many-to-many linking), Sections, and Academic Sessions.
**Skills to use**: `/prisma-expert` for server actions with Prisma queries, `/nextjs-form-builder` for all form components, `/nextjs-component-generator` for list/table components, `/nextjs-layout-builder` for academic layout, `/accessibility-compliance` post-checkpoint on all forms.

**Independent Test**: Log in as Admin → create a Program → add Disciplines → link them via ProgramDiscipline with elective limits → add Courses (compulsory + elective) linked to disciplines → create Sections → create Session → verify data persists.

### Programs

- [X] T019 [P] [US1] Create Program CRUD server actions (createProgram with auto ProgramLevel generation, updateProgram, toggleProgramActive, listPrograms, getProgram) in `app/(dashboard)/dashboard/admin/academic/programs/actions.ts`
- [X] T020 [P] [US1] Create ProgramForm component (name, code, academicType, durationYears, totalLevels, maxApplicationsPerStudent) with React Hook Form + Zod resolver in `components/dashboard/admin/academic/ProgramForm.tsx`
- [X] T021 [P] [US1] Create ProgramList component (data table with columns: name, code, type, duration, levels, maxApps, active status, actions) in `components/dashboard/admin/academic/ProgramList.tsx`
- [X] T022 [US1] Create Programs management page (list + create/edit dialog) in `app/(dashboard)/dashboard/admin/academic/programs/page.tsx`

### Disciplines & ProgramDisciplines

- [X] T023 [P] [US1] Create Discipline CRUD server actions (createDiscipline, updateDiscipline, toggleDisciplineActive, listDisciplines) in `app/(dashboard)/dashboard/admin/academic/disciplines/actions.ts`
- [X] T024 [P] [US1] Create ProgramDiscipline server actions (linkDiscipline with minElectives/maxElectives, unlinkDiscipline, updateElectiveLimits, listProgramDisciplines) in `app/(dashboard)/dashboard/admin/academic/disciplines/actions.ts`
- [X] T025 [P] [US1] Create DisciplineForm component (name, code) and DisciplineList component (data table with program links) in `components/dashboard/admin/academic/DisciplineForm.tsx` and `components/dashboard/admin/academic/DisciplineList.tsx`
- [X] T026 [US1] Create Disciplines management page (list + create/edit dialog + ProgramDiscipline linking with elective limits) in `app/(dashboard)/dashboard/admin/academic/disciplines/page.tsx`

### Courses & CourseDiscipline

- [X] T027 [P] [US1] Create Course CRUD server actions (createCourse with CourseDiscipline links, updateCourse, toggleCourseActive, manageCourseDisci plines — full replacement of discipline links, listCourses with discipline filter) in `app/(dashboard)/dashboard/admin/academic/courses/actions.ts`
- [X] T028 [P] [US1] Create CourseForm component (name, code, programId, programLevelId, creditHours, isCompulsory, disciplineIds multi-select) in `components/dashboard/admin/academic/CourseForm.tsx`
- [X] T029 [P] [US1] Create CourseList component (data table with columns: name, code, program, level, compulsory, disciplines, active) in `components/dashboard/admin/academic/CourseList.tsx`
- [X] T030 [P] [US1] Create CourseDisciplineManager component (multi-select discipline chips for a course, saves via manageCourseDisciplines action) in `components/dashboard/admin/academic/CourseDisciplineManager.tsx`
- [X] T031 [US1] Create Courses management page (list + create/edit dialog with discipline linking) in `app/(dashboard)/dashboard/admin/academic/courses/page.tsx`

### Sections

- [X] T032 [P] [US1] Create Section CRUD server actions (createSection, updateSection, toggleSectionActive, listSections) in `app/(dashboard)/dashboard/admin/academic/sections/actions.ts`
- [X] T033 [P] [US1] Create SectionForm component (programLevelId, disciplineId, name) in `components/dashboard/admin/academic/SectionForm.tsx`
- [X] T034 [US1] Create Sections management page (list + create/edit dialog) in `app/(dashboard)/dashboard/admin/academic/sections/page.tsx`

### Academic Sessions

- [X] T035 [P] [US1] Create Session CRUD server actions (createSession, updateSession, toggleSessionActive, listSessions) in `app/(dashboard)/dashboard/admin/academic/sessions/actions.ts`
- [X] T036 [P] [US1] Create SessionForm component (name, startDate, endDate, isActive) in `components/dashboard/admin/academic/SessionForm.tsx`
- [X] T037 [US1] Create Sessions management page (list + create/edit dialog) in `app/(dashboard)/dashboard/admin/academic/sessions/page.tsx`

### Layout

- [X] T038 [US1] Create academic management layout with sub-navigation (Programs, Disciplines, Courses, Sections, Sessions tabs) in `app/(dashboard)/dashboard/admin/academic/layout.tsx`

**Checkpoint**: Admin can fully manage all academic lookup data. Programs auto-generate levels, Courses link to multiple Disciplines, ProgramDisciplines have elective limits.

---

## Phase 4: US3A — Student Completes Profile (Priority: P1)

**Goal**: Student can fill personal, contact, guardian, and academic record data via a tabbed interface. Each tab saves independently with completion indicators. Profile locked when status ≠ APPLICANT.
**Skills to use**: `/nextjs-form-builder` for all 4 tab forms (Zod + RHF), `/nextjs-component-generator` for ProfileTabs container, `/accessibility-compliance` post-checkpoint on tabbed interface and form inputs.

**Independent Test**: Log in as Student (APPLICANT) → navigate to profile → fill each tab → save independently → verify completion indicators update → verify profile-completion banner appears/disappears on Apply section.

- [X] T039 [P] [US3A] Create student profile server actions (getProfile with tab completion status, savePersonalInfo, saveContact, saveGuardian, addAcademicRecord, updateAcademicRecord, deleteAcademicRecord) with status-based lock enforcement in `app/(dashboard)/dashboard/student/profile/actions.ts`
- [X] T040 [P] [US3A] Create admin edit student profile server action (adminEditProfile — no status restriction) in `app/(dashboard)/dashboard/student/profile/actions.ts`
- [X] T041 [P] [US3A] Create ProfileTabs container component (tabs: Personal, Contact, Guardian, Academic Records — each with completion indicator icon) in `components/dashboard/student/profile/ProfileTabs.tsx`
- [X] T042 [P] [US3A] Create PersonalInfoTab component (fullName auto-populated from User.name, dob date picker, gender select, CNIC input with 13-digit validation, avatar, boardOrUniReg — React Hook Form with Zod) in `components/dashboard/student/profile/PersonalInfoTab.tsx`
- [X] T043 [P] [US3A] Create ContactDetailsTab component (contact phone input, contactWtp, presentAddress textarea) in `components/dashboard/student/profile/ContactDetailsTab.tsx`
- [X] T044 [P] [US3A] Create GuardianInfoTab component (guardianName required, guardianContact required phone, guardianCNIC 13-digit optional, guardianOccupation, guardianAddress) in `components/dashboard/student/profile/GuardianInfoTab.tsx`
- [X] T045 [P] [US3A] Create AcademicRecordsTab component (list of records with add/edit/delete, form: degreeName, boardName, passingYear, boardRollNo, totalMarks, marksObtained, grade) in `components/dashboard/student/profile/AcademicRecordsTab.tsx`
- [X] T046 [US3A] Create student profile page (loads profile data, renders ProfileTabs, shows read-only mode + lock message when status ≠ APPLICANT, caution notice on save for APPLICANT status) in `app/(dashboard)/dashboard/student/profile/page.tsx`

**Checkpoint**: Students can complete their full profile across 4 tabs. Profile locked for non-APPLICANT students. Admin can edit any profile.

---

## Phase 5: US2 — Admin Opens Admission Window (Priority: P1)

**Goal**: Admin creates admission windows for Program+Discipline+Session combos, manages lifecycle (DRAFT→OPEN→CLOSED/CANCELLED), enforces uniqueness.
**Skills to use**: `/nextjs-form-builder` for WindowForm, `/nextjs-component-generator` for WindowList and detail page, `/nextjs-api-generator` for server actions with lifecycle logic, `/accessibility-compliance` post-checkpoint.

**Independent Test**: Log in as Admin → create window (selects Program, Discipline, Session) → verify DRAFT status → transition to OPEN → verify visible to students → close → cancel with auto-rejection of PENDING apps.

**Depends on**: Phase 3 (Programs, Disciplines, Sessions must exist)

- [X] T047 [P] [US2] Create admission window server actions (createWindow, updateWindowStatus with CANCEL auto-rejection logic + ApplicationStatusHistory records for each auto-rejected app, updateWindowDetails, listWindows with stats, getWindowDetail) in `app/(dashboard)/dashboard/admin/admissions/windows/actions.ts`
- [X] T048 [P] [US2] Create WindowForm component (programId, disciplineId, sessionId selects — each fetched from DB, maxSeats nullable, startDate, endDate date pickers) in `components/dashboard/admin/admissions/WindowForm.tsx`
- [X] T049 [P] [US2] Create WindowList component (data table: program, discipline, session, dates, seats, status badge, application count, actions — status transition buttons with confirmation dialogs) in `components/dashboard/admin/admissions/WindowList.tsx`
- [X] T050 [US2] Create admission windows list page (list + create dialog) in `app/(dashboard)/dashboard/admin/admissions/windows/page.tsx`
- [X] T051 [US2] Create window detail page (stats: total/pending/approved/rejected/available seats, status transition controls, link to applications) in `app/(dashboard)/dashboard/admin/admissions/windows/[id]/page.tsx`

**Checkpoint**: Admin can fully manage admission windows with lifecycle transitions. Cancellation auto-rejects PENDING applications.

---

## Phase 6: US3, US4, US8 — Student Browsing, Application & Outcomes (Priority: P1)

**Goal**: Students browse OPEN windows (filtered by startDate/endDate), view courses, submit applications with preference order and elective selection, view their application outcomes.
**Skills to use**: `/nextjs-form-builder` for ApplicationForm with CourseSelectionPanel, `/nextjs-component-generator` for OpenAdmissionsList and MyApplicationsList, `/nextjs-api-generator` for submission server actions with complex validation, `/accessibility-compliance` post-checkpoint on all student-facing components.

**Independent Test**: Log in as Student with complete profile → see open admissions → click Apply → see compulsory courses locked + elective checkboxes → select electives within min/max → choose preference order → submit → see confirmation → view in My Applications with status.

**Depends on**: Phase 4 (complete profile required), Phase 5 (windows must exist)

### Browsing (US3)

- [X] T052 [P] [US3] Create student admission browsing server actions (listOpenAdmissions with startDate/endDate filtering, course info, existing application status, canApply check against Program.maxApplicationsPerStudent) in `app/(dashboard)/dashboard/student/admissions/apply/actions.ts`
- [X] T053 [P] [US3] Create OpenAdmissionsList component (cards or table: program, discipline, session, available seats, deadline, Apply button — disabled with tooltip when max reached or already applied, status badge when applied) in `components/dashboard/student/admissions/OpenAdmissionsList.tsx`
- [X] T054 [US3] Create student admissions page (open admissions list, profile-completion banner if incomplete, empty state "No admissions are currently open") in `app/(dashboard)/dashboard/student/admissions/page.tsx`

### Application Submission (US4)

- [X] T055 [P] [US4] Create application submission server actions (submitApplication — validates profile complete, window OPEN + date range, no duplicate, max apps not exceeded, preference unique per program+session, elective count within min/max, no pending claim; creates AdmissionApplication + ApplicationCourseSelection + initial ApplicationStatusHistory(fromStatus=null, toStatus=PENDING) records in transaction) in `app/(dashboard)/dashboard/student/admissions/apply/actions.ts`
- [X] T056 [P] [US4] Create CourseSelectionPanel component (compulsory courses as disabled checked items, elective courses as checkboxes, real-time counter "Selected X of min-max electives", validation message) in `components/dashboard/student/admissions/CourseSelectionPanel.tsx`
- [X] T057 [P] [US4] Create ApplicationForm component (pre-filled profile data display, academic records display, preference order select, CourseSelectionPanel, submit button, confirmation dialog) in `components/dashboard/student/admissions/ApplicationForm.tsx`
- [X] T058 [US4] Create application form page (loads window data + student profile + courses, renders ApplicationForm, shows confirmation with reference ID after submit) in `app/(dashboard)/dashboard/student/admissions/apply/[windowId]/page.tsx`

### Application Outcomes (US8)

- [X] T059 [P] [US8] Create my applications server action (listMyApplications with all status info, course selections, decision dates, remarks) in `app/(dashboard)/dashboard/student/admissions/apply/actions.ts`
- [X] T060 [P] [US8] Create MyApplicationsList component (cards: program/discipline, preference, status badge color-coded, date, remarks, courses selected — approved shows enrollment instructions) in `components/dashboard/student/admissions/MyApplicationsList.tsx`
- [X] T061 [US8] Create my applications page in `app/(dashboard)/dashboard/student/admissions/my-applications/page.tsx`

**Checkpoint**: Students can browse open admissions, submit applications with elective selections, and view their outcomes. All validation rules enforced server-side.

---

## Phase 7: US5, US6 — Admin Views & Processes Applications (Priority: P1)

**Goal**: Admin sees dashboard stats (Program→Discipline→CourseCombination), filters/sorts applications, views details, approves/rejects individually or in bulk.
**Skills to use**: `/nextjs-component-generator` for ApplicationDashboard, ApplicationList, ApplicationDetail, BulkActions, `/nextjs-api-generator` for processing server actions with $transaction, `/prisma-expert` for complex aggregation queries (stats, filters, pagination), `/accessibility-compliance` post-checkpoint on data tables and bulk action controls.

**Independent Test**: Log in as Admin → see dashboard stats grouped by program/discipline/elective combination → filter applications by status/window/source → view detail → approve/reject individual → bulk select + approve → verify atomic operation.

**Depends on**: Phase 6 (applications must exist)

### Dashboard & Listing (US5)

- [X] T062 [P] [US5] Create admin application dashboard server actions (getDashboardStats with Program→Discipline→CourseCombination aggregation, listApplications with filters/sort/pagination, getApplicationDetail with all student data + all applications + academic records) in `app/(dashboard)/dashboard/admin/admissions/applications/actions.ts`
- [X] T063 [P] [US5] Create ApplicationDashboard component (stat cards: total/pending/approved/rejected, collapsible tree: Program→Discipline→CourseCombination with counts, click-to-filter) in `components/dashboard/admin/admissions/ApplicationDashboard.tsx`
- [X] T064 [P] [US5] Create ApplicationList component (data table: name, CNIC, program, discipline, preference, status, source, date, marks — with filter bar: window, status, source, search, course combination, date range — sortable columns — pagination) in `components/dashboard/admin/admissions/ApplicationList.tsx`
- [X] T065 [P] [US5] Create ApplicationDetail component (full student profile, academic records, all applications by student, course selections, chronological status history from ApplicationStatusHistory with timestamps/changedBy/remarks, approve/reject buttons with remarks) in `components/dashboard/admin/admissions/ApplicationDetail.tsx`
- [X] T066 [US5] Create applications dashboard page (ApplicationDashboard + ApplicationList, drill-down from stats to filtered list) in `app/(dashboard)/dashboard/admin/admissions/applications/page.tsx`
- [X] T067 [US5] Create application detail page in `app/(dashboard)/dashboard/admin/admissions/applications/[id]/page.tsx`

### Processing (US6)

- [X] T068 [P] [US6] Create application processing server actions (approveApplication with maxSeats warning, rejectApplication with required remarks, bulkApprove in $transaction, bulkReject in $transaction, reprocessApplication with status change) in `app/(dashboard)/dashboard/admin/admissions/applications/actions.ts` — all status changes MUST create an `ApplicationStatusHistory` record in the same transaction (fromStatus, toStatus, changedById, remarks)
- [X] T069 [P] [US6] Create BulkActions component (checkbox selection, bulk approve/reject buttons, confirmation dialog with count, remarks input for rejection, seat limit warning) in `components/dashboard/admin/admissions/BulkActions.tsx`
- [X] T070 [US6] Integrate BulkActions into ApplicationList component — add row checkboxes, bulk action toolbar, wire to processing actions in `components/dashboard/admin/admissions/ApplicationList.tsx`

**Checkpoint**: Admin can see full dashboard stats, filter/search applications, view details, and process applications individually or in bulk with atomic transactions.

---

## Phase 8: US5A — Admin Manual Entry & Claim Flow (Priority: P1)

**Goal**: Admin enters manual applications (Student + Application in one flow, source = MANUAL). When manual student registers online with matching CNIC, claim flow creates ProfileClaimRequest. Admin approves/rejects claims.
**Skills to use**: `/nextjs-form-builder` for ManualEntryForm (reuses profile tab patterns), `/nextjs-component-generator` for ClaimRequestList, `/nextjs-api-generator` for claim server actions with $transaction, `/prisma-expert` for CNIC lookup and profile linking queries.

**Independent Test**: Admin → create manual application (fill profile + select window + electives) → verify source=MANUAL in list. Then: register new user with same CNIC → verify claim prompt → Admin approves → verify profiles linked.

**Depends on**: Phase 7 (admin interface context)

### Manual Entry

- [X] T071 [P] [US5A] Create manual entry server actions (createManualEntry — creates Student (userId=null) + AcademicRecords + AdmissionApplication (source=MANUAL) + ApplicationCourseSelection in $transaction; createManualApplicationForExisting — for existing manual student; checkCnicExists — returns warning + existing student) in `app/(dashboard)/dashboard/admin/admissions/manual-entry/actions.ts`
- [X] T072 [P] [US5A] Create ManualEntryForm component (reuses profile tab forms: personal, contact, guardian, academic records — then window selection, preference, course selection — single submit, CNIC duplicate warning dialog with "Use existing profile" option) in `components/dashboard/admin/admissions/ManualEntryForm.tsx`
- [X] T073 [US5A] Create manual entry page in `app/(dashboard)/dashboard/admin/admissions/manual-entry/page.tsx`

### Claim Flow

- [X] T074 [P] [US5A] Create claim flow server actions (listClaimRequests, approveClaim — sets targetStudent.userId in $transaction, rejectClaim — creates new Student for claimant in $transaction) in `app/(dashboard)/dashboard/admin/admissions/claims/actions.ts`
- [X] T075 [P] [US5A] Create ClaimRequestList component (table: claimant name/email, target student name/CNIC, application count, status, requested date, approve/reject buttons with confirmation) in `components/dashboard/admin/admissions/ClaimRequestList.tsx`
- [X] T076 [US5A] Create claims management page in `app/(dashboard)/dashboard/admin/admissions/claims/page.tsx`
- [X] T077 [US5A] Extend signup server action in `app/(auth)/signup/actions.ts` to check CNIC against manual Students (userId=null) during registration — if match found, create ProfileClaimRequest instead of Student record, show claim pending message

**Checkpoint**: Admin can enter manual applications. Registration detects CNIC matches and creates claim requests. Admin can approve/reject claims with proper profile linking.

---

## Phase 9: US7 — Merit List Generation (Priority: P2)

**Goal**: Admin generates merit lists for CLOSED windows, ranked by marks. Can approve top N, manually override individual entries.
**Skills to use**: `/nextjs-component-generator` for MeritList table component, `/prisma-expert` for ranking query (JOIN + ORDER BY marks DESC, applicationDate ASC), `/accessibility-compliance` post-checkpoint on merit table.

**Independent Test**: Close a window with multiple applications → generate merit list → verify ranking by marks with tie-breaking by date → approve top 60 → verify only PENDING apps approved → manually override one entry.

**Depends on**: Phase 7 (processing infrastructure)

- [X] T078 [P] [US7] Create merit list server actions (generateMeritList — joins Application→Student→AcademicRecord, ranks PENDING by max marksObtained DESC + applicationDate ASC, handles N/A marks at bottom; approveTopN in $transaction; meritOverride — individual approve/reject from merit context) in `app/(dashboard)/dashboard/admin/admissions/merit/actions.ts`
- [X] T079 [P] [US7] Create MeritList component (table: rank, name, CNIC, marks, total, percentage, preference, date, status, source — "Approve Top N" button with configurable N defaulting to maxSeats — individual approve/reject buttons per row — shared rank for tied marks) in `components/dashboard/admin/admissions/MeritList.tsx`
- [X] T080 [US7] Create merit list page (window selector filtered to CLOSED windows, renders MeritList, summary stats) in `app/(dashboard)/dashboard/admin/admissions/merit/page.tsx`

**Checkpoint**: Admin can generate and use merit lists for decision-making. Top N approval works atomically. Manual overrides supported.

---

## Phase 10: Polish & Cross-Cutting Concerns

**Purpose**: Navigation updates, dashboard integration, and cross-cutting refinements
**Skills to use**: `/accessibility-compliance` on all new navigation and interactive components, `/code-review-and-improve` for security audit of all server actions, `/vercel-react-best-practices` for performance review of data-heavy components (ApplicationDashboard, MeritList, data tables).

### Navigation

- [X] T081 Add Admin academic management navigation items (Programs, Disciplines, Courses, Sections, Sessions) to `lib/dashboard-navigation.ts`
- [X] T082 Add Admin admissions navigation items (Windows, Applications, Manual Entry, Claims, Merit List) to `lib/dashboard-navigation.ts`
- [X] T083 Add Student profile and admissions navigation items (My Profile, Open Admissions, My Applications) to `lib/dashboard-navigation.ts`

### Admin Admissions Layout

- [X] T084 Create admissions management layout with sub-navigation (Windows, Applications, Manual Entry, Claims, Merit) in `app/(dashboard)/dashboard/admin/admissions/layout.tsx`

### Student Dashboard Integration

- [X] T085 Update student ApplicationView component to show course selections and richer application data (preference order, source, selected electives, applied program/class derived from AdmissionWindow → Program → ProgramLevel) in `components/dashboard/student/ApplicationView.tsx` — also update student dashboard page query to include admissionWindow relation for display
- [X] T086 Add profile-completion check to student dashboard page — show banner linking to profile page if incomplete in `app/(dashboard)/dashboard/student/page.tsx`

### Validation & Type Safety

- [X] T087 Run `npx tsc --noEmit` across entire project to verify no type errors from schema changes or new code
- [X] T088 Verify all server actions include auth checks (Admin/Staff for admin routes, Student for student routes) and Zod validation — audit all actions.ts files created in Phases 3–9

---

## Phase 11: Testing

**Purpose**: Integration tests for server actions per user story. Satisfies Constitution Art. II (Quality & Validation).
**Skills to use**: `/prisma-expert` for test database setup/teardown patterns and seed factories.

**Depends on**: Phase 10 (all implementation complete)

### Test Infrastructure

- [X] T089 [P] Set up test infrastructure: configure Vitest (or Jest) with Prisma test client, test database setup/teardown, auth session mocking helper, and seed data factory functions in `__tests__/setup.ts` and `__tests__/helpers/`

### Server Action Tests

- [X] T090 [P] [US1] Write integration tests for lookup data CRUD actions (Programs, Disciplines, Courses with CourseDiscipline, Sections, Sessions) — test create, update, deactivate, referential integrity in `__tests__/actions/academic.test.ts`
- [X] T091 [P] [US3A] Write integration tests for student profile actions (per-tab save, profile lock when status ≠ APPLICANT, admin override, CNIC uniqueness) in `__tests__/actions/student-profile.test.ts`
- [X] T092 [P] [US2] Write integration tests for admission window actions (create, lifecycle transitions DRAFT→OPEN→CLOSED, CANCEL with auto-rejection + status history records, uniqueness constraint) in `__tests__/actions/admission-window.test.ts`
- [X] T093 [P] [US4] Write integration tests for application submission actions (profile completeness check, window date/status validation, duplicate prevention, maxApps enforcement, elective min/max validation, preference uniqueness, ApplicationCourseSelection creation, initial ApplicationStatusHistory record) in `__tests__/actions/application.test.ts`
- [X] T094 [P] [US5/US6] Write integration tests for admin application management actions (dashboard stats aggregation, filter/sort/pagination, approve/reject with status history, bulk operations atomicity, reprocess with status history, maxSeats warning) in `__tests__/actions/admin-applications.test.ts`
- [X] T095 [P] [US5A] Write integration tests for manual entry and claim flow actions (create manual Student+Application, CNIC duplicate detection, claim request creation during registration, approve claim linking, reject claim new Student creation) in `__tests__/actions/manual-entry.test.ts`
- [X] T096 [P] [US7] Write integration tests for merit list actions (ranking by marks DESC + applicationDate ASC, N/A marks at bottom, approve top N atomicity, manual override) in `__tests__/actions/merit-list.test.ts`

### Validation Tests

- [X] T097 [P] Write unit tests for all Zod validation schemas (academic, admission-window, student-profile, application, admin-applications) — test valid input, boundary values, and error messages in `__tests__/validations/`

---

## Phase 12: Phase 7 Extension — Admin Application Processing Enhancements

**Purpose**: Extends Phase 7 (US5/US6) with grouped applicant views, preference-aware bulk operations, merit-based sorting, superseded choice logic, and student portal enhancements.
**Skills to use**: `/prisma-expert` for grouped queries and superseded subqueries, `/nextjs-component-generator` for expandable row and radio-button card patterns, `/accessibility-compliance` post-checkpoint on all modified components, `/code-review-and-improve` for the refactored actions.ts.

**Depends on**: Phase 7 (fully implemented)
**No schema migration required** — all changes are query-level and UI-level.

**Independent Test**: Log in as Admin → see grouped list (one row per student, 25 per page) → expand row to see choices → select a window → see merit-sorted list with bulk buttons enabled → bulk approve (only preferenceOrder=1 selected) → verify approved student's other choices hidden from pending → view detail with "All Apps" card at top with radio buttons → log in as Student → see Superseded labels and rejection remarks.

### J.1: Grouped Applicant View + Pagination

- [X] T098 [US5] Refactor `listApplications()` server action to return grouped results: query distinct students (by studentId + sessionId), include all their AdmissionApplication records with window→program/discipline, compute merit percentage (MAX marksObtained/totalMarks from AcademicRecords), derive student-level status (APPROVED > PENDING > REJECTED), paginate at 25 students per page (skip/take on distinct studentIds) in `app/(dashboard)/dashboard/admin/admissions/applications/actions.ts`
- [X] T099 [US5] Refactor `ApplicationList.tsx` to render grouped rows: one row per student with expandable chevron toggle, main columns (Student Name, CNIC, Program, Choices summary, Derived Status badge, Marks %, Source), expanded sub-rows showing individual choices (discipline, preferenceOrder, individual status), checkbox per student for bulk ops in `components/dashboard/admin/admissions/ApplicationList.tsx`

### J.2: Dashboard Counts — Unique Students

- [X] T100 [US5] Refactor `getDashboardStats()` server action to count DISTINCT studentId for all stats: Total Applicants, Pending (has PENDING + no APPROVED in session), Approved (has any APPROVED), Rejected (all REJECTED). Update labels from "Applications" to "Applicants" in `app/(dashboard)/dashboard/admin/admissions/applications/actions.ts`
- [X] T101 [P] [US5] Update `ApplicationDashboard.tsx` stat card labels from "Total Applications" to "Total Applicants", "Pending Applications" to "Pending Applicants", etc. in `components/dashboard/admin/admissions/ApplicationDashboard.tsx`

### J.3: Merit-Based Sorting

- [X] T102 [US5] Update `listApplications()` sort logic to use merit percentage (MAX marksObtained/totalMarks from best AcademicRecord, descending) as primary sort when window is selected. Tie-break by applicationDate (earlier first). Replace in-memory marks sort with query-level computation in `app/(dashboard)/dashboard/admin/admissions/applications/actions.ts`

### J.4: Superseded Choice Hiding

- [X] T103 [US5] Add superseded filter to `listApplications()`: when listing PENDING applications, exclude students who have ANY APPROVED application in the same session (NOT EXISTS subquery via Prisma `where: { NOT: { student: { admissionApplications: { some: { status: 'APPROVED', admissionWindow: { sessionId } } } } } }`). Return superseded flag on each application for detail view rendering in `app/(dashboard)/dashboard/admin/admissions/applications/actions.ts`
- [X] T104 [US5] Update `getApplicationDetail()` to include `isSuperSeded` derived flag per choice in the "All Applications by Student" data — true if student has another APPROVED application in same session and this choice's status is PENDING in `app/(dashboard)/dashboard/admin/admissions/applications/actions.ts`

### J.5: Preference-Aware Bulk Operations

- [X] T105 [US6] Add window selection gating to bulk buttons: "Bulk Approve" and "Bulk Reject" visible but disabled when no specific window selected, tooltip "Select a specific window to enable". Once window selected, buttons enabled, default status filter set to PENDING in `components/dashboard/admin/admissions/ApplicationList.tsx`
- [X] T106 [US6] Implement bulk approve auto-selection: when Admin clicks "Bulk Approve", auto-select only applications with `preferenceOrder = 1` for the selected window, deselect preferenceOrder 2/3. Confirmation dialog: "N applications with 1st-choice preference will be approved. M applicants with 2nd/3rd choice preference are excluded and must be handled individually. Proceed?" in `components/dashboard/admin/admissions/BulkActions.tsx`
- [X] T107 [US6] Implement bulk reject auto-selection: auto-select `preferenceOrder = 1` for selected window; if student's 1st choice is already REJECTED (check across windows), select their 2nd choice instead. Single shared remark input in dialog applied to all. in `components/dashboard/admin/admissions/BulkActions.tsx`
- [X] T108 [US6] Add concurrent operation safety to `bulkApprove()` and `bulkReject()` server actions: check each application's current status at execution time (`WHERE status = 'PENDING'`), skip already-processed, return `{ processed: N, skipped: M }` with message "N processed, M skipped (already processed by another admin)" in `app/(dashboard)/dashboard/admin/admissions/applications/actions.ts`

### J.6: Application Detail Card Redesign

- [X] T109 [US5] Restructure `ApplicationDetail.tsx`: move "All Applications by Student" card to top of detail view. Replace current list with radio buttons for each choice. Add Approve and Reject buttons directly in this card. Show "Superseded" label (muted styling) for choices where `isSuperseded = true`. Highlight approved choice with a star/badge in `components/dashboard/admin/admissions/ApplicationDetail.tsx`

### J.7: Student Portal — Rejection Remarks & Superseded Labels

- [X] T110 [US8] Update `listMyApplications()` server action (or create if needed) to include rejection remarks and compute `isSuperseded` flag per application (student has another APPROVED application in same session) in `app/(dashboard)/dashboard/student/admissions/apply/actions.ts`
- [X] T111 [US8] Update `MyApplicationsList.tsx` to display: approved choice highlighted with badge + enrollment instructions, rejected choices with decision date + rejection remarks text, superseded choices (PENDING but another approved) with "Superseded" label and muted styling. All choices always visible in `components/dashboard/student/admissions/MyApplicationsList.tsx`

**Checkpoint**: Admin sees grouped applicant list (25/page, merit-sorted), bulk operations are preference-aware with concurrency safety, superseded choices hidden from pending, detail card redesigned with radio buttons. Students see rejection remarks and superseded labels.

---

## Dependencies & Execution Order

### Phase Dependencies

```
Phase 1 (Setup) ─────────────────────────────> No dependencies
Phase 2 (Schema Migration) ──────────────────> Depends on Phase 1
Phase 3 (US1: Lookup Data) ──────────────────> Depends on Phase 2
Phase 4 (US3A: Student Profile) ─────────────> Depends on Phase 2
Phase 5 (US2: Admission Windows) ────────────> Depends on Phase 3
Phase 6 (US3/4/8: Student Application) ──────> Depends on Phase 4 + Phase 5
Phase 7 (US5/6: Admin Applications) ─────────> Depends on Phase 6
Phase 8 (US5A: Manual Entry & Claims) ───────> Depends on Phase 7
Phase 9 (US7: Merit List) ──────────────────—> Depends on Phase 7
Phase 10 (Polish) ───────────────────────────> Depends on all above
Phase 11 (Testing) ──────────────────────────> Depends on Phase 10
Phase 12 (Phase 7 Extension) ────────────────> Depends on Phase 7 (implemented)
```

### Parallel Opportunities

- **Phase 1**: All 5 validation schema tasks (T001–T005) can run in parallel
- **Phase 2**: T006–T015 are sequential (schema changes to one file), T016–T018 sequential after
- **Phase 3 + Phase 4**: Can run in parallel after Phase 2 (different routes, different components)
- **Phase 8 + Phase 9**: Can run in parallel after Phase 7 (Manual Entry is admin routes; Merit is admin routes — different pages)
- **Phase 12**: T098→T099 (grouped view first), then T100+T101 parallel with T102 (counts + sorting), then T103+T104 (superseded), then T105–T108 (bulk ops), then T109 (detail card), then T110+T111 (student portal)
- **Within each phase**: Tasks marked [P] can run in parallel

### User Story Independence

| Story | Can Start After | Independently Testable? |
|-------|----------------|------------------------|
| US1 (Lookup Data) | Phase 2 | Yes — Admin CRUD only |
| US3A (Student Profile) | Phase 2 | Yes — Student profile only |
| US2 (Windows) | Phase 3 | Yes — requires lookup data |
| US3/US4/US8 (Application) | Phase 4 + 5 | Yes — requires profile + windows |
| US5/US6 (Admin Apps) | Phase 6 | Yes — requires applications |
| US5A (Manual Entry) | Phase 7 | Yes — requires admin app context |
| US7 (Merit List) | Phase 7 | Yes — requires applications |
| US5/US6 Extension | Phase 7 | Yes — enhances existing admin app code |

---

## Parallel Example: Phase 3 (US1 — Lookup Data)

```text
# Launch all parallel tasks together:
Task T019: "Program CRUD server actions"
Task T020: "ProgramForm component"
Task T021: "ProgramList component"
Task T023: "Discipline CRUD server actions"
Task T025: "DisciplineForm + DisciplineList"
Task T027: "Course CRUD server actions"
Task T028: "CourseForm component"
Task T029: "CourseList component"
Task T030: "CourseDisciplineManager component"
Task T032: "Section CRUD server actions"
Task T033: "SectionForm component"
Task T035: "Session CRUD server actions"
Task T036: "SessionForm component"

# Then sequential integration tasks:
Task T022: "Programs page" (needs T019, T020, T021)
Task T026: "Disciplines page" (needs T023, T024, T025)
Task T031: "Courses page" (needs T027–T030)
Task T034: "Sections page" (needs T032, T033)
Task T037: "Sessions page" (needs T035, T036)
Task T038: "Academic layout" (needs all pages)
```

---

## Implementation Strategy

### MVP First (Phases 1–5)

1. Complete Phase 1: Validation schemas
2. Complete Phase 2: Schema migration
3. Complete Phase 3: Lookup Data CRUD (US1) — **Admin can set up academic data**
4. Complete Phase 4: Student Profile (US3A) — **Students can fill profiles**
5. Complete Phase 5: Admission Windows (US2) — **Admin can open windows**
6. **STOP and VALIDATE**: Admin can create full admission cycle, students can complete profiles

### Core Flow (Phase 6)

7. Complete Phase 6: Student Application (US3, US4, US8) — **Students can apply and see outcomes**
8. **STOP and VALIDATE**: End-to-end flow from window creation to student application works

### Admin Processing (Phases 7–9)

9. Complete Phase 7: Admin Application Management (US5, US6) — **Admin can process applications**
10. Complete Phase 8 + Phase 9 in parallel: Manual Entry + Merit List
11. **STOP and VALIDATE**: Full admission workflow operational

### Phase 7 Extension (Phase 12)

12. Complete Phase 12: Grouped view, merit sorting, superseded logic, preference-aware bulk ops, student portal updates
13. **STOP and VALIDATE**: Admin sees grouped list, bulk ops are preference-aware, superseded choices hidden, students see remarks

### Final Polish (Phase 10)

14. Complete Phase 10: Navigation, dashboard integration, type checking, security audit

### Testing (Phase 11)

15. Complete Phase 11: Integration tests for all server actions, validation schema unit tests
16. **STOP and VALIDATE**: All tests pass, constitution Art. II satisfied

---

## Skill Reference by Phase

| Phase | Primary Skills | When to Use |
|-------|----------------|-------------|
| Phase 1 (Setup) | None | Pure Zod schemas — follow existing patterns |
| Phase 2 (Schema Migration) | `/prisma-expert` | T006–T018: Before starting schema changes |
| Phase 3 (US1 Lookup Data) | `/prisma-expert`, `/nextjs-form-builder`, `/nextjs-component-generator`, `/nextjs-layout-builder`, `/accessibility-compliance` | T019–T038, post-checkpoint |
| Phase 4 (US3A Profile) | `/nextjs-form-builder`, `/nextjs-component-generator`, `/accessibility-compliance` | T039–T046, post-checkpoint |
| Phase 5 (US2 Windows) | `/nextjs-form-builder`, `/nextjs-component-generator`, `/nextjs-api-generator`, `/accessibility-compliance` | T047–T051, post-checkpoint |
| Phase 6 (US3/4/8 Application) | `/nextjs-form-builder`, `/nextjs-component-generator`, `/nextjs-api-generator`, `/accessibility-compliance` | T052–T061, post-checkpoint |
| Phase 7 (US5/6 Admin Apps) | `/nextjs-component-generator`, `/nextjs-api-generator`, `/prisma-expert`, `/accessibility-compliance` | T062–T070, post-checkpoint |
| Phase 8 (US5A Manual Entry) | `/nextjs-form-builder`, `/nextjs-component-generator`, `/nextjs-api-generator`, `/prisma-expert` | T071–T077, post-checkpoint |
| Phase 9 (US7 Merit) | `/nextjs-component-generator`, `/prisma-expert`, `/accessibility-compliance` | T078–T080, post-checkpoint |
| Phase 10 (Polish) | `/accessibility-compliance`, `/code-review-and-improve`, `/vercel-react-best-practices` | T081–T088 |
| Phase 11 (Testing) | `/prisma-expert` | T089–T097 |
| Phase 12 (Extension) | `/prisma-expert`, `/nextjs-component-generator`, `/accessibility-compliance`, `/code-review-and-improve` | T098–T111, post-checkpoint |

**Best Practices**:
1. Invoke skill BEFORE implementing the task it's assigned to
2. Run `/code-review-and-improve` after each checkpoint for security audit
3. Run `/accessibility-compliance` on all form and navigation components
4. Run `/prisma-expert` before any schema changes or complex queries (aggregations, joins, transactions)
5. Run `/vercel-react-best-practices` on data-heavy components (dashboards, data tables, merit lists)

---

## Notes

- All server actions follow the `ActionResult<T>` pattern from `app/(dashboard)/dashboard/admin/users/actions.ts`
- All forms use React Hook Form + Zod resolver (shared schemas from `lib/validations/`)
- All bulk operations use `prisma.$transaction()` for atomicity (SC-009)
- Profile lock enforcement: server-side status check in every save action (FR-010G)
- CNIC uniqueness preserved at all times — claim flow avoids duplicate Students (FR-010E)
- CourseCombination computed from ApplicationCourseSelection joins, not stored (AD-3)
- Phase 12: Application grouping is query-level only — no new DB entities (AD-6)
- Phase 12: "Superseded" is derived at query time, not stored in DB — fully reversible (AD-7)
- Phase 12: Merit sorting uses MAX(marksObtained/totalMarks) from best AcademicRecord (AD-8)
- Phase 12: Bulk operations skip already-processed applications for concurrency safety
- Phase 12: Page size = 25 students per page (grouped rows with expandable choices)
