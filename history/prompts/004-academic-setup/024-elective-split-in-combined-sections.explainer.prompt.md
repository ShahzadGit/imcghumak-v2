---
id: 024
title: Elective split in combined sections
stage: explainer
date: 2026-12-02
surface: agent
model: claude-opus-5-5
feature: 004-academic-setup
branch: 004-academic-setup
user: ShahzadGit
command: none
labels: ["academic-setup", "p2", "p3b", "combined-classes", "electives", "clash-engine"]
links:
  spec: specs/004-academic-setup/spec.md
  ticket: null
  adr: history/adr/0002-class-group-assignment-and-timetable-model.md
  pr: null
files:
 - history/prompts/004-academic-setup/024-elective-split-in-combined-sections.explainer.prompt.md
tests:
 - none (analysis only; no code changed)
---

## Prompt

There may instances with Combined Sections for a same Course and same Teacher, that for the same section lets say H some students may be studying Economics while others have elected Statistics. Manage this split in the current settings. informe me before changing any thing.

## Response snapshot

How the current code handles it (read, nothing changed):

- **Class groups:** one class group per course and section. A combined class is one group spanning several sections, with one teacher. The members of an elective group are only the students of those sections who are registered for the course. This is `selectGroupMembers`, used by loadGroupMeta (lib/timetable/context.ts) and by getAssignmentGrid (the student count).
- **Section H:** it can hold an Economics group (e.g. H+I combined) and a Statistics group (e.g. H+J combined) at the same time. Each group has its own teacher.
- **Clash engine:**
  - Two electives of one section clash only when they share a student (STUDENT clash with a count). A compulsory course against anything in the section is a SECTION clash.
  - The same teacher at the same time is a TEACHER clash.
  - A combined group never clashes with itself.
  - So Economics and Statistics can run in the same period for H, as parallel electives with different teachers.
- **Master grid:** the cell for row H lists both classes. A combined class shows in every one of its section rows. Room-capacity warnings use the registered-student count.
- **Student view:** "My timetable" shows the whole section, including both electives. This was a deliberate spec decision (Clarifications 2026-12-01).

Gaps and options offered (awaiting the user):
1. The parallel electives are not marked as such in the grid cell.
2. The student view does not mark the student's own elective.
3. Assignment cells exist for electives with 0 takers in a section.
4. The dev seed has no Economics/Statistics split to try this on.

## Outcome

- ✅ Impact: confirmed that the split is supported by the current model; the user decides which optional changes to make.
- 🧪 Tests: none run; the existing engine tests already cover disjoint electives and the shared-student clash.
- 📁 Files: this PHR.
- 🔁 Next prompts: the user picks which options to apply.
- 🧠 Reflection: elective membership comes from RegisteredCourse, not from the section, so splits inside a section need no new structure.

## Evaluation notes (flywheel)

- Failure modes observed: none.
- Graders run and results (PASS/FAIL): n/a
- Prompt variant (if applicable): null
- Next experiment (smallest change to try): null
