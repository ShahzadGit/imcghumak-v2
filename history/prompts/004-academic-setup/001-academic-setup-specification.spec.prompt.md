---
id: 001
title: Academic Setup Specification
stage: spec
date: 2026-11-29
surface: agent
model: claude-opus-5-5
feature: 004-academic-setup
branch: 004-academic-setup
user: ShahzadGit
command: /sp.specify
labels: ["academic-setup", "enrollment", "sectioning", "roll-numbers", "faculty-assignment", "timetable", "spec"]
links:
  spec: specs/004-academic-setup/spec.md
  ticket: null
  adr: null
  pr: null
files:
 - specs/004-academic-setup/spec.md
 - specs/004-academic-setup/checklists/requirements.md
 - history/prompts/004-academic-setup/001-academic-setup-specification.spec.prompt.md
tests:
 - Spec quality checklist: all items pass except 2 open [NEEDS CLARIFICATION] markers
---

## Prompt

1. Each discipline/group have different section name. So it is in fact YYDISCIPLINECODESERIALNO, where serial number starts with 001. Moreover, make it customizaable to choose from program, discipline.
2. In addition to what suggested in Slide 1, one elective can go to same section but if capacity is full then another section is created but rollNo scheming stays same. At times for time table a period may have mix combinations, with classes taught as groups that combine students from several sections?Section names (Section.name) do not repeat.
3. Yes, combined classes allowed
4. Yes, make it flexible and customizable by Admin/Staff
5. Yes, make it trackable, customizable by Admin/Staff
6. Staff can do sectioning but teacher assignment be done by Staff/s

Once the application is approved (and admission is confirmed) in a selected combination, the Admin/Staff can go as described in Slice 0.

Follow-up answers (AskUserQuestion): teacher assignment = Admin only; roll number = permanent (YY = admission year, carried forward on promotion); duplicate discipline codes = Admin picks format per program, system rejects formats that could produce duplicates.

/sp.specify invoked with: Academic Setup (feature 004-academic-setup, branch from main). Admin/Staff screens to turn approved admissions into enrolled, sectioned, timetabled classes. Four independently shippable slices: Slice 0 – Enrollment confirmation; Slice 1 – Bulk sectioning and roll numbers (Admin + Staff); Slice 2 – Faculty course-section assignment (Admin only), combined classes allowed; Slice 3 – Timetable with clash tracking (Admin + Staff), customizable period sets and room register. (Full argument text as recorded in the session.)

## Response snapshot

Created branch 004-academic-setup and specs/004-academic-setup/spec.md with 7 prioritized user stories (P1: enrollment confirmation, sectioning, roll numbers; P2: roll-number format, teacher assignment, periods and rooms; P3: timetable with clash tracking), FR-001–FR-070, 12 key entities, 9 success criteria, assumptions, dependencies and out-of-scope. Clash rules include teacher, room, section (unless electives with no shared students) and per-student checks, with combined-class exceptions. Two [NEEDS CLARIFICATION] markers were left for the user: roll number on a discipline change, and whether teachers and students see their own timetable on their dashboards in this feature. The create-new-feature.ps1 script failed at its 3-argument Join-Path (PowerShell 5.1), so history/prompts/004-academic-setup was created by hand.

## Outcome

- ✅ Impact: Spec for 004-academic-setup drafted; ready for /sp.clarify once 2 questions are answered.
- 🧪 Tests: Quality checklist passes apart from the 2 open markers.
- 📁 Files: spec.md, checklists/requirements.md, this PHR.
- 🔁 Next prompts: Answer Q1/Q2 → /sp.clarify → /sp.plan (ADR candidate: timetable slot and assignment model).
- 🧠 Reflection: Per-student clash checking emerged from combining elective groups with sections; the plan needs a data model that can answer "which students are in this class" cheaply.
