---
id: 003
title: Clarify Sectioning Roll Numbers Rooms Promotion
stage: spec
date: 2026-11-29
surface: agent
model: claude-opus-5-5
feature: 004-academic-setup
branch: 004-academic-setup
user: ShahzadGit
command: /sp.clarify
labels: ["academic-setup", "clarify", "sectioning", "roll-numbers", "rooms", "timetable", "promotion"]
links:
  spec: specs/004-academic-setup/spec.md
  ticket: null
  adr: null
  pr: null
files:
 - specs/004-academic-setup/spec.md
 - specs/004-academic-setup/checklists/requirements.md
 - history/prompts/004-academic-setup/003-clarify-sectioning-rollno-rooms-promotion.spec.prompt.md
tests:
 - Spec quality checklist re-validated; all items pass
---

## Prompt

/sp.clarify 1. Give Admin or Staff a flexible option to give new rollNo to a student when they change discipline later on, or keep the existing one. For changing the section with same discipline the RollNo stays the same.  Secondly, while assigning RollNos make sure that rollNos remain unique. No student gets duplicate ones. New or those Students who are changing disciplines get serial number coming at the end.
2. Since in a similar combination many applications may be received. Their serial number may be continued but they may be treated as different section. There is no predefined cap or capacity (number of students) in a section while sectioning. The Admin decides it manually. Also make it flexibile and customizable to allow Admin or Staff to fetch or select a a number of students. Those who failed to get rollNos or sections may be remarked with reason and assigned in the next cycle in bulk or individually.
3. Make sure there are configurable and customizable room/floor/lab/hall creation, updation, before they are allocated for classes in timetable. Moreover timetable entries are saved in DB for CRUDs. As they can be updated based the teachers request for changes in timetable.
4. When Admin or Staff approves the application of an Applicant, their, choosen/allowed electives get to be the electives of the students and go to RegistedCourse. About which the student is informed in interview or on portal.
5. Should the promotion of already students be handled in this branch with the description: An Enrolled student/s is/are promoted to the next level (HSSC-II or next Semester) individually or in Bulk selection, where the rollNos, Sections, and other data(attendance, exam, fee or other related) stays same and tracable; but only level/class is upgraded. The system should give customizable and flexible options to Admin and Staff

If the above clarifications are already in specs then do not change them. If not then proceed.  If any part needs more calirification please ask me.

Follow-up answers: Q1 (approval vs enrollment timing): B. Q2 (promotion in this branch): B.

## Response snapshot

Applied points 1–3 directly. (1) Admin/Staff choose to keep or reissue the roll number on a discipline change (FR-031); a reissued number takes the next serial and gaps are never refilled (FR-032). (2) Section capacity removed (FR-020); selection by whole combination, first N, or individually (FR-022); pending list with required remark (FR-023a); User Story 2 rewritten. (3) Room register with building, floor, custom types and deactivate-not-delete (FR-052); timetable entries can be created, edited, moved and deleted with clash checks and audit (FR-053, FR-070). Asked 2 questions: approval fixes electives and confirm-enrollment copies them (FR-017, FR-018; 002 approval screen extended); promotion deferred to a separate 005-promotion feature (Out of Scope updated). Clarifications section added with 6 bullets.

## Outcome

- ✅ Impact: Spec reflects all 5 points; ready for /sp.plan.
- 🧪 Tests: Checklist passes.
- 📁 Files: spec.md, checklists/requirements.md, this PHR.
- 🔁 Next prompts: /sp.plan; /sp.adr timetable-slot-and-assignment-model during planning; later /sp.specify for 005-promotion.
- 🧠 Reflection: Point 4 touches the 002 approval flow, which is a regression risk to cover in tasks.
