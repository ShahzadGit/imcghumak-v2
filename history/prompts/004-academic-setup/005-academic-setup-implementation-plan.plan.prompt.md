---
id: 005
title: Academic Setup Implementation Plan
stage: plan
date: 2026-11-29
surface: agent
model: claude-opus-5-5
feature: 004-academic-setup
branch: 004-academic-setup
user: ShahzadGit
command: /sp.plan
labels: ["academic-setup", "plan", "roll-numbers", "class-groups", "timetable", "clash-engine", "migration", "rbac"]
links:
  spec: specs/004-academic-setup/spec.md
  ticket: null
  adr: null
  pr: null
files:
 - specs/004-academic-setup/plan.md
 - specs/004-academic-setup/research.md
 - specs/004-academic-setup/data-model.md
 - specs/004-academic-setup/quickstart.md
 - specs/004-academic-setup/contracts/common.ts
 - specs/004-academic-setup/contracts/p0-enrollment.ts
 - specs/004-academic-setup/contracts/p1-sectioning-roll-numbers.ts
 - specs/004-academic-setup/contracts/p2-faculty-assignment.ts
 - specs/004-academic-setup/contracts/p3-timetable.ts
 - history/prompts/004-academic-setup/005-academic-setup-implementation-plan.plan.prompt.md
tests:
 - tsc --noEmit --strict on specs/004-academic-setup/contracts/*.ts → passes
---

## Prompt

/sp.plan Plan 004-academic-setup from specs/004-academic-setup/spec.md (clarified, final). Stack is fixed, no new frameworks: Next.js 15 App Router + React 19, Prisma 6 on PostgreSQL, Auth.js v5 (Role enum), Zod + react-hook-form, Tailwind 4, Vitest. Follow the patterns already used by admin/academic/* and 002-apply-online (server actions, role guards, lib/validations).

Deliver in 4 independently shippable phases, in this order:
  P0 Enrollment: approval fixes electives (extends the 002 approval screen) → confirm enrollment
  P1 Sectioning, pending list, roll numbers, roll-number formats, discipline/elective change
  P2 Faculty assignment and combined classes (ADMIN only)
  P3 Shifts, period sets, rooms, timetable with clash checks and publishing, My-timetable dashboards

Resolve these in research.md and data-model.md, checking every field name against prisma/schema.prisma first:
1. Roll numbers: today StudentEnrollment has @@unique([rollNumber, sessionId]), but the spec needs global, permanent uniqueness that carries forward across sessions. Decide where the roll number lives (Student vs enrollment), the counter table keyed by (admission year, program, discipline), how serials are allocated safely when two runs happen at once (transaction/locking), and how format templates are checked for possible duplicates.
2. Combined classes: how one course + one teacher + several sections (and, for electives, only the students who take it) maps onto AssignedCourse. Keep the rule of one active teacher per course-section.
3. TimetableEntry reshape: link entries to the assignment or combined class (no copied teacher), period-based slots, Room/RoomType, Shift → PeriodSet, and a published copy plus unpublished changes per section.
4. Clash engine: one pure, unit-tested module covering teacher, room, section and per-student clashes at overlapping clock times across period sets, plus the warnings. Run it live in the UI and again inside the save/publish transaction. Meet the 1-second feedback target (SC-006).
5. Migration of existing tables (StudentEnrollment, Section, AssignedCourse, TimetableEntry): data backfill, seed updates, and rollback.
6. Audit trail for the FR-070 events: reuse an existing history pattern or add a generic table.
7. Permission matrix: ADMIN vs STAFF for each action, enforced in server actions as well as the UI.

Produce: plan.md, research.md, data-model.md, contracts/ (server action inputs, outputs and errors per phase), quickstart.md (manual check for each phase). Include a constitution check, the top 3 risks (002 approval regression, migration of existing data, clash-check performance), and a testing strategy (Vitest for the clash engine, roll-number allocation, format checks and permission guards).

Out of scope: promotion (005), automatic timetable generation, holidays, fees, notifications.
Suggest ADRs (don't create them): roll-number identity and counter; timetable/assignment/combined-class model; publish model.

## Response snapshot

Produced plan.md, research.md (11 codebase facts, decisions D1–D8), data-model.md (per-phase Prisma changes), 5 type-checked contract files, and quickstart.md. Key decisions: Student.rollNumber @unique + never-reissued RollNumberRecord + RollNumberCounter allocated with an atomic upsert-increment (the row lock serialises runs); ClassGroup/ClassGroupSection as the teaching unit, AssignedCourse kept for attendance history with an activeKey @unique enforcing one active teacher, and the old faculty-course-section-session unique dropped (it blocked X→Y→X); TimetableEntry reshaped to group + period + room with DRAFT/PUBLISHED row sets and the class group as the publish unit; a pure clash engine run client-side with preloaded context and re-run in the save/publish transaction (mixed-state check on publish, optimistic version); a generic AuditLog; a permissions matrix with requirePermission/can. Found that middleware blocks STAFF from /dashboard/admin, so the plan adds longest-prefix matching and STAFF access to academic-setup and admissions/applications. Constitution check passes; 3 risks and the testing strategy are documented; 3 ADRs suggested.

## Outcome

- ✅ Impact: Plan complete; ready for /sp.tasks.
- 🧪 Tests: Contract files compile under tsc strict.
- 📁 Files: plan, research, data-model, quickstart, 5 contracts, this PHR.
- 🔁 Next prompts: /sp.adr (×3, on consent) → /sp.tasks (with skill annotations per phase).
- 🧠 Reflection: Checking the middleware and the existing unique constraints found two blockers the spec could not see: STAFF route access, and the X→Y→X reassignment being impossible.
