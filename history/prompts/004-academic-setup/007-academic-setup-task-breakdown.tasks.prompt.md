---
id: 007
title: Academic Setup Task Breakdown
stage: tasks
date: 2026-11-29
surface: agent
model: claude-opus-5-5
feature: 004-academic-setup
branch: 004-academic-setup
user: ShahzadGit
command: /sp.tasks
labels: ["academic-setup", "tasks", "tdd", "migrations", "skill-annotations"]
links:
  spec: specs/004-academic-setup/spec.md
  ticket: null
  adr: history/adr/0001-roll-number-identity-and-counter.md, history/adr/0002-class-group-assignment-and-timetable-model.md, history/adr/0003-timetable-publish-and-clash-enforcement.md
  pr: null
files:
 - specs/004-academic-setup/tasks.md
 - history/prompts/004-academic-setup/007-academic-setup-task-breakdown.tasks.prompt.md
tests:
 - none run (planning); 16 test tasks defined (🧪), written before implementation
---

## Prompt

/sp.tasks Generate tasks.md for 004-academic-setup from plan.md, research.md, data-model.md and contracts/.
- Order: Setup → Foundation (permissions.ts + requirePermission/can, middleware longest-prefix + STAFF routes, AuditLog + writeAudit, lib/merit.ts extraction) → P0 → P1 → P2 → P3 → Polish. Each phase independently shippable, ending with its quickstart.md checks.
- Per phase: migration task first (pg_dump + preflight counts, backfill, prisma/rollbacks/*.down.sql), then lib/validations, server actions, UI, tests.
- Tests first for: clash engine (incl. <50 ms for 2,500 entries), roll-number allocation concurrency, format duplicate check, permission guards, and the 002 approval regression.
- Mark parallel tasks [P]; tag each task with its user story [US1..US8] and the FR it covers.
- Add a skill annotation per phase (/prisma-expert migrations & queries, /nextjs-api-generator actions, /nextjs-form-builder forms, /nextjs-component-generator + /accessibility-compliance grids, /vercel-react-best-practices timetable grid, /code-review-and-improve before each phase commit) plus a skill reference table at the end.

## Response snapshot

Generated tasks.md with 92 tasks in 7 phases:

| Phase | Tasks |
|---|---|
| Setup | 3 |
| Foundation | 12 |
| P0/US1 | 13 |
| P1/US2–US4 | 21 |
| P2/US5 | 10 |
| P3/US6–US8 | 28 |
| Polish | 5 |

- **Ordering and labels:** each phase starts with its migration task (pg_dump, preflight, backfill, rollback), then tests marked 🧪, then validations, actions, UI, seed, and finally a closing task that runs the quickstart checks, a code review and the commit. 16 test tasks cover the clash engine (with the 2,500-entry benchmark under 50 ms), roll-number concurrency via Promise.all, the format duplicate check, the permission matrix and route guards, and the 002 approval regression. Tasks carry [P], [US#] and FR references.
- **Skills:** each phase lists its skills, and a skill reference table maps skills to tasks.
- **Added tasks:** an admissions layout gating check (T010), a P1 preflight script for duplicate section names (T029), wiring of re-check triggers back into P1/P2 actions (T082), and the 003-attendance spec update after P2 (T058).
- **Other sections:** dependency graph, parallel examples, and an MVP-first strategy (P0 as the MVP; P2 unblocks 003).

## Outcome

- ✅ Impact: Ready for /sp.implement phase by phase (start with Setup + Foundation + P0).
- 🧪 Tests: 16 test-first tasks defined; none run.
- 📁 Files: tasks.md, this PHR.
- 🔁 Next prompts: optional /sp.analyze (cross-artifact consistency), then /sp.implement P0.
- 🧠 Reflection: The audit model is needed by Foundation code but created by the P0 migration. I kept them as separate tasks (T011/T016) so the Foundation phase stays migration-free.
