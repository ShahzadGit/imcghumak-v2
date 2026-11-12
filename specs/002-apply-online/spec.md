# Feature Specification: Apply Online — Admission Management System

**Feature Branch**: `002-apply-online`
**Created**: 2026-03-19
**Status**: Draft
**Input**: Admin manages admission windows for programs/disciplines and configures courses per discipline; Students apply online with preference ordering and elective course selection; Admin/Staff track and process applications with merit list support.

## User Scenarios & Testing _(mandatory)_

### User Story 1 — Admin Manages Lookup Data (Priority: P1)

An Admin/Staff member sets up the foundational academic data before any admission cycle can begin. This includes creating Programs (HSSC, ADP, BS), their levels, Disciplines (ICS, Pre-Med, CS, etc.), linking disciplines to programs via ProgramDiscipline, creating Sections, defining Academic Sessions, and managing Courses linked to one or more disciplines.

**Why this priority**: All subsequent features depend on this data existing. Without Programs, Disciplines, Courses, and Sessions, no admission window can be opened and students cannot select elective courses during application.

**Independent Test**: Can be fully tested by Admin logging in, creating a Program, adding Disciplines, linking them, adding Courses (compulsory and elective) linked to disciplines, and verifying the data persists.

**Acceptance Scenarios**:

1. **Given** an Admin on the academic management page, **When** they create a new Program (e.g., name: "HSSC", code: "HSSC", type: ANNUAL, duration: 2, levels: 2), **Then** the Program is saved and its ProgramLevels (I, II) are auto-generated.
2. **Given** an Admin, **When** they create a Discipline (e.g., name: "ICS", code: "ICS"), **Then** the Discipline is saved and available for linking to Programs.
3. **Given** an Admin with existing Programs and Disciplines, **When** they link a Discipline to a Program (e.g., ICS → HSSC) and configure minElectives and maxElectives (e.g., min: 2, max: 3), **Then** a ProgramDiscipline record is created with elective limits and the discipline appears under that program.
4. **Given** an Admin, **When** they create a Section (e.g., HSSC-I + ICS + "A"), **Then** the Section is saved and scoped to the correct ProgramLevel and Discipline.
5. **Given** an Admin, **When** they create an Academic Session (e.g., "2026-2027", start: 2026-09-01, end: 2027-06-30), **Then** the session is saved and can be marked as active.
6. **Given** an Admin, **When** they create a Course (e.g., name: "English-I", code: "ENG101", programId: HSSC, programLevelId: I, isCompulsory: true) and link it to one or more Disciplines via CourseDiscipline, **Then** the Course is saved and appears under each linked discipline's course list.
7. **Given** an Admin, **When** they create an elective Course (e.g., name: "Economics-I", isCompulsory: false) and link it to Humanities but NOT to ICS, **Then** the course appears in Humanities' elective list but not in ICS.
8. **Given** an Admin, **When** they link a Course to multiple Disciplines (e.g., "Statistics" linked to both ICS and Pre-Med), **Then** the course appears in both disciplines' course lists.
9. **Given** an Admin, **When** they update a Program/Discipline/Section/Course, **Then** the changes are persisted and reflected across all dependent views.
10. **Given** an Admin, **When** they try to delete a Program that has active admission windows or enrollments, **Then** the system prevents deletion with a clear error message (Restrict behavior).

---

### User Story 2 — Admin Opens Admission Window (Priority: P1)

An Admin/Staff member opens an admission window for a specific Program + Discipline + Academic Session combination, defining the application period, seat capacity, and maximum applications allowed per student.

**Why this priority**: This is the gateway that enables student applications. Without an open window, students cannot apply.

**Independent Test**: Can be tested by Admin creating an admission window and verifying it appears with DRAFT status, then transitioning to OPEN.

**Acceptance Scenarios**:

1. **Given** an Admin with existing Program, Discipline, and Session, **When** they create an admission window (e.g., HSSC + ICS + 2026-2027, dates: Apr 1 – May 31, seats: 60), **Then** the window is created with status DRAFT.
2. **Given** an Admin with a DRAFT admission window, **When** they change status to OPEN, **Then** the window becomes visible to students on their dashboard.
3. **Given** an Admin, **When** they try to create a duplicate window (same Program + Discipline + Session), **Then** the system rejects it with "An admission window already exists for this combination."
4. **Given** an Admin, **When** they set `maxApplicationsPerStudent = 3` on the Program (e.g., HSSC), **Then** students applying under this program can apply to at most 3 discipline windows in the same session.
5. **Given** an Admin with an OPEN window, **When** they change status to CLOSED, **Then** no new applications are accepted; existing applications remain unchanged.
6. **Given** an Admin, **When** they CANCEL a window, **Then** all PENDING applications under that window are automatically marked as REJECTED with a system remark "Admission window cancelled."
7. **Given** an Admin viewing an admission window, **When** they view the window detail, **Then** they see: current application count, available seats, window status, date range, and the Admin who opened it.

---

### User Story 3 — Student Views Open Admissions (Priority: P1)

A logged-in Student with status APPLICANT sees all currently open admission windows on their dashboard. They can browse available programs and disciplines, view seat availability, application deadlines, and the courses (compulsory and elective) offered under each discipline.

**Why this priority**: Students must discover what's available before they can apply. This is the first step in the student's admission journey. Seeing available courses helps them make informed discipline choices.

**Independent Test**: Can be tested by creating open admission windows with linked courses and logging in as a Student to verify they appear on the dashboard with course information.

**Acceptance Scenarios**:

1. **Given** a logged-in Student (status: APPLICANT), **When** they visit their dashboard, **Then** they see a section "Open Admissions" listing all windows with status = OPEN, startDate <= today, and endDate >= today.
2. **Given** open admission windows, **When** the student views the list, **Then** each entry shows: Program name, Discipline name, Session, available seats (maxSeats minus approved applications), application deadline (endDate), and an "Apply" button.
3. **Given** an open admission window, **When** the student clicks to view details or expands the entry, **Then** they see the list of compulsory courses and available elective courses for that discipline at the relevant program level.
4. **Given** a student who has already applied to a window, **When** they view that window in the list, **Then** the "Apply" button is replaced with their application status badge (PENDING/APPROVED/REJECTED).
5. **Given** a student who has reached the Program's `maxApplicationsPerStudent` limit in the current session, **When** they try to view more windows for that program, **Then** the "Apply" button is disabled with tooltip "Maximum applications reached for this program."
6. **Given** no open admission windows, **When** the student visits their dashboard, **Then** they see "No admissions are currently open. Please check back later."
7. **Given** an admission window whose endDate has passed but status hasn't been manually closed, **When** the student views the dashboard, **Then** that window does NOT appear (filtered by startDate <= now AND endDate >= now).

---

### User Story 3A — Student Completes Profile (Priority: P1)

A logged-in Student with status APPLICANT completes their profile by providing personal, academic, contact, and parent/guardian data required before submitting any admission application. The profile is organized into sections: Personal Information, Contact Details, Parent/Guardian Information, and Academic Records. Admin/Staff may use this data for filtering, merit list generation, and contacting applicants.

**Why this priority**: US4 (application submission) requires a complete profile (FR-019, FR-020). Without this user story, students have no way to enter the data that US4 validates against.

**Independent Test**: Can be fully tested by a Student logging in, navigating to their profile, filling in required fields across all sections, adding academic records, and verifying the data persists.

**Acceptance Scenarios**:

1. **Given** a logged-in Student (status: APPLICANT), **When** they navigate to their profile page, **Then** they see a tabbed interface with tabs: Personal Information, Contact Details, Parent/Guardian Information, and Academic Records. Each tab shows current data (if any) pre-filled, and a completion indicator (complete/incomplete) on the tab label.
2. **Given** a Student on the Personal Information section, **When** they fill in required fields (fullName — auto-populated from User.name, dob, gender, CNIC) and optional fields (avatar, boardOrUniReg), **Then** the data is saved and persisted.
3. **Given** a Student on the Contact Details section, **When** they fill in required fields (contact) and optional fields (contactWtp, presentAddress), **Then** the data is saved.
4. **Given** a Student on the Parent/Guardian Information section, **When** they fill in required fields (guardianName, guardianContact) and optional fields (guardianCNIC, guardianOccupation, guardianAddress), **Then** the data is saved and linked to their profile.
5. **Given** a Student on the Academic Records section, **When** they add a record (degreeName, boardName, passingYear, boardRollNo, totalMarks, marksObtained, grade), **Then** the record is created and linked to their profile.
6. **Given** a Student with existing Academic Records, **When** they edit or delete a record, **Then** the changes persist. Deletion is allowed only if no submitted application references this record for merit evaluation.
7. **Given** a Student with an incomplete profile (missing any required field including guardian info), **When** they visit the "Apply Online" section, **Then** they see a banner: "Complete your profile to apply" with a link to the incomplete section(s).
8. **Given** a Student who has completed all required fields (personal, contact, parent/guardian) and has at least one Academic Record, **When** they visit the "Apply Online" section, **Then** the "Apply" buttons are enabled and no profile-completion banner is shown.
9. **Given** a Student editing any tab, **When** they click "Save" on that tab, **Then** only that section's data is validated and saved independently — other tabs are unaffected.
10. **Given** a Student viewing the profile page, **When** a tab has all required fields filled, **Then** the tab shows a completion indicator (e.g., green checkmark). Incomplete tabs show a warning indicator.
11. **Given** a Student entering a CNIC, **When** the CNIC matches an existing student record, **Then** the system rejects with "This CNIC is already registered."
12. **Given** a Student with status other than APPLICANT (e.g., ENROLLED, ADMITTED), **When** they visit their profile page, **Then** all fields are read-only with a message: "Your profile is locked. Contact administration for any changes."
13. **Given** an Admin/Staff viewing a Student's profile, **When** the Student's status is not APPLICANT, **Then** Admin/Staff can still edit all profile fields on the student's behalf.
14. **Given** a Student (status: APPLICANT) saving profile data, **When** they click Save on any tab, **Then** a caution notice is displayed: "Please ensure all information is accurate. Once your status changes, you will not be able to edit your profile."

---

### User Story 4 — Student Submits Application (Priority: P1)

A Student applies to an open admission window by selecting the window, specifying their preference order (1st choice, 2nd choice, 3rd choice), and selecting elective courses from the discipline's available electives. Compulsory courses are auto-included. The application includes their personal data from the Student profile, previous academic records, and selected course list.

**Why this priority**: This is the core user action — the reason the feature exists. Students must be able to submit applications with their course preferences.

**Independent Test**: Can be tested by a Student clicking "Apply" on an open window, seeing compulsory courses pre-selected, choosing electives within the allowed min/max range, filling the application form, submitting, and seeing the confirmation.

**Acceptance Scenarios**:

1. **Given** a Student clicking "Apply" on an open window, **When** the application form loads, **Then** it pre-fills personal data from their Student profile (name, CNIC, contact, etc.), shows their AcademicRecords if any exist, displays compulsory courses as pre-selected (non-removable), and lists available elective courses for the discipline as checkboxes.
2. **Given** a Student on the application form, **When** they view the course selection section, **Then** compulsory courses for the discipline's program+level are shown as locked/checked, and elective courses are shown as selectable with the min/max limits displayed (e.g., "Select 2 to 3 electives").
3. **Given** a Student selecting elective courses, **When** they select fewer than minElectives or more than maxElectives (as configured on ProgramDiscipline), **Then** the system shows a validation error (e.g., "You must select between 2 and 3 elective courses").
4. **Given** a Student on the application form, **When** they select a preference order (e.g., 1st choice), **Then** the system validates that no other application for a different window in the same program+session already has preference order = 1.
5. **Given** a Student with incomplete profile (missing required fields: CNIC, contact, dob, gender), **When** they try to submit, **Then** the system shows "Please complete your profile before applying" with a link to edit their profile.
6. **Given** a Student with no AcademicRecords, **When** they try to submit an application, **Then** the system requires them to add at least one academic record (previous education) before submission.
7. **Given** a valid application form with valid elective selection, **When** the Student submits, **Then** an AdmissionApplication is created with status PENDING, applicationDate = now, selected courses are saved via ApplicationCourseSelection, and the student sees a confirmation with application reference ID and course list.
8. **Given** a submitted application, **When** the Student returns to their dashboard, **Then** they see their application(s) under "My Applications" with status, preference order, applied program/discipline, selected courses, and submission date.
9. **Given** a Student who has already applied to an admission window, **When** they try to apply again to the same window with a **different** set of elective courses, **Then** the system allows the new application (consuming the next available preference order slot). **However**, if the Student selects the **exact same** elective combination as an existing application for that window, **Then** the system rejects with "Already applied for this Combination."
9a. **Given** a Student who has used all available preference slots (maxApplicationsPerStudent, default 3) for a program+session, **When** they try to apply to any window in that program+session, **Then** the system rejects with "Maximum applications (3) reached for this program."
9b. **Given** a Student viewing an open admission window card they have already applied to, **Then** the card shows a summary of their existing application(s) including selected electives for each, and an "Apply Again with Different Electives" button if preference slots remain.
10. **Given** a submitted application, **When** the Student tries to edit or withdraw it, **Then** the system does NOT allow changes — application is locked after submission. Message: "Applications cannot be modified after submission. Contact administration for assistance."

---

### User Story 5 — Admin/Staff Views & Tracks Applications (Priority: P1)

Admin/Staff can view a dashboard of admission application statistics and a filterable list of all applications. The dashboard shows aggregated stats per Program → Discipline → CourseCombination (the unique set of elective courses selected). Admin can drill down from stats to filtered application lists. The application list groups a student's multiple discipline choices (up to 3 per program session) into a single row, with nested choice details — counts (total, pending) reflect unique applicants, not individual choice rows.

**Why this priority**: Admin must be able to see and manage the applications that students have submitted, understand demand patterns per elective combination, and plan accordingly.

**Independent Test**: Can be tested by creating multiple applications with different elective combinations and logging in as Admin to verify dashboard stats, grouped list view, and filtering.

**Acceptance Scenarios**:

1. **Given** an Admin on the Online Admission Applications dashboard, **When** they view the overview, **Then** they see aggregated stats: total applicants (unique students), pending, approved, rejected — broken down by Program → Discipline → CourseCombination (unique elective set). Counts reflect unique students, not individual application rows.
2. **Given** an Admin viewing the dashboard, **When** they drill down into a specific Program → Discipline, **Then** they see a breakdown of applications grouped by CourseCombination (e.g., "Economics + Statistics": 15 apps, "Psychology + Sociology": 22 apps) with status counts per group.
3. **Given** an Admin on the applications list page, **When** they filter by Program → Discipline → CourseCombination, **Then** only applications matching that specific elective combination are shown.
4. **Given** an Admin, **When** they filter by admission window (Program + Discipline + Session), **Then** the list shows one row per student (grouped by studentId + sessionId) with their choices nested. The underlying data remains separate `AdmissionApplication` rows — grouping is query-level only (no schema change).
5. **Given** an Admin, **When** they filter by status (PENDING/APPROVED/REJECTED), **Then** the list updates accordingly.
6. **Given** an Admin viewing applications for a specific window, **When** they see the summary bar, **Then** it shows: Total Applicants (unique students), Pending, Approved, Rejected, Available Seats (maxSeats - approved count).
7. **Given** an Admin, **When** they search by student name or CNIC, **Then** matching applicants are shown across all windows as grouped rows.
8. **Given** an Admin viewing a specific window's applications, **When** they sort by marks obtained (from AcademicRecord), **Then** applicants are ordered by merit (highest marks first) within the window.
9. **Given** an Admin, **When** they click on an individual applicant row, **Then** they see full detail with the "All Applications by Student" card displayed at the top, showing: all choices across windows with radio buttons for each choice, Approve and Reject buttons within this card, student profile, academic records, selected courses (compulsory + electives), documents, and status history (chronological list of all status changes with timestamps, who made the change, and remarks — sourced from ApplicationStatusHistory).
10. **Given** an Admin viewing a student's application detail, **When** one of the student's choices has been APPROVED, **Then** the other choices do NOT appear in the admin pending list. The approved choice is highlighted and other choices show as "Superseded" (derived label). Any change of choice is only made by Admin after receiving a manual request from the applicant.

---

### User Story 5A — Admin/Staff Enters Manual Admission Application (Priority: P1)

Admin/Staff can enter admission applications on behalf of walk-in students who submitted paper forms. The same profile and application UI is reused. Admin creates the Student profile (personal, contact, parent/guardian, academic records) and submits the application — all without creating a User/auth account. Manual applications are marked with source = MANUAL to distinguish from online submissions.

**Why this priority**: Colleges often accept paper forms alongside online applications. Without manual entry, Admin would need a separate process or students would be forced to apply online only.

**Independent Test**: Can be tested by Admin navigating to manual entry, filling the student profile tabs, selecting an admission window, choosing electives, submitting, and verifying the application appears in the list with source = MANUAL.

**Acceptance Scenarios**:

1. **Given** an Admin/Staff on the admission management page, **When** they click "Add Manual Application", **Then** they see the same tabbed profile form (Personal, Contact, Parent/Guardian, Academic Records) followed by the application form (window selection, preference, course selection).
2. **Given** an Admin filling the manual entry form, **When** they complete all required profile fields (dob, gender, CNIC, contact, guardianName, guardianContact) and at least one AcademicRecord, **Then** they can proceed to the application section.
3. **Given** an Admin on the application section, **When** they select an admission window and elective courses (within min/max limits), **Then** the same validation rules apply as online applications (elective count, preference uniqueness, duplicate check by CNIC).
4. **Given** an Admin submitting a manual application, **When** the form is valid, **Then** a Student record is created (without userId — no auth account), an AdmissionApplication is created with source = MANUAL and status = PENDING, and ApplicationCourseSelection records are saved.
5. **Given** a manual Student record (no userId), **When** that person registers online with the same CNIC, **Then** the system detects the existing manual profile during registration and prompts "We found an existing profile with this CNIC. Request to link?" The user confirms, a ProfileClaimRequest is created (status = PENDING), and no new Student record is created — the User account exists but has no Student record until the claim is resolved.
6. **Given** a pending ProfileClaimRequest, **When** Admin reviews and approves it, **Then** the manual Student profile's `userId` is set to the new User's id, linking the profile (with all applications and academic records) to the User account.
7. **Given** a pending ProfileClaimRequest, **When** Admin rejects it, **Then** the manual Student profile remains unlinked (userId = null). A new Student record is created for the online User with null CNIC (they must enter a different CNIC or contact Admin).
8. **Given** an Admin viewing the application list, **When** they see a manually entered application, **Then** it shows source = "Manual" in the Source column to distinguish from online applications.
9. **Given** an Admin, **When** they try to create a manual application with a CNIC that already exists, **Then** the system warns "A student with this CNIC already exists" and offers to use the existing profile or view their applications.

---

### User Story 6 — Admin/Staff Processes Applications (Single & Bulk) (Priority: P1)

Admin/Staff can approve or reject individual applications, or perform bulk status changes on filtered sets of applications. Bulk operations require a specific admission window to be selected first. The application list within a window is sorted by obtainedMarks (merit order). Bulk approve/reject follow preference-aware selection rules to handle multi-choice applicants correctly.

**Why this priority**: Without processing, applications remain in PENDING state forever. This completes the admission workflow.

**Independent Test**: Can be tested by approving/rejecting applications, verifying bulk operations follow preference rules, and confirming status cascading for multi-choice applicants.

**Acceptance Scenarios**:

1. **Given** an Admin viewing a PENDING application, **When** they click "Approve", **Then** the application status changes to APPROVED, decisionDate is set to now, the change is logged via ApplicationStatusHistory, and all other PENDING choices by the same student in the same session are hidden from the admin pending list (displayed as "Superseded" in the student's detail view).
2. **Given** an Admin viewing a PENDING application, **When** they click "Reject" and enter a remark, **Then** the application status changes to REJECTED with the remark saved and communicated to the applicant on the student portal.
3. **Given** an Admin on the applications list page, **When** no specific admission window is selected, **Then** "Bulk Approve" and "Bulk Reject" buttons are visible but disabled with tooltip "Select a specific window to enable."
4. **Given** an Admin who has selected a specific admission window, **When** the application list loads, **Then** rows are sorted by merit percentage (highest `marksObtained / totalMarks` from the student's best AcademicRecord, descending) within that window, default status filter is PENDING, and "Bulk Approve" and "Bulk Reject" buttons are enabled.
5. **Given** an Admin clicking "Bulk Approve" for a selected window, **When** the system auto-selects applications, **Then** only applications with `preferenceOrder = 1` for that window are auto-selected (checked). Applications with preferenceOrder 2 or 3 are deselected. Admin sees a confirmation dialog: "N applications with 1st-choice preference will be approved. M applicants with 2nd/3rd choice preference are excluded and must be handled individually. Proceed?" Status changes to APPROVED for all selected upon confirmation.
6. **Given** an Admin clicking "Bulk Reject" for a selected window, **When** the system auto-selects applications, **Then** only applications with `preferenceOrder = 1` are auto-selected. If a student's 1st choice is already REJECTED (in another window), their 2nd choice application for this window is selected instead. Admin enters a single shared remark in the rejection dialog, applied to all selected applications. Status changes to REJECTED for all selected upon confirmation. The remark is saved and visible to the applicant on the student portal.
7. **Given** a student with one choice APPROVED, **When** Admin views the pending list for any window, **Then** the student's other PENDING choices do NOT appear in the pending list. Those choices show as "Superseded" (derived label, not stored in DB) only in the student's detail view. Any change of choice requires Admin action after a manual request from the applicant.
8. **Given** a student whose ALL choices (up to 3) are REJECTED, **When** Admin views the student's grouped row, **Then** the student-level status shows as "Rejected" (derived — all individual applications have status REJECTED).
9. **Given** an Admin, **When** they try to approve more applications than available seats (maxSeats), **Then** the system warns "This will exceed the seat limit by N. Proceed anyway?" and allows override with confirmation.
10. **Given** an Admin, **When** they try to change the status of an already APPROVED/REJECTED application, **Then** the system allows it with a confirmation dialog "This application has already been processed. Change status?"

---

### User Story 7 — Merit List Generation (Priority: P2)

After closing an admission window, Admin can generate a merit list that ranks applicants by their previous academic performance (marks from AcademicRecord). The merit list serves as a decision-support tool — Admin can approve top N candidates based on seats, or manually override.

**Why this priority**: P2 because manual approval (US6) works without it, but merit lists dramatically speed up bulk decisions for large applicant pools.

**Independent Test**: Can be tested by closing a window with multiple applications and generating the merit list.

**Acceptance Scenarios**:

1. **Given** an Admin viewing a CLOSED admission window, **When** they click "Generate Merit List", **Then** the system ranks all PENDING applications by `AcademicRecord.marksObtained` (descending) for the most recent/relevant degree.
2. **Given** a generated merit list, **When** the Admin views it, **Then** they see: Rank, Student Name, CNIC, Marks Obtained, Total Marks, Percentage, Preference Order, Current Status.
3. **Given** a merit list with maxSeats = 60, **When** the Admin clicks "Approve Top 60", **Then** the top 60 PENDING applications are approved and the rest remain PENDING (not auto-rejected — Admin decides separately).
4. **Given** a merit list, **When** the Admin manually overrides a rank (e.g., approves #65, skips #58), **Then** the system allows it without restriction — the merit list is advisory, not binding.
5. **Given** two applicants with identical marks, **When** the merit list is generated, **Then** they share the same rank and are ordered by applicationDate (earlier application first).
6. **Given** an applicant with no AcademicRecord, **When** the merit list is generated, **Then** they appear at the bottom with "N/A" marks.
7. **Given** a merit list containing both online and manual applications, **When** the list is generated, **Then** all applications are ranked identically by marks — source (ONLINE/MANUAL) does not affect ranking. The Source column is shown for reference.

---

### User Story 8 — Student Receives Application Outcome (Priority: P2)

A Student whose application has been processed can see the outcome on their dashboard. The Student's lifecycle status is NOT automatically changed — enrollment is a separate manual step by Admin.

**Why this priority**: P2 because students can technically check status without this (Admin can inform them), but self-service status checking is essential for a good user experience.

**Independent Test**: Can be tested by processing an application and logging in as the student to see the updated status.

**Acceptance Scenarios**:

1. **Given** a Student whose application was APPROVED, **When** they visit their dashboard, **Then** they see the application status as "Approved" with the decision date and any remarks.
2. **Given** a Student whose application was REJECTED, **When** they visit their dashboard, **Then** they see "Rejected" with the decision date, remarks, and a message "Contact administration for further information."
3. **Given** a Student with multiple applications (different windows), **When** they visit their dashboard, **Then** they see ALL their applications. The approved choice is highlighted. Other choices display a "Superseded" label (derived, not a DB status) to indicate they are no longer active. All choices remain visible for full transparency.
4. **Given** a Student whose application was APPROVED, **When** they check their Student status, **Then** it remains APPLICANT. (Enrollment is a separate process handled by Admin.)
5. **Given** a Student with an approved application, **When** they view their dashboard, **Then** they see instructions: "Your application has been approved. Please visit the administration office for enrollment."
6. **Given** a Student whose ALL applications are REJECTED, **When** they visit their dashboard, **Then** they see each rejected application with its decision date and rejection remarks as entered by Admin.

---

### Edge Cases

- What happens when an admission window expires (endDate passes) but Admin hasn't closed it? → Students cannot apply (filtered by startDate <= now AND endDate >= now), but the window status remains OPEN. Admin should manually close it. The system shows a warning to Admin: "This window's end date has passed. Consider closing it."
- What happens when Admin deletes a Program/Discipline that has admission windows? → Blocked by `onDelete: Restrict`. Admin must close/cancel windows first.
- What happens when a Student's profile data changes after application submission? → Application retains the data as it was at submission time (documents field). Profile changes don't affect submitted applications.
- What happens when two students have identical CNIC? → Student.cnic has a `@unique` constraint. The second registration will fail with a duplicate error.
- What happens when maxSeats is null (unlimited)? → No seat limit is enforced. The seat counter shows "Unlimited."
- What happens when a Student applies to 3 disciplines in HSSC and then an Admin increases Program.maxApplicationsPerStudent to 5? → The student can now apply to 2 more disciplines in that program.
- What happens when an Admin cancels a window that has APPROVED applications? → System warns "This window has N approved applications. Cancelling will reject all pending applications. Approved applications will NOT be affected." Only PENDING are auto-rejected.
- What happens when a Student who already has ENROLLED status tries to apply to a new admission window? → The system allows it — an enrolled student might apply for a higher program (e.g., HSSC-complete student applying for ADP). The new application is separate from their current enrollment.
- What happens when the same student applies to windows in different sessions? → Allowed. Each window belongs to a specific session. The `@@unique([studentId, admissionWindowId])` constraint is per-window, not per-session.
- What happens when a bulk operation partially fails (e.g., 50 approvals but one has a database error)? → The entire operation is wrapped in a transaction — all succeed or all fail. Admin is notified of the error.
- What happens when two Admins perform bulk operations on the same window simultaneously? → Each bulk operation runs in a transaction. Applications whose status changed since page load are skipped (not failed). The system reports: "N applications processed, M skipped (already processed by another admin)." No distributed locking required.
- What happens when Admin deactivates a Course that is already selected in submitted applications? → Existing ApplicationCourseSelection records are unaffected (historical snapshot). The course is no longer available for new applications.
- What happens when Admin changes minElectives/maxElectives on ProgramDiscipline after applications are submitted? → Existing applications are unaffected (validated at submission time). New applications must comply with the updated limits.
- What happens when a discipline has no elective courses linked? → If minElectives > 0 on ProgramDiscipline, no student can apply (validation blocks submission). Admin should either add elective courses or set minElectives = 0.
- What happens when a Student's status changes from APPLICANT to ENROLLED while they are editing their profile? → The save operation checks status at write time — if status has changed, the save fails with "Your profile has been locked. Contact administration."
- What happens when Admin edits a locked Student's profile while the Student is viewing it? → The Student sees read-only data; their next page load reflects Admin's changes.
- What happens when a manual student's claim request is pending and Admin processes their application? → Application processing proceeds normally regardless of claim status — the claim flow only affects profile linking, not application status.
- What happens when two online users try to claim the same manual profile? → Only one ProfileClaimRequest can be PENDING per targetStudentId. The second user sees "A claim request is already pending for this profile."
- What happens when Admin bulk approves a window and some students listed that discipline as 2nd/3rd choice? → Those applications are deselected (not auto-selected). Only preferenceOrder = 1 applications are checked. Admin handles 2nd/3rd choice applicants individually.
- What happens when a student's 1st choice is approved in one window and they have a pending 2nd choice in another? → The 2nd choice is hidden from the admin pending list and shows as "Superseded" in the student's detail view. Admin can manually change the choice only after receiving a request from the applicant.
- What happens when Admin reverses an approval (APPROVED → REJECTED) for a student who had other choices marked as "Superseded"? → The other choices return to the pending list since no active approval exists anymore. "Superseded" is derived at query time, so this is automatic.
- What happens when all 3 of a student's choices are rejected? → The student-level derived status becomes "Rejected." Each individual application retains its REJECTED status with its own remarks. The student sees all 3 choices on their portal with rejection remarks.
- What happens when a User whose claim is pending tries to apply for admission? → They cannot apply — they have no Student record yet. The system shows "Your profile claim is pending Admin review. You cannot apply until it is resolved."

## Requirements _(mandatory)_

### Functional Requirements

**Lookup Data Management (Admin)**

- **FR-001**: System MUST allow Admin to create, update, and deactivate Programs with fields: name, code, academicType, durationYears, totalLevels, maxApplicationsPerStudent (default: 3).
- **FR-002**: System MUST auto-generate ProgramLevel records (I, II, III...) when a Program is created, based on `totalLevels`. Repeater levels are created on demand.
- **FR-003**: System MUST allow Admin to create, update, and deactivate Disciplines with fields: name, code.
- **FR-004**: System MUST allow Admin to link/unlink Disciplines to Programs via ProgramDiscipline, with configurable minElectives and maxElectives per link (e.g., ICS under HSSC: min 2, max 3 electives).
- **FR-005**: System MUST allow Admin to create, update, and deactivate Sections scoped to ProgramLevel + Discipline.
- **FR-006**: System MUST allow Admin to create and manage Academic Sessions with fields: name, startDate, endDate, isActive.
- **FR-007**: System MUST allow Admin to create, update, and deactivate Courses with fields: name, code (unique), programId, programLevelId, creditHours, isCompulsory, isActive. The `isCompulsory` flag is global — a course is compulsory or elective regardless of discipline.
- **FR-008**: System MUST allow Admin to link a Course to one or more Disciplines via CourseDiscipline (many-to-many). A course can appear in multiple disciplines (e.g., "Statistics" in both ICS and Pre-Med).
- **FR-009**: System MUST display discipline-specific course lists — when browsing a discipline, only courses linked to that discipline via CourseDiscipline are shown, separated into compulsory and elective groups.
- **FR-010**: System MUST enforce referential integrity — prevent deletion of entities referenced by other records (Restrict behavior).

**Student Profile Management (Student)**

- **FR-010A**: System MUST provide a tabbed profile page for Students with tabs: Personal Information, Contact Details, Parent/Guardian Information, and Academic Records. Each tab saves independently and shows a completion indicator.
- **FR-010B**: System MUST require the following fields before allowing application submission: fullName, dob, gender, CNIC, contact, guardianName, guardianContact. Optional fields: contactWtp, presentAddress, avatar, lastInstitute, boardOrUniReg, guardianCNIC, guardianOccupation, guardianAddress. For online students, fullName is auto-populated from User.name on profile creation but remains editable.
- **FR-010C**: System MUST allow Students to add, edit, and delete AcademicRecord entries (degreeName, boardName, passingYear, boardRollNo, totalMarks, marksObtained, grade).
- **FR-010D**: System MUST show a profile-completion banner on the Apply Online section when required fields are missing or no AcademicRecord exists, linking to the incomplete section(s).
- **FR-010E**: System MUST enforce CNIC uniqueness (@@unique constraint) and show a clear error on duplicate.
- **FR-010F**: System MUST store parent/guardian data linked to the Student profile. Required: guardianName, guardianContact. Optional: guardianCNIC, guardianOccupation, guardianAddress.
- **FR-010G**: System MUST allow Students to edit their profile only while status = APPLICANT. Once status changes to ENROLLED or any other status, the profile becomes read-only for the Student.
- **FR-010H**: System MUST allow Admin/Staff to edit any Student's profile regardless of status.
- **FR-010I**: System MUST display a caution notice on save while status = APPLICANT: "Please ensure all information is accurate. Once your status changes, you will not be able to edit your profile."

**Admission Window Management (Admin)**

- **FR-011**: System MUST allow Admin/Staff to create admission windows for a specific Program + Discipline + Session combination.
- **FR-012**: System MUST enforce uniqueness: only one admission window per Program + Discipline + Session.
- **FR-013**: System MUST support admission window lifecycle: DRAFT → OPEN → CLOSED. CANCELLED is a terminal state reachable from DRAFT or OPEN.
- **FR-014**: System MUST record which Admin/Staff opened each window (openedById).
- **FR-015**: System MUST allow configuring maxSeats (nullable for unlimited) per admission window. maxApplicationsPerStudent (default: 3) is configured on Program, not per window.
- **FR-016**: System MUST NOT show DRAFT or CANCELLED windows to Students. OPEN windows are only visible when startDate <= today AND endDate >= today.
- **FR-017**: When a window is CANCELLED, system MUST auto-reject all PENDING applications under it with remark "Admission window cancelled."

**Student Application (Student)**

- **FR-018**: System MUST allow Students with status APPLICANT or ENROLLED to apply to OPEN admission windows where startDate <= current date AND endDate >= current date.
- **FR-019**: System MUST require complete student profile (fullName, CNIC, contact, dob, gender, guardianName, guardianContact) before allowing application submission.
- **FR-020**: System MUST require at least one AcademicRecord before allowing application submission.
- **FR-021**: System MUST allow Students to set preferenceOrder (1, 2, 3...) per application, unique per student per program session.
- **FR-022**: System MUST enforce Program.maxApplicationsPerStudent — block submission if the student has already applied to the maximum number of discipline windows for that program in the current session.
- **FR-023**: System MUST auto-include all compulsory courses for the window's discipline at the relevant program level in the application. Compulsory courses are non-removable by the student.
- **FR-024**: System MUST display available elective courses (linked to the discipline via CourseDiscipline, isCompulsory = false) and allow the student to select electives within the minElectives/maxElectives range configured on ProgramDiscipline.
- **FR-025**: System MUST validate elective selection count against ProgramDiscipline.minElectives and ProgramDiscipline.maxElectives before allowing submission.
- **FR-026**: System MUST save selected courses (compulsory + electives) via ApplicationCourseSelection records linked to the AdmissionApplication.
- **FR-027**: System MUST lock applications after submission — no edit, no withdrawal by student.
- **FR-028**: System MUST prevent duplicate applications (one per student per window, enforced by @@unique).
- **FR-029**: System MUST pre-fill application form with student profile data and display existing AcademicRecords.

**Application Management (Admin/Staff)**

- **FR-030**: System MUST provide a dashboard showing aggregated application stats per Program → Discipline → CourseCombination (unique elective set), with status counts (total applicants, pending, approved, rejected) per group. Counts reflect unique students (query-level grouping by studentId + sessionId), not individual application rows.
- **FR-030A**: System MUST allow Admin/Staff to drill down from dashboard stats into a filtered application list for any Program → Discipline → CourseCombination combination.
- **FR-031**: System MUST provide a filterable, sortable list of all applications showing one row per student (grouped by studentId + sessionId) with nested choice details. Columns: Student Name, CNIC, Program, Choices (disciplines with preference order), Status (derived, priority-based: if ANY choice is APPROVED → "Approved"; else if ANY choice is PENDING and not superseded → "Pending"; else if ALL are REJECTED → "Rejected"), Date, Marks (best percentage from AcademicRecords), Source (Online/Manual). Grouping is query-level only — underlying `AdmissionApplication` rows remain separate (no schema change).
- **FR-031A**: System MUST allow Admin/Staff to filter applications by: window, status, date range, CourseCombination (elective set), source (ONLINE/MANUAL), and search by student name/CNIC.
- **FR-031B**: System MUST allow Admin/Staff to create manual admission applications on behalf of walk-in students using the same profile + application UI.
- **FR-031C**: System MUST create a Student record without a User account (userId = null) for manual entries. The Student profile follows the same required fields as online applicants.
- **FR-031D**: System MUST mark manual applications with source = MANUAL on AdmissionApplication (online applications default to source = ONLINE).
- **FR-031E**: System MUST support CNIC-based claim flow — when a person registers online with a CNIC matching a manual Student (userId = null), the system detects the conflict during registration and prompts "Request to link this profile?" A ProfileClaimRequest record is created (claimantUserId, targetStudentId, status: PENDING/APPROVED/REJECTED, requestedAt, reviewedById, reviewedAt). No duplicate Student record is created — the User account has no Student until resolution. On Admin approval, the manual Student's userId is set to the claimant's User id. On rejection, a new Student record is created for the User with null CNIC.
- **FR-031F**: System MUST apply the same validation rules to manual applications as online ones (elective min/max, preference uniqueness, duplicate per window, CNIC uniqueness).
- **FR-032**: System MUST allow Admin/Staff to approve or reject individual applications with optional remarks. When approving, the student's other PENDING choices in the same session are hidden from the admin pending list (shown as "Superseded" in the student's detail view — derived label, not stored in DB).
- **FR-033**: System MUST show "Bulk Approve" and "Bulk Reject" buttons that are visible but disabled when no specific admission window is selected. Tooltip: "Select a specific window to enable." Default status filter is PENDING. Once a window is selected, buttons are enabled and rows are sorted by merit percentage (descending). Bulk operations are allowed on both OPEN and CLOSED windows — no window status restriction. This is consistent with individual approve/reject behavior.
- **FR-033A**: Bulk Approve MUST auto-select only applications with `preferenceOrder = 1` for the selected window. Applications with preferenceOrder 2 or 3 are deselected. A confirmation dialog MUST inform: "N applications with 1st-choice preference will be approved. M applicants with 2nd/3rd choice preference are excluded and must be handled individually. Proceed?" All selected applications change to APPROVED in a single transaction.
- **FR-033B**: Bulk Reject MUST auto-select only applications with `preferenceOrder = 1` for the selected window. If a student's 1st choice is already REJECTED (in another window), their 2nd choice for this window is selected instead. Admin enters a single shared remark in the rejection dialog, applied to all selected applications. All selected change to REJECTED in a single transaction. Remarks are saved and visible to the applicant on the student portal.
- **FR-033C**: After approval of any choice, the student's other PENDING choices MUST NOT appear in the admin pending list for any window. Those choices show as "Superseded" (derived label) only in the student's detail view. The underlying DB status remains PENDING — "Superseded" is derived at query time by checking if the student has any APPROVED application in the same session. This keeps the logic fully reversible: if Admin reverses the approval, superseded choices automatically return to the pending list. Any change of choice requires Admin action after a manual request from the applicant.
- **FR-033D**: A student is considered "Fully Rejected" (derived status) only when ALL of their choices (up to 3) in the session have status = REJECTED. This is a query-level derivation, not a stored status.
- **FR-034**: System MUST set decisionDate = now() when an application is approved or rejected.
- **FR-035**: System MUST warn when approvals exceed maxSeats but allow override with confirmation.
- **FR-036**: System MUST allow re-processing of already processed applications (status change from APPROVED→REJECTED or vice versa) with confirmation.

**Merit List (Admin/Staff)**

- **FR-037**: System MUST generate a merit list for a CLOSED admission window, ranking PENDING applicants by merit percentage (highest `marksObtained / totalMarks` ratio from the student's best AcademicRecord, descending). The same merit percentage formula is used for sorting in the admin applications list and bulk operations.
- **FR-038**: System MUST handle tie-breaking by applicationDate (earlier first).
- **FR-039**: System MUST allow Admin to "Approve Top N" from the merit list where N defaults to maxSeats.
- **FR-040**: System MUST allow manual overrides on the merit list — Admin can approve/reject individual entries regardless of rank.
- **FR-041**: Merit list MUST be advisory — it does NOT auto-approve or auto-reject. Admin triggers all status changes.

**Application Outcome (Student)**

- **FR-042**: System MUST display application status (PENDING/APPROVED/REJECTED) on the Student dashboard with decision date, remarks (including rejection remarks entered by Admin), and selected course list.
- **FR-043**: System MUST show all applications across windows for a student. The approved choice is highlighted. Other choices show a "Superseded" derived label (not a DB status) to indicate they are no longer active. All choices remain visible for transparency — none are hidden from the student.
- **FR-044**: Application approval MUST NOT auto-change Student.status or create StudentEnrollment. Enrollment is a separate manual process.

### Key Entities

- **AdmissionWindow**: Controls when and where students can apply. Attributes: programId, disciplineId, sessionId, openedById, maxSeats, startDate, endDate, status (DRAFT/OPEN/CLOSED/CANCELLED). One window per program+discipline+session combination.
- **AdmissionApplication**: A student's application to a specific window. Attributes: studentId, admissionWindowId, preferenceOrder, applicationDate, decisionDate, status (PENDING/APPROVED/REJECTED), source (ONLINE/MANUAL — new), documents, remarks. Unique per student per window. Locked after submission. Has related ApplicationCourseSelection records for chosen courses.
- **ApplicationCourseSelection**: _(New)_ Join table linking an AdmissionApplication to selected Courses. Attributes: applicationId, courseId, isCompulsory (snapshot — true for auto-included compulsory courses, false for student-selected electives). Unique per application+course.
- **ApplicationStatusHistory**: _(New)_ Append-only audit trail for admission application status changes. Attributes: applicationId, fromStatus (null for initial submission), toStatus, changedById (null for system actions like window cancellation), remarks, createdAt. One record per status change. Supports SC-010 traceability requirement.
- **Program**: Top-level degree programs (HSSC, ADP, BS). Attributes: name, code, academicType (ANNUAL/SEMESTER), durationYears, totalLevels, isActive, maxApplicationsPerStudent (Int, default: 3 — limits how many discipline windows a student can apply to per session under this program).
- **ProgramLevel**: Year/semester within a program (HSSC-I, BS-III). Auto-generated from Program.totalLevels.
- **Discipline**: Subject groups (ICS, Pre-Med, CS). Linked to Programs via ProgramDiscipline, linked to Courses via CourseDiscipline.
- **ProgramDiscipline**: Many-to-many join between Program and Discipline. Attributes: programId, disciplineId, minElectives, maxElectives. Elective limits are structural (set once, inherited by all admission windows).
- **CourseDiscipline**: _(New)_ Many-to-many join between Course and Discipline. Attributes: courseId, disciplineId. Allows a single course to appear in multiple disciplines. Unique per course+discipline.
- **Course**: Academic courses. Attributes: name, code (unique), programId, programLevelId, creditHours, isCompulsory (global — true/false regardless of discipline), isActive. Linked to disciplines via CourseDiscipline (many-to-many). Replaces old single disciplineId FK.
- **Section**: Teaching section (A, B, C) scoped to ProgramLevel + Discipline.
- **AcademicSession**: Academic year/semester (2026-2027, Fall-2026). Has active flag.
- **AcademicRecord**: Student's previous education history. Used for merit list ranking.
- **ProfileClaimRequest**: _(New)_ Tracks CNIC-based claim flow when an online registrant matches a manual Student. Attributes: claimantUserId (the registering User), targetStudentId (the manual Student), status (PENDING/APPROVED/REJECTED), requestedAt, reviewedById (Admin who resolved), reviewedAt. Unique constraint: one PENDING claim per targetStudentId. On approval, manual Student.userId is set to claimantUserId. On rejection, a new Student is created for the claimant with null CNIC.
- **Student**: Extended from auth system. userId is now nullable (String?) to support manual entries without auth accounts. parentId (String?, FK → Parent.id) links to an authenticated Parent account for dashboard access — distinct from guardian fields which store admission form data. Relevant fields: fullName (new, required), status, cnic, contact, dob, gender, boardOrUniReg, contactWtp, presentAddress, avatar, lastInstitute, parentId, guardianName (new), guardianContact (new), guardianCNIC (new), guardianOccupation (new), guardianAddress (new). Required for application: fullName, dob, gender, cnic, contact, guardianName, guardianContact. Relations: user (optional), parent (optional, via parentId → Parent.id), enrollments, admissionApplications, academicRecords.

## Clarifications

### Session 2026-03-20

- Q: Where should Student profile management live in this spec? → A: New User Story "US3A — Student Completes Profile" inserted between US3 and US4.
- Q: Should parent/guardian information be part of the Student profile requirement for application? → A: Yes — add a Parent/Guardian section with required fields (name, contact) and optional fields (CNIC, occupation, address).
- Q: Where should parent/guardian data be stored in the schema? → A: Add guardian fields (guardianName, guardianContact, guardianCNIC, guardianOccupation, guardianAddress) directly to the Student model.
- Q: Should the profile page use a single form or tabbed/stepped sections? → A: Tabbed sections — one tab per category (Personal, Contact, Parent/Guardian, Academic Records), each saves independently.
- Q: Can a Student edit their profile after submitting an application? → A: Yes, always editable while status = APPLICANT. Once status changes to ENROLLED or any other status, the profile is locked and only Admin/Staff can update it. Students should be alerted to enter data carefully.

### Session 2026-03-20 (b)

- Q: What does "CourseCombination" mean for filtering and stats? → A: The unique set of elective courses a student selected (e.g., "Economics + Statistics"). Used to group students by elective path for demand analysis and section planning.
- Q: For manual admission, should Admin create both Student profile and application? → A: Yes, Admin creates Student profile (personal, contact, guardian, academic records) + application in one flow — without creating a User/auth account. Manual students have no login credentials.
- Q: Should merit list and bulk processing treat manual and online applications identically? → A: Yes, identical treatment for merit/processing (ranked by marks regardless of source). Source (ONLINE/MANUAL) available as an optional filter for auditing.
- Q: What happens when a manual student registers online (CNIC claim flow)? → A: Auto-link with confirmation from student + Admin approval. During registration, student sees "We found an existing profile with this CNIC." and requests linking. Admin reviews and approves/rejects the claim before the merge happens.
- Q: Where does the student's display name come from for both online and manual students? → A: Add `fullName` (required) to Student model. Populated from User.name for online students, entered by Admin for manual students. Used as the display name everywhere.

### Session 2026-03-28

- Q: Which AcademicRecord is used for merit sorting when a student has multiple records? → A: Highest percentage — use the AcademicRecord with the best `marksObtained / totalMarks` ratio regardless of which degree. Same formula used for admin list sorting, bulk operations, and merit list generation.
- Q: What is the derived student-level status for the grouped admin row when choices have mixed states? → A: Priority-based derivation: if ANY choice is APPROVED → "Approved"; else if ANY choice is PENDING (not superseded) → "Pending"; else if ALL are REJECTED → "Rejected."
- Q: Should superseded applications have their DB status changed? → A: No. DB status stays PENDING. "Superseded" is derived at query time by checking if the student has any APPROVED application in the same session. Fully reversible if Admin reverses the approval.
- Q: Can bulk operations run on OPEN windows or only CLOSED? → A: Both OPEN and CLOSED. No window status restriction for bulk approve/reject. Consistent with individual approve/reject behavior.
- Q: How should concurrent bulk operations by two Admins on the same window be handled? → A: Skip already-processed. Each bulk operation runs in a transaction. Applications whose status changed since page load are skipped. Reports: "N processed, M skipped (already processed by another admin)."

### Session 2026-03-27

- Q: Should application grouping (student's multiple discipline choices as one row) be a new DB entity or query-level? → A: Query-level grouping (GROUP BY studentId + sessionId). No schema change. UI shows one row per student with nested choice details; underlying AdmissionApplication rows remain separate.
- Q: When does REJECTED status get set — bulk reject keeps PENDING or sets REJECTED? → A: Bulk reject sets individual application status to REJECTED immediately. "Student fully rejected" is a derived state (all choices = REJECTED). Consistent with existing ApplicationStatus enum semantics.
- Q: Bulk Approve "1st choice only" — what does this mean? → A: Auto-select only applications with preferenceOrder = 1 for the selected window. Applications with preferenceOrder 2 or 3 are deselected. Admin handles those individually after 1st choices are resolved.
- Q: Bulk reject remarks — single shared or per-student? → A: Single shared remark entered once in the bulk reject confirmation dialog, applied to all selected applications. Admin can reject individually with custom remarks for special cases.
- Q: After approval of one choice, what does the student see for their other choices? → A: Student sees all their applications on the dashboard. Approved choice is highlighted. Other choices show "Superseded" (derived label, not stored in DB). Full transparency without confusion.

### Session 2026-03-20 (c)

- Q: CNIC @unique constraint conflicts with claim flow — how can a manual Student and online registrant share the same CNIC? → A: No duplicate Student is created. During registration, if CNIC matches a manual Student (userId = null), a ProfileClaimRequest is created. The User has no Student record until resolved. On approval, manual Student.userId is set. On rejection, new Student with null CNIC is created. CNIC uniqueness preserved at all times.
- Q: Should students see admission windows before the startDate? → A: No. Windows visible only when startDate <= today AND endDate >= today AND status = OPEN. Admin uses DRAFT status to prepare windows before the application period.
- Q: maxApplicationsPerStudent is per-window but enforced per-program — conflicting values possible across windows? → A: Move maxApplicationsPerStudent from AdmissionWindow to Program level. Single value per program (default: 3), enforced across all windows for that program per session.
- Q: Student.parentId exists in schema with no @relation to Parent — how should Parent-Student linking work? → A: Fix the relation: Student.parentId → Parent.id (one parent, many students). This links authenticated Parent accounts to their children for dashboard access. Guardian fields on Student remain separate — they store admission form data and do not reference the Parent model.
- Q: Student.applicationDate is redundant with AdmissionApplication.applicationDate — keep or remove? → A: Remove it. AdmissionApplication records are the authoritative source. Query earliest application date when needed.

### Session 2026-03-19

- Q: Should Admin's Course management (CRUD for courses per discipline) be included in this spec? → A: Yes, include in US1 as lookup data. A course can belong to one or more disciplines (many-to-many via CourseDiscipline).
- Q: Can a course's compulsory/elective status differ per discipline? → A: No. `isCompulsory` stays global on the Course model — a course is compulsory or elective everywhere.
- Q: Should students select specific elective courses during application, or is course selection post-enrollment? → A: During application. Each application (per discipline preference) includes the student's elective course selections. Different preferences can have different discipline-specific elective choices.
- Q: Should compulsory courses be auto-included, and is there a min/max limit on elective selection? → A: Yes, compulsory courses are auto-included (non-removable). Admin configures min/max elective count per discipline.
- Q: Where should min/max elective limits be configured? → A: On ProgramDiscipline (set once per program+discipline combo, inherited by all admission windows).

## Success Criteria _(mandatory)_

### Measurable Outcomes

- **SC-001**: Admin can set up a complete admission cycle (Program + Discipline + Session + Window) in under 5 minutes.
- **SC-002**: Student can discover open admissions and submit an application in under 3 minutes.
- **SC-003**: Admin can process (approve/reject) a single application in under 10 seconds.
- **SC-004**: Admin can bulk process 100 applications in under 30 seconds.
- **SC-005**: Merit list generation for 500 applicants completes in under 5 seconds.
- **SC-006**: Student can view their application status within 2 seconds of page load.
- **SC-007**: System correctly enforces Program.maxApplicationsPerStudent with 100% accuracy.
- **SC-008**: System correctly enforces one-application-per-window-per-student with 100% accuracy.
- **SC-009**: All bulk operations are atomic — partial failures result in complete rollback.
- **SC-010**: Application data is never lost — all status changes are tracked with timestamps via `ApplicationStatusHistory` records (append-only audit trail with fromStatus, toStatus, changedBy, remarks, createdAt).
- **SC-011**: System correctly enforces elective min/max limits per ProgramDiscipline with 100% accuracy.
- **SC-012**: Students see only discipline-specific courses (via CourseDiscipline) — no cross-discipline course leakage.
- **SC-013**: Student can complete their full profile (personal, contact, parent/guardian, academic records) in under 10 minutes.
- **SC-014**: Profile lock enforcement is 100% accurate — no Student with status ≠ APPLICANT can modify their own profile data.

## Assumptions

- The role-based authentication system (spec 001) is fully implemented with Admin, Staff, and Student roles functional.
- Admin has already seeded at least one Program, Discipline, and Session before opening admission windows.
- Students register via the auth system and start with `status = APPLICANT`.
- No payment/fee is required for the application process.
- Email/SMS notifications for application outcomes are out of scope for this spec (can be added later).
- The system is used by approximately 2000 students and 10-20 Admin/Staff users.
- Application documents are stored as text references (URLs or file paths) in the `documents` field, not as file uploads.

## Out of Scope

- Automatic enrollment upon approval (enrollment is a separate manual process).
- Application editing or withdrawal by students after submission.
- Application fee payment or tracking.
- Email/SMS notification of application outcomes.
- Document/file upload during application (documents field stores text references).
- Student re-application after rejection (can be added in a future spec).
- Cross-session application limit enforcement (maxApplicationsPerStudent is per-window's program in current session only).
- Detailed merit formula (weighted averages, extra-curricular points, quota/reservation) — current version uses raw marks only.
- Print/export of merit list or application forms (can be added later).
- Enrollment management (creating StudentEnrollment, assigning sections/roll numbers) — this will be a separate spec.

## Non-Goals

- This feature does NOT replace the Admin's ability to manually create students with ADMITTED status (from spec 001 FR-037).
- This feature does NOT change the Student lifecycle model — it only creates/updates AdmissionApplication records. Student.status changes are managed separately by Admin.
- This feature introduces four new database models (CourseDiscipline, ApplicationCourseSelection, ProfileClaimRequest, ApplicationStatusHistory), adds fields to ProgramDiscipline (minElectives, maxElectives), adds maxApplicationsPerStudent to Program (moved from AdmissionWindow), fixes Student.parentId → Parent.id relation (missing in schema), removes Student.applicationDate (redundant with AdmissionApplication.applicationDate), adds guardian fields to Student (guardianName, guardianContact, guardianCNIC, guardianOccupation, guardianAddress), makes Student.userId nullable (for manual entries), adds fullName (required) to Student, adds source field (ONLINE/MANUAL) to AdmissionApplication, and adds ApplicationSource enum. It replaces Course.disciplineId (single FK) with the CourseDiscipline many-to-many join. All other models use the existing schema as designed.
