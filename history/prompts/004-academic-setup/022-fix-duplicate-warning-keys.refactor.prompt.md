---
id: 022
title: Fix duplicate warning keys in grid
stage: refactor
date: 2026-12-02
surface: agent
model: claude-opus-5-5
feature: 004-academic-setup
branch: 004-academic-setup
user: ShahzadGit
command: none
labels: ["academic-setup", "p3b", "timetable", "react-keys", "bugfix"]
links:
  spec: specs/004-academic-setup/spec.md
  ticket: null
  adr: null
  pr: null
files:
 - app/(dashboard)/dashboard/admin/schedule/timetable/MasterGridEditor.tsx
tests:
 - npx tsc --noEmit → clean
 - eslint MasterGridEditor.tsx → clean
---

## Prompt

While testing, in MasterGrid i assigned same teacher to same period i got the below error:
Encountered two children with the same key, `WEEKLY_TARGET-English-I: 5 of 4`. Keys should be unique so that components maintain their identity across updates. Non-unique keys may cause children to be duplicated and/or omitted — the behavior is unsupported and could change in a future version.

fix it.

## Response snapshot

Cause: the warnings list used `${kind}-${message}` as the React key. Warnings come per class group, so the same course over its target in two sections (English-I in A and in B, each "5 of 4") produced identical keys. It also produced identical text, so the user could not tell which section was meant.

Fix:
- Key each warning by its kind, its entry keys and its index.
- Name the sections after the message ("English-I: 5 of 4 (ICS-A)"). The class group id is taken from the first entry key (`groupId|day|start`) and its sections are looked up in the grid's groups.

The two other message-based keys (the clash panel and ClashList) were checked and are unique, because groupClashesByPlacement merges clashes by kind and message within each placement.

## Outcome

- ✅ Impact: no duplicate-key warning; each weekly-target warning shows which section it is about.
- 🧪 Tests: tsc and eslint are clean (UI-only change).
- 📁 Files: MasterGridEditor.tsx.
- 🔁 Next prompts: continue the T113 manual checks.
- 🧠 Reflection: never use human-readable message text as a React key when the generator can repeat it for different entities.

## Evaluation notes (flywheel)

- Failure modes observed: a key derived from display text that is not unique per entity.
- Graders run and results (PASS/FAIL): tsc PASS, eslint PASS.
- Prompt variant (if applicable): null
- Next experiment (smallest change to try): null
