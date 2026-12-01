# Feature Specification: Academic Setup

**Feature Branch**: `004-academic-setup`
**Created**: 2026-11-29
**Status**: Draft
**Input**: User description: "Admin/Staff screens to turn approved admissions into enrolled, sectioned, timetabled classes: (0) enrollment confirmation, (1) bulk sectioning by elective combination with configurable, permanent roll numbers (default YY + DISCIPLINE CODE + SERIAL), (2) Admin-only faculty course-section assignment with combined classes, (3) customizable periods and rooms with a timetable that tracks clashes. ADMIN does everything; STAFF does 0, 1 and 3; only ADMIN does 2. Unblocks the paused 003-attendance feature."

## Context

Admission (feature 002) ends with an approved application. There is no step that turns that application into an enrolled student in a section with a roll number, a teacher for each course, and a weekly timetable. Attendance (feature 003, paused) cannot start until this exists. This feature delivers it as four slices that can each ship on their own, in this order: Enrollment → Sectioning & Roll Numbers → Faculty Assignment → Timetable.

## Clarifications

### Session 2026-11-29

- Q: What happens to the roll number when a student changes discipline? → A: Admin/Staff choose per student: keep the existing roll number, or issue a new one, which takes the next serial at the end of the new discipline's series. The old number is retired. Moving to another section in the same discipline never changes the roll number. (Replaces the earlier "always keep" answer.)
- Q: Do sections have a capacity? → A: No fixed capacity. Admin/Staff decide each section's size by selecting which students, or how many, go into it. One elective combination may be split across several sections, and the roll-number serial continues across them.
- Q: What happens to students who don't get a section or roll number in a cycle? → A: They are marked with a remark giving the reason, stay in a pending list, and are assigned in a later cycle, in bulk or individually.
- Q: How customizable is the room register? → A: Admin/Staff create, update and deactivate rooms with building/block, floor, type (classroom, lab, hall and other types they define) and capacity. Rooms must exist before they can be used in the timetable.
- Q: Can timetable entries be changed after saving? → A: Yes. Entries are stored records that Admin/Staff can create, edit, move and delete at any time (e.g. when a teacher asks for a change). Every change is clash-checked and audited.
- Q: When do approved electives become the student's registered courses? → A: Approval fixes the electives (Admin/Staff can adjust them while approving), and the student sees the approved combination on the portal. A separate "confirm enrollment" step then creates the enrollment and copies those approved electives into registered courses.
- Q: Should student promotion be built in this branch? → A: No. It will be a separate feature, `005-promotion`: individual or bulk promotion to the next level, keeping the roll number, section and all history (attendance, exams, fees) the same and traceable. This feature must not block that: roll numbers carry forward (FR-027), and each session's enrollment stays on record.
- Q: How do morning and evening sections of the same level get different period times? → A: Admin/Staff define shifts (e.g. Morning, Evening), each linked to a period set. Each section is given a shift, and the program's default shift applies otherwise.
- Q: Do timetable edits go live immediately or after publishing? → A: The timetable is published per section. Teachers and students see only published entries. Later edits stay as unpublished changes until Admin/Staff publish again, and publishing is blocked while hard clashes remain.
- Q: Which admission year does a reissued roll number use after a discipline change? → A: The student's original admission year. E.g. 25ICS014 moving to Pre-Medical in 2026 gets the next serial at the end of the 25PREMED series.
- Q: Post-tasks analysis fixes (defaults applied, 2026-11-29) → A: Every timetable entry needs a room when saved. A default shift per program is recommended, not mandatory (the "No shift" message covers its absence). Printing a view (including save-as-PDF) satisfies export. Roll-number retirement on withdrawal belongs to the withdrawal feature (005). Enrollment registers the discipline's current compulsory courses for the level plus the approved electives. Reversal is also blocked once attendance or results exist.
- Q: Final consistency check (defaults applied without asking) → A: Enrollment targets the admission window's session (FR-010, FR-012); locking only fixes who is numbered in the first roll-number run (FR-024); changing electives within a discipline is allowed (FR-033); a discipline change mid-session moves the student to the new discipline's unsectioned list; combined classes may span disciplines within one level (FR-043); simultaneous roll-number runs can never issue the same serial; elective or discipline changes trigger clash re-checks (FR-059).

### Session 2026-12-01

- Q: How is a timetable laid out at this college? → A: Period-wise, not day-wise. A theory course is taught to a section in the same period, by the same teacher, in the same room or lab, on every working day of the week, so a teacher can never be in two of their sections in the same period. Grids show periods as columns and no day names; day names appear only for placements that do not run every day (mainly practicals). (Replaces the earlier "grid of days against periods".)
- Q: How are practicals handled? → A: A practical is a separate course (e.g. "Physics Practical") with its own teacher assignment and its own weekly target (usually 1–2 periods). It is placed in a period on the specific days chosen. No schema change is needed.
- Q: What does a student see in "My timetable"? → A: Their own section's whole timetable: compulsory courses, every elective taught to the section and practicals. A student never sees another section's timetable. (Replaces "only the electives they are registered for".)
- Q: Where do the period, room and timetable screens live? → A: Under a new admin "Schedule" menu at `/dashboard/admin/schedule/...` with its own tabs (Periods & shifts, Rooms, Timetable), no longer under Academic Setup. Admin and Staff can use it.
- Q: In the master grid, what does Save and Publish cover? → A: Save stores every change in the grid (all sections of the level and shift) at once and is refused as a whole if any hard clash remains. Publish offers "Publish all" and a per-section option; only sections with unpublished changes are published, and publishing is still refused for a section that has clashes.
- Q: In a teacher's load view, how many rows does a section get when the teacher teaches it two courses (e.g. Physics and Physics Practical)? → A: One row per section. Each course appears in its own period cell(s), and the periods/week column shows a figure for each course and the section total (e.g. "Physics 6 + Physics Practical 2 = 8"). A combined class is its own row listing its sections.

## User Scenarios & Testing _(mandatory)_

### User Story 1 - Confirm enrollment of approved applicants (Priority: P1)

An Admin or Staff member opens a list of applicants whose application is approved. Each application belongs to an admission window, and the window belongs to an academic session, which may be the next session rather than the current one. They filter by program, level and discipline, tick one or many applicants and confirm enrollment. Each confirmed student becomes Enrolled for that session in the program level and discipline they were approved for, and is registered for the compulsory courses plus the electives chosen on the application and combination approved by the Admin or Staff.

**Why this priority**: Everything else (sections, roll numbers, teachers, timetable, attendance) needs enrolled students. Today no screen produces them.

**Independent Test**: Approve two applications, confirm enrollment for both in bulk, then check that both students show as Enrolled with the right program level, discipline and course list, and that the student dashboard shows the enrolled state.

**Acceptance Scenarios**:

1. **Given** an approved application for HSSC-I, ICS with electives Physics + Computer Science, **When** Staff confirms enrollment, **Then** the student is Enrolled in HSSC-I / ICS for the admission window's session, registered for all compulsory HSSC-I ICS courses plus Physics and Computer Science, and has no section or roll number yet.
2. **Given** 40 approved applicants selected, **When** Admin confirms in bulk, **Then** all 40 are enrolled, or if any fail the user sees which ones and why, and the rest still succeed.
3. **Given** a student already enrolled for that session, **When** someone tries to enroll them again, **Then** the system refuses and says they are already enrolled.
4. **Given** a student with more than one approved application (different preferences), **When** Staff opens that student, **Then** Staff must choose which approved application to enroll from, and only one enrollment is created.
5. **Given** an approved application in a window for session 2027-28 while 2026-27 is the active session, **When** Staff confirms enrollment, **Then** the enrollment is created for 2027-28, not the active session.

---

### User Story 2 - Bulk sectioning by elective combination (Priority: P1)

An Admin or Staff member picks a session, program level and discipline. The screen lists enrolled students who have no section yet, grouped by elective combination with a count for each group. Sections have no fixed capacity; the user decides how big each section is. They select students in one of three ways: a whole elective combination, the first N students of a combination in a chosen order (merit or alphabetical), or by ticking individual students. They assign the selection to a section, either an existing one or a new one created on the spot with a unique name. A large combination can be split across several sections this way. Students who can't be placed in this cycle are given a remark with the reason and stay on a pending list for a later cycle. The user can move students between sections, and finally locks the sectioning.

**Why this priority**: Sections are how classes, teachers, timetables and attendance are organised. Without them, slices 2 and 3 have nothing to work on.

**Independent Test**: Enroll 75 ICS students across two elective combinations (50 Physics+CS, 25 Stats+CS). Assign the first 40 Physics+CS students by merit to ICS-A and the next 10 to ICS-B, and all Stats+CS students to ICS-C. Mark one student pending with a remark, then lock, and confirm that student appears on the pending list for the next cycle.

**Acceptance Scenarios**:

1. **Given** unsectioned students in two elective combinations, **When** the user selects one whole combination and assigns it to a section, **Then** all of those students are in that section, and the other combination is untouched.
2. **Given** a combination of 50 students, **When** the user selects "first 40 by merit" for ICS-A and the remaining 10 for ICS-B, **Then** the split matches exactly, and the user sees a preview before it is applied.
3. **Given** a user creating a new section named "ICS-B" when that name already exists anywhere, **When** they save, **Then** the system refuses because section names must be unique.
4. **Given** a sectioned student, **When** a user moves them to another section of the same level and discipline, **Then** the move succeeds and any roll number they have is unchanged.
5. **Given** a section with a mix of elective combinations created by manual moves, **When** the user views it, **Then** the screen shows the combination breakdown so the mix is visible.
6. **Given** a student who cannot be placed now, **When** the user marks them pending, **Then** a reason is required. The student stays on the pending list, showing the remark, until they are assigned later in bulk or individually.

---

### User Story 3 - Generate permanent roll numbers (Priority: P1)

Once sectioning for a discipline intake is locked, an Admin or Staff member generates roll numbers. They choose the ordering (merit or alphabetical). Each student gets a roll number built from their program's roll-number format, by default two-digit admission year + discipline code + three-digit serial starting at 001 (e.g. 26ICS001). The serial runs across the whole discipline intake, not per section, so students in every section of the intake share one series. Students admitted late get the next unused serial without anyone being renumbered. The roll number stays with the student for their whole time at the college.

**Why this priority**: Roll numbers identify students on attendance sheets, results and notices. They are needed before attendance can resume.

**Independent Test**: Lock the 75-student ICS intake from Story 2, generate alphabetically and confirm the numbers run 26ICS001–26ICS075 across all three sections. Enroll and section one late student and confirm they get 26ICS076.

**Acceptance Scenarios**:

1. **Given** a locked ICS intake admitted in 2026 using the default format, **When** roll numbers are generated alphabetically, **Then** students receive 26ICS001, 26ICS002, … in alphabetical order of full name, regardless of section.
2. **Given** generation ordered by merit, **When** it runs, **Then** students are numbered in descending order of their qualifying-exam percentage, with ties broken alphabetically.
3. **Given** roll numbers already generated for an intake, **When** a late student is sectioned, **Then** they can be given the next serial without changing anyone else's number.
4. **Given** an intake that is not locked, **When** a user tries to generate roll numbers, **Then** the system refuses and asks them to lock sectioning first.
5. **Given** a student with a roll number who is moved to another section of the same discipline, **When** the move completes, **Then** their roll number is unchanged.
6. **Given** a student enrolled in a later session (promotion), **When** the new enrollment is created, **Then** it carries the same roll number.
7. **Given** a student with roll number 26ICS014 changing to Pre-Medical, whose last issued serial is 26PREMED060, **When** the user chooses "issue new roll number", **Then** the student gets 26PREMED061 and 26ICS014 is retired. **When** the user chooses "keep", **Then** the student keeps 26ICS014.
   A student admitted in 2025 (25ICS014) who changes discipline in 2026 and is reissued gets the next serial in the 25PREMED series, not 26PREMED.
8. **Given** a student who could not be given a roll number in the generation run (e.g. still pending a section), **When** generation runs, **Then** that student is skipped and listed with a reason. They get the next serial at the end of the series when they are assigned later.

---

### User Story 4 - Configure roll-number format per program (Priority: P2)

An Admin sets each program's roll-number format by arranging tokens (admission year, program code, discipline code, serial) with optional separators and a serial width. A live preview shows a sample number. The system refuses a format that could give two students the same number, for example a format without the program code when the same discipline code is used in two programs.

**Why this priority**: The default format covers HSSC. Programs that share discipline codes (e.g. CS in ADP and BS) need a different format before their roll numbers are generated.

**Independent Test**: For BS set YY + PROGRAM + DISCIPLINE + SERIAL, see the preview "26BSCS001", save it. Try YY + DISCIPLINE + SERIAL for ADP while CS also exists in BS and confirm it is refused with an explanation.

**Acceptance Scenarios**:

1. **Given** no format set for a program, **When** roll numbers are generated, **Then** the default YY + DISCIPLINE CODE + SERIAL (3 digits) is used.
2. **Given** a format being edited, **When** the Admin changes tokens, **Then** the preview updates at once.
3. **Given** a format that leaves out the serial token, **When** saved, **Then** it is refused.
4. **Given** a format that could produce the same number as another program's format, **When** saved, **Then** it is refused, and the message names the conflicting program and discipline code.
5. **Given** roll numbers already issued under a format, **When** the Admin changes it, **Then** existing numbers are kept and only numbers issued afterwards use the new format. The Admin is warned about this before saving.
6. **Given** a Staff user, **When** they open format settings, **Then** they can view the formats but not change them.

---

### User Story 5 - Assign and reassign teachers to course-sections (Priority: P2)

An Admin picks a session and program level and sees a grid with a row per section and a column per course. Each cell holds the course's teacher for that section, chosen from a list of faculty. A side panel shows each teacher's current load (assigned periods per week). The Admin can also set up a combined class: one teacher teaching one course to students from several sections together (for example, everyone taking Statistics across ICS-A and ICS-B). Reassigning a teacher keeps the old assignment in history.

**Why this priority**: Attendance is marked by the teacher of a course-section, and the timetable places teachers. Both need assignments first.

**Independent Test**: Assign Physics in ICS-A to Teacher X, reassign it to Teacher Y, and confirm history shows X (ended, with date) then Y (active). Create a combined Statistics class for ICS-A and ICS-B under Teacher Z and confirm both sections show Z for Statistics.

**Acceptance Scenarios**:

1. **Given** an empty cell, **When** the Admin picks a teacher, **Then** that teacher becomes the active teacher for that course in that section for the session.
2. **Given** a cell with an active teacher, **When** the Admin picks a different teacher, **Then** the previous assignment is marked transferred with today's end date, and the new teacher becomes active. There is never more than one active teacher for a course in a section.
3. **Given** a course taken by students from several sections, **When** the Admin creates a combined class for it with one teacher, **Then** each of those sections shows that teacher for the course, and the class counts once in the teacher's load.
4. **Given** a Staff user, **When** they try to open or change the assignment grid, **Then** access is refused.
5. **Given** a teacher assigned to more than a configurable number of periods per week, **When** they are assigned more, **Then** the load panel highlights them as overloaded, but the assignment is still allowed.

---

### User Story 6 - Set up periods and rooms (Priority: P2)

An Admin or Staff member defines one or more period sets (e.g. "HSSC Morning": P1 08:00–08:45 … P7, with a break; "BS Evening": P1 14:00–15:00 …), specifies which days each set applies to, and groups them into shifts (e.g. Morning, Evening), sets each program's default shift, and gives a section its own shift where needed (e.g. BS-I CS-E in the evening). They also keep a register of rooms: they create, update and deactivate rooms with a name, building/block, floor, type (classroom, lab, hall, or another type they define), capacity and whether it is in use. A room must be in the register before it can be used in the timetable.

**Why this priority**: The timetable grid and clash checks depend on defined periods and rooms.

**Independent Test**: Create two period sets with overlapping clock times, link HSSC to one and BS to the other, add three rooms including a lab, and confirm they all appear as choices in the timetable screen.

**Acceptance Scenarios**:

1. **Given** a new period set, **When** periods are added whose times overlap within the same set, **Then** the save is refused.
2. **Given** a period marked as a break, **When** the timetable grid is shown, **Then** that period appears but nothing can be scheduled in it.
3. **Given** a period set already used by timetable entries, **When** someone tries to delete it or change a period's times, **Then** the system lists the affected entries and requires confirmation, or blocks deletion while entries exist.
4. **Given** a room marked out of use, **When** scheduling, **Then** it is not offered for new entries, and existing entries that use it are flagged.
5. **Given** a new room type "Computer Lab" added by Staff, **When** creating a room, **Then** that type is offered. **Given** a room name that already exists in the same building, **When** saved, **Then** it is refused.
6. **Given** a room used by timetable entries, **When** someone tries to delete it, **Then** deletion is blocked and the user is offered deactivation instead.

---

### User Story 7 - Build the timetable with clash tracking (Priority: P3)

An Admin or Staff member opens Schedule → Timetable and picks a session, a program level and a shift. The screen is a **master grid**: one row per section of that level on that shift, one column per period (no day columns). They place one of a section's assigned courses, or a combined class it belongs to, into a section's period cell and pick a room. By default the placement runs on **every working day** of the period set, in the same room, with the course's active teacher. For a practical (a separate course with a small weekly target) they pick the days instead, e.g. Tue and Thu; one period cell can hold a theory course on some days and a practical on the others. Because each column is one period, a teacher who appears twice in a column is visibly double-booked. The grid marks clashes and warnings as they work, and saving is refused while a hard clash remains.

**Why this priority**: A usable, clash-free timetable is the end goal of the setup. It depends on stories 2, 5 and 6.

**Independent Test**: Put Teacher X's Physics in ICS-A P1 (all days), then try to put Teacher X's Physics in ICS-B P1 and confirm it is blocked as a teacher clash. Place a Physics Practical for ICS-A in P6 on Tue and Thu only, and confirm the cell shows the day names and the course counts 2 periods/week. Schedule a combined Statistics class for ICS-A and ICS-B in one room and confirm it is allowed. Confirm a course scheduled fewer times than its weekly target shows a warning.

**Acceptance Scenarios**:

1. **Given** a teacher already teaching in a period, **When** another placement puts that teacher in an overlapping time on any shared day (even in a different period set, compared by clock time), **Then** a teacher clash is shown, naming the day(s) if they are not all days, and saving is blocked.
2. **Given** a room already booked at a given time, **When** another placement books it at an overlapping time on a shared day, **Then** a room clash is shown and saving is blocked, unless both are the same combined class.
3. **Given** a section with a compulsory course in a period, **When** another placement for that section is put in the same period on a shared day, **Then** a section clash is shown and saving is blocked.
4. **Given** two elective classes at the same time for the same section, **When** no student in the section takes both electives, **Then** the placements are allowed (students split to different rooms) and the cell shows both. **When** any student takes both, **Then** a student clash is shown with the number of students affected, and saving is blocked.
5. **Given** a combined class placed once, **When** it is placed, **Then** it appears in every member section's row in that period and uses one teacher and one room.
6. **Given** a course with a weekly target of 6 periods placed on 4 days, **When** viewing the grid, **Then** a non-blocking warning shows "4 of 6". A theory placement on all 6 days of a Mon–Sat set counts 6. Warnings also flag a teacher over the daily period limit and a lab course that needs consecutive periods but is not placed that way.
7. **Given** a teacher reassigned in Story 5, **When** the timetable is viewed, **Then** the placements for that course-section show the new teacher, and the system re-checks for clashes and flags any new ones.
8. **Given** a level that has been fully scheduled, **When** a user switches to the section, teacher or room view, **Then** they see it laid out by period (Story 8 layout; day names only on placements that do not run every day), and can print any of the views to a print-friendly layout.
9. **Given** a saved placement, **When** a teacher asks for Physics to move from P2 to P4, **Then** Staff moves it (all its days and its room move together), the move is clash-checked, saved, and recorded in the audit with who made it and when. Staff can also change a placement's days or room. Deleting a placement removes it from every affected row, including combined-class member sections.
10. **Given** a section whose period cell holds Physics on Mon–Thu, **When** Staff places Physics Practical in the same cell on Fri–Sat, **Then** both are kept and the cell shows "Physics (Mon–Thu)" and "Physics Practical (Fri, Sat)". Putting the practical on Wed instead is a section clash.

---

### User Story 8 - Teachers and students see their own timetable (Priority: P3)

A teacher opens their dashboard and sees their load as a table: one row per section they teach (a combined class is one row listing its sections), one column per period showing the course and room, a "periods/week" column per row, and a grand total. There are no day columns; a placement that does not run every day (e.g. a practical) shows its day names in the cell. An enrolled student sees their own section's timetable laid out by period: compulsory courses, all the section's electives and practicals, with teacher and room, and day names only on practicals and other part-week placements.

**Why this priority**: People get the timetable without printed copies, and the teacher view is the starting point for attendance marking (feature 003).

**Independent Test**: Schedule Physics for ICS-A (P1, all days) and ICS-B (P3, all days), a Physics Practical for ICS-A (P6, Tue and Thu) and a combined Statistics class for ICS-A + ICS-B. Log in as the Physics teacher (also assigned ICS-A's Physics Practical) and check the load table has one ICS-A row showing "Physics 6 + Physics Practical 2 = 8", an ICS-B row with 6, and a grand total of 14. Log in as an ICS-A student who takes Physics (not Statistics) and check they see the whole ICS-A timetable, including Statistics, and nothing from other sections.

**Acceptance Scenarios**:

1. **Given** a teacher with scheduled classes, **When** they open "My timetable", **Then** they see one row per section (or combined class) with the course and room in each period, periods per week for each row, and a grand total for the week. A combined class appears once, listing all its sections.
2. **Given** a student registered for Physics but not Statistics, **When** they open "My timetable", **Then** they see their section's whole timetable (compulsory courses, Physics, Statistics and practicals), and never another section's.
3. **Given** a teacher reassigned away from a course, **When** the section is next published and they open "My timetable", **Then** that course no longer appears for them, and it appears for the new teacher.
4. **Given** Staff moved an entry but have not published the section again, **When** a student opens "My timetable", **Then** they still see the last published version.
5. **Given** nothing scheduled yet, **When** a teacher or student opens "My timetable", **Then** they see a message saying the timetable has not been published yet.
6. **Given** a student who is not enrolled (e.g. an applicant), **When** they open their dashboard, **Then** no timetable is offered.

---

### Edge Cases

- **Discipline change after roll number issued**: Admin/Staff choose either to keep the existing roll number or to issue a new one at the end of the new discipline's series. A retired number is never reissued.
- **Student withdraws after roll number issued**: the roll number is retired and never given to anyone else. The gap in the series stays. Recording the retirement is part of the withdrawal flow (005); this feature already guarantees the number is never reissued.
- **Cancelling an enrollment by mistake**: an Admin can reverse an enrollment only while the student has no section, no roll number, and no attendance or results. After that, the student must go through withdrawal.
- **Approved application whose courses have since been deactivated**: enrollment shows a warning listing the missing courses. The user can enroll without them or fix the course list first.
- **Deleting a section that has students, assignments or timetable entries**: refused, with the reason given.
- **Admission year for a student admitted directly into a later level** (e.g. a transfer into HSSC-II): YY is the year of the session they were first enrolled in at this college.
- **Teacher deactivated or leaving**: their active assignments are flagged on the grid as needing reassignment. Timetable entries stay but are flagged.
- **No shift for a section and no default shift for its program**: the timetable screen for that section explains this and links to shift and period setup.
- **Discipline change mid-session**: the student leaves their current section and appears as unsectioned in the new discipline's intake. Their registered courses are replaced by the new discipline's compulsory courses plus the chosen electives. Attendance and results already recorded stay on record.
- **Two users generating roll numbers for the same scope at once**: the system makes sure no serial is issued twice. The second run either waits for the first or is refused and asked to retry.
- **Two users editing the same section's timetable at once**: whoever saves second, if their change now clashes, has the save refused with the current clash shown. Nobody's work is silently overwritten.
- **Combined class whose member sections use different period sets**: allowed only if the chosen slot covers the same clock time in each set. Otherwise it is refused.
- **Theory and practical sharing a period cell**: allowed when their days do not overlap (e.g. Physics Mon–Thu, Physics Practical Fri–Sat). If they overlap, it is a section clash unless both are electives with no student in common.
- **A placement that clashes on only some of its days**: the whole placement is refused, and the clash names the days affected.
- **Sections of one level on different shifts**: the master grid shows one shift at a time; a section appears under its own shift (or the program default).
- **Publishing a section with an unpublished combined-class change**: the change is shared by every member section, so publishing it publishes it for all of them. The user is warned and shown the affected sections first.

## Requirements _(mandatory)_

### Functional Requirements

**Access**

- **FR-001**: ADMIN MUST be able to use every part of this feature.
- **FR-002**: STAFF MUST be able to use enrollment confirmation, sectioning, roll-number generation, period and room setup, and the timetable. STAFF MUST NOT be able to change teacher assignments or roll-number formats, though they can view them.
- **FR-003**: Permission rules MUST be enforced by the system for every action, not only by hiding buttons in the interface.

**Slice 0 – Enrollment confirmation**

- **FR-010**: The system MUST list students with an approved application who are not yet enrolled in that application's session (the session of its admission window), with filters for program, level and discipline.
- **FR-011**: Users MUST be able to confirm enrollment for one student or many in a single action.
- **FR-012**: Confirming enrollment MUST: create one enrollment for the application's session in the approved program level and discipline; register the student for that level's compulsory courses for the discipline plus the electives approved at admission (FR-017); and set the student's status to Enrolled.
- **FR-013**: A student MUST NOT have more than one enrollment per session.
- **FR-014**: When a student has more than one approved application, the user MUST choose which one to enroll from.
- **FR-015**: Bulk confirmation MUST complete or fail for each student separately, and MUST report which ones failed and why.
- **FR-016**: Admin MUST be able to reverse an enrollment only while the student has no section, no roll number, and no attendance or results recorded.
- **FR-017**: When approving an application, Admin/Staff MUST be able to confirm or adjust the elective combination, within the discipline's minimum and maximum electives. The approved combination MUST be visible to the student on their portal from approval onwards.
- **FR-018**: Enrollment confirmation MUST register exactly the approved combination (compulsory courses plus approved electives), not the originally requested electives if they differ.

**Slice 1 – Sectioning and roll numbers**

- **FR-020**: Sections MUST NOT have a fixed capacity; their size is whatever Admin/Staff assign. Section names MUST be unique across the institution.
- **FR-021**: The sectioning screen MUST list unsectioned enrolled students for a chosen session, program level and discipline, grouped by elective combination with a count for each.
- **FR-022**: Users MUST be able to select students by whole elective combination, by "first N" of a combination in a chosen order (merit or alphabetical), or individually, and assign the selection to an existing or newly created section, with a preview before applying. One combination MAY be split across several sections.
- **FR-023**: Users MUST be able to move individual students, or a whole elective group, between sections of the same program level and discipline.
- **FR-023a**: Users MUST be able to mark a student as pending for sectioning or for a roll number, with a required remark. Pending students MUST stay listed, showing the remark, and be assignable in a later cycle in bulk or individually.
- **FR-024**: Users MUST be able to lock sectioning for an intake (session + program level + discipline). Locking fixes the group of students numbered in the first roll-number run. After locking, users can still move students and can still add late or pending students to sections, and roll numbers are unaffected by moves.
- **FR-025**: Roll numbers MUST only be generated for a locked intake, ordered either alphabetically by full name or by merit (qualifying-exam percentage, descending, ties alphabetical).
- **FR-026**: The serial MUST count across the whole discipline intake (not per section), start at the configured starting value (default 001), and continue from the highest serial already issued in that scope. Late admissions MUST receive the next serial without renumbering anyone.
- **FR-027**: A roll number, once issued, MUST stay with the student for every later enrollment and MUST never be reissued to another student, even after withdrawal.
- **FR-028**: Each program MUST have a roll-number format made of: admission year (2 digits), program code, discipline code, serial (configurable width, default 3), and optional separators. Default: admission year + discipline code + serial.
- **FR-029**: The system MUST refuse a format with no serial, or one that could produce the same roll number as another program's format, and MUST show a live preview while editing.
- **FR-030**: Changing a format MUST NOT change roll numbers already issued.
- **FR-031**: Admin/Staff MUST be able to change an enrolled student's discipline (and electives) and, in the same action, choose to keep the current roll number or issue a new one. A new one keeps the student's original admission year and takes the next serial at the end of the new discipline's series for that year, and the old number is retired.
- **FR-032**: Every roll number MUST be unique. Students added late, students changing discipline, and students released from the pending list MUST always receive serials after the highest serial already issued in that scope. Gaps are never refilled.
- **FR-033**: Admin/Staff MUST be able to change an enrolled student's electives within the same discipline (within its minimum and maximum electives). The roll number and section stay the same. The student's registered courses and combined-class memberships are updated, and attendance and results already recorded are kept.

**Slice 2 – Faculty assignment (Admin only)**

- **FR-040**: The assignment screen MUST show, for a chosen session and program level, a grid of sections against courses, each cell showing the active teacher or "unassigned".
- **FR-041**: A course MUST have at most one active teacher in a given section for a session.
- **FR-042**: Reassigning MUST end the previous assignment (marked transferred, with end date) and create a new active one. History MUST stay viewable.
- **FR-043**: Admin MUST be able to create a combined class: one course, one teacher, students from two or more sections of the same session. Since a course belongs to one program level, the member sections are in that level but may belong to different disciplines (e.g. compulsory English for ICS-A and PREMED-A). For elective courses, the class includes only the students in those sections who take that elective.
- **FR-044**: The screen MUST show each teacher's load in periods per week (scheduled and planned), and highlight teachers over a configurable weekly limit without blocking.
- **FR-045**: Teachers who are deactivated MUST NOT be offered for new assignments, and their existing active assignments MUST be flagged.

**Slice 3 – Periods, rooms and timetable**

- **FR-050**: Users MUST be able to create, edit and deactivate period sets: named, ordered periods with start and end times, optional break periods, and the weekdays they apply to. Periods within a set MUST NOT overlap.
- **FR-051**: Admin/Staff MUST be able to define shifts (e.g. Morning, Evening), each linked to one period set per session. Each program SHOULD have a default shift. Each section MAY be given its own shift. A section's timetable grid uses its shift's periods, or the program's default shift if it has none; if neither exists, the "No shift" message applies.
- **FR-052**: Users MUST be able to create, update and deactivate rooms with: name (unique within a building), building/block, floor, type, capacity and an in-use flag. Room types (classroom, lab, hall by default) MUST be customizable by Admin/Staff. Only rooms in the register MAY be used in the timetable. Rooms used by entries MUST NOT be deleted, only deactivated.
- **FR-053**: The timetable screen MUST show, for a chosen session, program level and shift, a master grid of that level's sections (rows) against the shift's periods (columns), with no day columns. Users MUST be able to create, edit, move and delete **placements** at any time. A placement is an assigned course or combined class in one non-break period of a section, with one room (saving without a room MUST be refused) and a set of days that defaults to every day of the period set; users MAY narrow the days (e.g. a practical on Tue and Thu). A period cell MAY hold several placements on different days, or electives on the same days (FR-055). Each placement is stored as one entry per day, every change is clash-checked and audited, and moving a placement moves all its days and its room together.
- **FR-053a**: A practical MUST be set up as a separate course (e.g. "Physics Practical") with its own teacher assignment and weekly target (usually 1–2). It needs no special type: any placement whose days are not the whole week is labelled with its day names wherever it is shown.
- **FR-054**: Each timetable entry MUST follow the course's active teacher assignment, so a reassignment shows up on the timetable without re-entering anything.
- **FR-055**: The system MUST detect, as the user works and again on save, these hard clashes at overlapping clock times, and MUST refuse to save while any remain:
  - the same teacher booked twice, unless it is the same combined class;
  - the same room booked twice, unless it is the same combined class;
  - a section booked twice, unless the overlapping entries are electives with no student in common;
  - any single student booked twice.
- **FR-056**: The system MUST show non-blocking warnings for: a course scheduled more or fewer times than its weekly target; a teacher over the configurable daily period limit; a lab course meant to use consecutive periods but not placed that way; a room whose capacity is smaller than the class size; and a room marked out of use.
- **FR-057**: Users MUST be able to set a weekly period target per course per program level, and mark a course as needing consecutive (double) periods.
- **FR-058**: Users MUST be able to view and print the timetable by section, by teacher and by room, all laid out by period with no day columns (day names only on placements that do not run every day):
  - **Section view**: the section's periods with course, teacher and room in each cell.
  - **Teacher view (load)**: one row per section or combined class the teacher teaches (several courses to one section share one row, each in its own period cells), the course and room in each period, periods per week for each course and the row total, and a grand total.
  - **Room view**: one row per section/class using the room, the course in each period, and periods per week.
  Printing, including the browser's save-as-PDF, satisfies export.
- **FR-059**: Whenever a change could create clashes elsewhere (a reassignment, a period time change, a room taken out of use, a student's elective or discipline change), the system MUST re-check the affected entries and flag any new clashes.
- **FR-060**: Faculty MUST see a read-only "My timetable" in the teacher view (load) layout of FR-058 for their own classes in the active session (a timetable built for an upcoming session appears once that session becomes active). Enrolled students MUST see a read-only "My timetable" in the section view layout showing their own section's whole timetable: compulsory courses, all electives taught to the section and practicals. A student MUST NOT be able to see any other section's timetable.
- **FR-061**: "My timetable" views MUST show only the last published version of each section's timetable, and MUST show an empty-state message ("timetable not published yet") when nothing has been published.
- **FR-062**: Admin/Staff MUST be able to publish a section's timetable from the master grid, either one section or "Publish all" (every section in the grid that has unpublished changes). Saving stores the whole grid at once. Publishing MUST be refused for any section that has hard clashes. Edits after publishing MUST stay as unpublished changes, clearly marked on the Admin/Staff grid, until published again. Admin/Staff MUST be able to discard unpublished changes and return to the published version.
- **FR-063**: Period sets and shifts, rooms, and the timetable (with its print page) MUST live under an admin "Schedule" menu at `/dashboard/admin/schedule/...` with their own tabs, available to Admin and Staff. They are removed from the Academic Setup tabs, and the old Academic Setup addresses redirect to the new ones.

**Audit**

- **FR-070**: The system MUST record who did what and when for: enrollment confirmation and reversal, section assignment and locking, pending remarks, roll-number generation, discipline changes and roll-number reissue, roll-number format changes, teacher assignment changes, and timetable entry creation, edits, moves, deletions and publishing.

### Key Entities

- **Enrollment** (existing): a student's placement for one session: program level, discipline, section (optional until sectioned), roll number (optional until issued), status.
- **Course Registration** (existing): which courses an enrolled student takes that session (compulsory plus chosen electives).
- **Section** (existing): a uniquely named group within a program level and discipline, with no fixed capacity. Its elective combination breakdown is derived from its students.
- **Pending Placement** (new): a student awaiting a section or roll number, with the remark/reason, who recorded it and when, and when it was resolved.
- **Sectioning Lock** (new): marks an intake (session + program level + discipline) as locked, with who locked it and when.
- **Roll-Number Format** (new): per program: ordered tokens, separators, serial width, starting serial.
- **Roll-Number Counter** (new): the highest serial issued for each scope (admission year + program + discipline), so numbers continue and are never reused.
- **Teacher Assignment** (existing, extended): a teacher teaching a course to a section for a session, with status and start/end dates.
- **Combined Class** (new): one course taught by one teacher to students from two or more sections at the same time. It is linked to each member section's teacher assignment.
- **Period Set / Period** (new): a named set of ordered time slots (start, end, break flag) with weekdays.
- **Shift** (new): a named shift (e.g. Morning, Evening) linked to a period set for a session. It is the default for a program, or set on individual sections.
- **Room** (new): name, building/block, floor, type, capacity, in-use flag.
- **Room Type** (new): a customizable list (classroom, lab, hall, …).
- **Timetable Entry** (existing, reshaped): a course or combined class in a period on a day, in a room, tied to the active teacher assignment rather than holding its own copy of the teacher.
- **Placement** (derived, not stored separately): the entries of one class (course-section or combined class) in one period with one room, shown and edited as a single item with its set of days ("all days" or e.g. "Tue, Thu").
- **Course Schedule Target** (new attributes, stored on Course): weekly period target and "needs consecutive periods" flag for a course at a program level. A course belongs to one program level, so no separate table is needed.

## Success Criteria _(mandatory)_

### Measurable Outcomes

- **SC-001**: Staff can enroll a whole intake of 200 approved applicants in under 5 minutes.
- **SC-002**: Staff can section and assign roll numbers to a 150-student discipline intake in under 10 minutes, including manual adjustments.
- **SC-003**: 100% of issued roll numbers are unique and follow their program's format. No roll number is ever issued twice, including after withdrawals.
- **SC-004**: An Admin can fill the teacher assignments for one program level (about 6 sections × 8 courses) in under 15 minutes.
- **SC-005**: A saved timetable contains zero hard clashes (teacher, room, section or student), checked across all sections and period sets.
- **SC-006**: Clash feedback appears within 1 second of placing or moving an entry.
- **SC-007**: Staff can build a full weekly timetable for one section in under 20 minutes on first use without help; a theory course needs one placement for the whole week.
- **SC-008**: Printed section, teacher and room timetables fit on one A4 landscape page each and are readable without zooming.
- **SC-009**: After this feature, attendance (feature 003) has everything it needs: every enrolled student in a section with a roll number, and every course-section with an active teacher.

## Assumptions

- "Admission confirmed" means the application is in the Approved state. There is no separate fee or confirmation step in the system today. Walk-in admissions go through a manual application, which is approved the same way.
- Enrollment targets the session of the application's admission window. The single session marked active is the default filter on the sectioning, assignment and timetable screens, and is the session shown in "My timetable".
- Merit = percentage in the qualifying exam from the student's academic records (marks obtained ÷ total marks). Students with no record are placed after those with one, in alphabetical order.
- YY = last two digits of the start year of the session in which the student was first enrolled at the college.
- Default limits: 30 periods per week per teacher, 6 periods per day. Both are configurable by Admin.
- Each section's timetable has two states: published (what teachers and students see) and unpublished changes (the Admin/Staff working copy). No older versions are kept beyond the audit trail, and there are no effective dates.
- Teacher time-off and preferences are not considered by the clash checker.
- Timetables are period-wise: a theory course usually runs in the same period, with the same teacher and room, on every working day of its period set. Placements on only some days are the exception (practicals, or a course whose weekly target is below the number of working days).
- Programs, levels, disciplines, courses and sessions are managed by the existing academic screens and are not changed by this feature, apart from adding course schedule targets.

## Dependencies

- Feature 002 (apply-online): approved applications and their approved electives are the input to Slice 0. The approval screen from 002 is extended (FR-017) to confirm or adjust electives, so 002's approval tests must be re-run.
- Existing academic setup screens (programs, levels, disciplines, courses, sections, sessions).
- Faculty profiles: teachers must exist as faculty users before they can be assigned.
- Feature 003 (attendance) depends on this feature.

## Out of Scope

- Promotion of students to the next level or session. This is planned as feature `005-promotion` (individual or bulk; roll number, section and history kept traceable; only the level changes). This feature only guarantees that the roll number carries over and that each session's enrollment record, with its attendance and results, is kept rather than overwritten.
- Automatic timetable generation (the system checks a timetable a person builds; it does not build one itself).
- Holiday and academic calendar.
- Fee collection or fee-based admission confirmation.
- Attendance marking (feature 003).
- Notifying students or teachers of timetable changes.
- Student withdrawal, including marking the withdrawn student's roll number as retired (planned with `005-promotion`).
