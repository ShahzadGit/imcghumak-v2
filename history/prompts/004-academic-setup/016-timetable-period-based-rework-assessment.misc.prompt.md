---
id: 016
title: Timetable Period-Based Rework Assessment
stage: misc
date: 2026-12-01
surface: agent
model: claude-opus-5-5
feature: 004-academic-setup
branch: 004-academic-setup
user: ShahzadGit
command: none
labels: ["academic-setup", "p3", "timetable", "requirements-change", "navigation"]
links:
  spec: specs/004-academic-setup/spec.md
  ticket: null
  adr: history/adr/0003-timetable-publish-and-clash-enforcement.md
  pr: null
files:
 - history/prompts/004-academic-setup/016-timetable-period-based-rework-assessment.misc.prompt.md
tests:
 - none (assessment only; no code changed)
---

## Prompt

Phase 6 completed above is quite confusing. Please inspect the specs/plan/tasks as per the given requirements:
1. A teacher is assigned to more than one sections but the same course. Therefore a teacher views his/her Sections-Periods-Total weekly load section wise and grand total; instead of name days on the column heads.
2. A teacher teaches the same section the same assigned course in same room/lab through out the week. Therefore a teacher can not be present for his sections in same period. Name of days on the column heads no required
3. A teahcer teaches/conducts the practical of the same subject which may be treated as a seperate or attached course but once or twice a week. So here day names may be mentioned
4. A students can only view his own section's timetable.

Make timetable making user friendly based on the above requirements.

The following tabs of "Acadmic Setup" menu should go to "Schedual" menu: Periods & shifts, Rooms, Timetable

Do specs>plan>task need to be modified?

## Response snapshot

Yes, all three need changes. The spec models the timetable as days × periods per section (US7, US8, FR-053, FR-058, FR-060), but the college works period-wise: a theory course is in the same period, same room, every day, and only practicals are tied to particular days. Proposed: a section × period master grid per level/shift. A placement covers every day of the period set by default; a practical covers chosen days. Keep one stored row per day, so the clash engine, publish/discard and attendance keep working. Add a teacher load view (sections × periods, periods/week per section, grand total) and day-less My timetable layouts; practicals show their days. Move Periods & shifts, Rooms and Timetable under an admin "Schedule" menu (routes, tabs, STAFF access). Decisions put to the user: how to treat practicals (separate course or attached), what a student sees (only their own electives or the whole section), and whether to move the routes or only the menu.

## Outcome

- ✅ Impact: identified the spec, plan and tasks sections to revise; the existing P3 back end can mostly be reused.
- 🧪 Tests: none run (assessment only).
- 📁 Files: this PHR only.
- 🔁 Next prompts: answer the 3 decisions → /sp.specify (or a spec edit) for US7/US8/FR-053/FR-058/FR-060 and nav → /sp.plan update → /sp.tasks (new P3b tasks) → /sp.implement.
- 🧠 Reflection: the spec's "days × periods" grid was taken literally and was never checked against how the college actually builds timetables (period-wise, the same every day).
