---
id: 018
title: Period-wise Timetable Plan Update
stage: plan
date: 2026-12-01
surface: agent
model: claude-opus-5-5
feature: 004-academic-setup
branch: 004-academic-setup
user: ShahzadGit
command: update plan (part of "Edit specs, clarify, update plan and run /sp.tasks")
labels: ["academic-setup", "p3b", "plan", "master-grid", "placements"]
links:
  spec: specs/004-academic-setup/spec.md
  ticket: null
  adr: history/adr/0003-timetable-publish-and-clash-enforcement.md
  pr: null
files:
 - specs/004-academic-setup/plan.md
 - specs/004-academic-setup/research.md
 - specs/004-academic-setup/data-model.md
 - specs/004-academic-setup/contracts/p3b-period-grid.ts
 - specs/004-academic-setup/contracts/p3-timetable.ts
 - specs/004-academic-setup/quickstart.md
tests:
 - none (planning only)
---

## Prompt

Edit specs, clarify usning "/sp.clarify", update plan and run "/sp.tasks" (answers: practical = separate course; student sees whole section; pages move to /dashboard/admin/schedule/... with their own tabs)

## Response snapshot

- **research.md D9**:
  - No schema change: storage stays one `TimetableEntry` per day, and a placement (group + period + room + day set) is derived in `lib/timetable/placements.ts`.
  - The master grid is per session, level and shift.
  - `saveMasterGrid` reuses the P3 save transaction over all the grid's groups.
  - `publishSections` publishes clash-free sections and returns the refused ones.
  - `lib/timetable/period-grid.ts` builds the section, teacher-load and room views without day columns.
  - The student view loses the elective filter.
  - The pages move to `admin/schedule/*`, with redirects, STAFF middleware access and nav changes.
  - Alternatives rejected: a days[] column, a per-section editor with a repeat toggle, and all-or-nothing publishing.
- **plan.md**: adds the P3b phase row, key design item 9, the project structure, testing rows and the P3b risk.
- **Other docs**:
  - New contracts/p3b-period-grid.ts; p3-timetable.ts is marked as partly superseded.
  - quickstart.md gets P3b steps 1–13.
  - data-model.md gets a P3b note.

## Outcome

- ✅ Impact: P3b is designed with no migration, reusing the clash engine and the publish model (ADR-0003 still applies).
- 🧪 Tests: none.
- 📁 Files: see the list above.
- 🔁 Next prompts: /sp.tasks (PHR 019), then /sp.implement Phase 6b.
- 🧠 Reflection: keeping per-day rows means the engine, attendance and re-check code don't change; the rework is mostly UI and views.
