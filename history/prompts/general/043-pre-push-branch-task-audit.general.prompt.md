---
id: 043
title: Pre-Push Branch and Task Audit
stage: general
date: 2026-11-21
surface: agent
model: claude-opus-5-5
feature: none
branch: 002-apply-online
user: ShahzadGit
command: none
labels: ["git", "audit", "tasks", "pre-push"]
links:
  spec: specs/002-apply-online/spec.md
  ticket: null
  adr: null
  pr: null
files:
 - history/prompts/general/043-pre-push-branch-task-audit.general.prompt.md
tests:
 - npx tsc --noEmit (exit 0)
 - npx vitest run (11 files, 157 tests passed)
---

## Prompt

before i push this to a new repository confirm the following:
1. Is every branch added to main
2. Are the tasks of the current branch completed or they need refinements.

## Response snapshot

1. Yes. `git branch --no-merged main` is empty; 001-role-based-auth and 002-apply-online (945d278) are both fully merged, and main is at the same commit as 002-apply-online.
2. All tasks are checked off: 001 has 149/149 and 002 has 112/112. tsc is clean and 157/157 tests pass. Refinements found that are not in the task list: seed data for StudentEnrollment/AdmissionWindow/AdmissionApplication is not restored; the admin/faculty/parent/staff dashboards use placeholder stats (TODOs); profile-field additions were deferred to a future 003 branch (PHR 034). Uncommitted items: 3 PHRs (040-042), settings.local.json (should not be pushed), and migration_lock.toml (line-ending change only). There is also an empty specs/main dir, which git does not track.

## Outcome

- ✅ Impact: Confirmed the repo is ready to push and listed the open refinements.
- 🧪 Tests: tsc passed; vitest 157/157 passed.
- 📁 Files: Only this PHR.
- 🔁 Next prompts: Commit the PHRs, decide on settings.local.json/.gitignore, add the new remote, and push.
- 🧠 Reflection: A fully checked-off tasks.md does not cover seed data or the dashboard placeholders.

## Evaluation notes (flywheel)

- Failure modes observed: none
- Graders run and results (PASS/FAIL): tsc PASS, vitest PASS
- Prompt variant (if applicable): n/a
- Next experiment (smallest change to try): n/a
