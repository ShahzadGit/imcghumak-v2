---
id: 049
title: Academic Setup Applicability Discussion
stage: general
date: 2026-11-27
surface: agent
model: claude-opus-5-5
feature: none
branch: main
user: ShahzadGit
command: discussion (pre-/sp.specify for 004-academic-setup)
labels: ["academic-setup", "sections", "roll-numbers", "faculty-assignment", "timetable", "discussion"]
links:
  spec: null
  ticket: null
  adr: null
  pr: null
files:
 - history/prompts/general/049-academic-setup-applicability-discussion.general.prompt.md
tests:
 - none (discussion only)
---

## Prompt

For the current project Admin/Staff need screens to put students, whose admissions have been confirmed and they are enrolled, into sections with roll numbers. Admin/Staff can assign bulk of students their respective Secions according to their Elective-subject in a program and then rollNos w.r.t to YYSECTIONSERIALNO
Secondly, Admin/Staff will assign/reassign teachers/faculty their courses-sections
Thirdly Admin/Staff can allocate and enter timetable slots. The system must give a usable interface to alocate/enter timetable tracking clashes and other issues.

Assess the applicability and come with concise suggesions. Before moving to new branch 004-academic-setup and writing /sp.specify, let's discuss it and then move forward

## Response snapshot

Checked prisma/schema.prisma and the admin routes. The schema already covers most of the work: StudentEnrollment (sectionId, rollNumber, unique per session), Section (programLevel + discipline + name), AssignedCourse (status ACTIVE/INACTIVE/TRANSFERRED) and TimetableEntry. Section CRUD already exists under admin/academic. Main gap: no code creates StudentEnrollment or RegisteredCourse rows when an application is APPROVED, so there is no "enrolled" roster to put into sections. Suggested 4 slices (enrollment bridge → sectioning + roll numbers → faculty assignment → timetable with clash checks), schema additions (Section capacity, a TimeSlot/period table, Room, roll-number counter), and asked 6 decisions before /sp.specify.

## Outcome

- ✅ Impact: Scope and gaps of 004-academic-setup identified; open decisions listed.
- 🧪 Tests: none.
- 📁 Files: this PHR only.
- 🔁 Next prompts: User answers the decisions → create branch 004-academic-setup → /sp.specify.
- 🧠 Reflection: The enrollment bridge is a hidden dependency; surfaced it before writing the spec.
