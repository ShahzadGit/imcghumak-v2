---
id: 004
title: Final Gap and Conflict Check
stage: spec
date: 2026-11-29
surface: agent
model: claude-opus-5-5
feature: 004-academic-setup
branch: 004-academic-setup
user: ShahzadGit
command: /sp.clarify
labels: ["academic-setup", "clarify", "consistency", "shifts", "timetable-publish", "roll-numbers"]
links:
  spec: specs/004-academic-setup/spec.md
  ticket: null
  adr: null
  pr: null
files:
 - specs/004-academic-setup/spec.md
 - specs/004-academic-setup/checklists/requirements.md
 - history/prompts/004-academic-setup/004-final-gap-conflict-check.spec.prompt.md
tests:
 - Spec re-scanned: no [NEEDS CLARIFICATION]/TODO markers; checklist passes
---

## Prompt

/sp.clarify before moving to sp.plan let's have a final check on gaps, conflicts, and clashes

Answers: Q1 (shifts for morning/evening sections): B. Q2 (draft vs published timetable): B. Q3 (admission year on reissued roll number): A.

## Response snapshot

Applied 6 consistency fixes with defaults: enrollment targets the admission window's session (the spec had said "active session", which broke for next-year admissions; AdmissionWindow.sessionId confirmed in the schema); the sectioning lock now only fixes the first roll-number run, so late students can still be added; new FR-033 for changing electives within a discipline; discipline change mid-session moves the student to the unsectioned list; combined classes may span disciplines within a level; simultaneous roll-number runs can't issue the same serial; FR-059 now re-checks after elective/discipline changes. Asked 3 questions: Q1 B, shifts linked to period sets, a default per program and per-section override (FR-051, Shift entity); Q2 B, per-section publish with unpublished changes and discard (FR-061, FR-062, US8, a combined-class publish edge case, audit); Q3 A, a reissued roll number keeps the original admission year (FR-031, US3).

## Outcome

- ✅ Impact: Spec is internally consistent and ready for /sp.plan.
- 🧪 Tests: Checklist passes; no markers remain.
- 📁 Files: spec.md, checklists/requirements.md, this PHR.
- 🔁 Next prompts: /sp.plan; /sp.adr timetable-slot-and-assignment-model.
- 🧠 Reflection: The "active session" assumption was a silent conflict with how admission windows link to sessions; checking the schema caught it.
