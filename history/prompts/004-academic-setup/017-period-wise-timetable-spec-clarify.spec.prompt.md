---
id: 017
title: Period-wise Timetable Spec and Clarify
stage: spec
date: 2026-12-01
surface: agent
model: claude-opus-5-5
feature: 004-academic-setup
branch: 004-academic-setup
user: ShahzadGit
command: /sp.clarify
labels: ["academic-setup", "p3b", "timetable", "period-wise", "schedule-menu", "clarify"]
links:
  spec: specs/004-academic-setup/spec.md
  ticket: null
  adr: history/adr/0003-timetable-publish-and-clash-enforcement.md
  pr: null
files:
 - specs/004-academic-setup/spec.md
tests:
 - none (specification only)
---

## Prompt

1. a practical be a separate course, such as "Physics Practical" with its own teacher assignment and its own target of 1–2 periods a week? That needs no schema change
2. Whole section's timetable with electives, compulsories and practicals.
3. move the pages to /dashboard/admin/schedule/... with their own tabs

Edit specs, clarify usning "/sp.clarify", update plan and run "/sp.tasks"

## Response snapshot

Spec revised under Clarifications Session 2026-12-01:
- The timetable is period-wise.
- Practicals are separate courses placed on chosen days.
- A student sees their whole section.
- There is a new Schedule menu.

Changes by section:
- US7 rewritten as a master grid (sections × periods) with placements (course + room + day set; all days by default). New scenario 10 covers theory and practical in one cell.
- US8 rewritten: the teacher sees a load table; the student sees the whole section.
- FR-053 rewritten; FR-053a (practicals) and FR-063 (Schedule menu) added; FR-058, FR-060 and FR-062 revised.
- New edge cases, a derived Placement entity, an assumption, and SC-007 wording.

/sp.clarify asked 2 questions, both answered:
- Save covers the whole grid, and publish works for all sections or a chosen one; sections with clashes are refused.
- The teacher load view has one row per section, with each course in its own period cells and per-course plus section totals.

## Outcome

- ✅ Impact: the spec now matches how the college builds timetables (period-wise).
- 🧪 Tests: none.
- 📁 Files: spec.md.
- 🔁 Next prompts: plan update (PHR 018), /sp.tasks (PHR 019).
- 🧠 Reflection: the root cause was the spec's original "days × periods" phrasing; domain layout should be checked with the user before UI-heavy phases.
