---
id: 009
title: Apply Analysis Remediation
stage: misc
date: 2026-11-29
surface: agent
model: claude-opus-5-5
feature: 004-academic-setup
branch: 004-academic-setup
user: ShahzadGit
command: remediation of /sp.analyze findings
labels: ["analyze", "remediation", "spec", "tasks", "contracts"]
links:
  spec: specs/004-academic-setup/spec.md
  ticket: null
  adr: null
  pr: null
files:
 - specs/004-academic-setup/spec.md
 - specs/004-academic-setup/tasks.md
 - specs/004-academic-setup/research.md
 - specs/004-academic-setup/contracts/p0-enrollment.ts
 - specs/004-academic-setup/contracts/p3-timetable.ts
 - history/prompts/004-academic-setup/009-apply-analysis-remediation.misc.prompt.md
tests:
 - tsc --noEmit --strict specs/004-academic-setup/contracts/*.ts → passes
---

## Prompt

yes, apply the fixes with your defaults

## Response snapshot

Applied the defaults for every finding from analysis 008 except U2:

- **C1:** each phase's closing task now includes an NVDA screen-reader pass, and there is a general rule for it.
- **I1:** T030 now updates the existing section actions, validation and tests to the global name key.
- **I2:** T029 gains `--fix-section-names`, which renames duplicates to `{DISCIPLINECODE}-{name}` with a mapping report.
- **G1:** added a TEACHER_INACTIVE warning to the contract, research, and T062/T067, with `teacherActive` on SlotEntry.
- **G2:** print and save-as-PDF now count as export (FR-058, T081).
- **G3:** roll-number retirement on withdrawal is deferred to 005 (out of scope and an edge-case note).
- **I3:** a room is required on save (FR-053, contract `roomId: number`, T064, T076, T078).
- **I4:** FR-051 now says a default shift SHOULD exist.
- **F1:** the AuditLog model and writeAudit moved into P0 (now T014 and T016), and tasks were renumbered; still 92 in total (Foundation 10, P0 15).
- **U1:** enrollment registers the current compulsory courses plus approved electives (FR-012 already said this; updated research D8, contract P0, T018 and T024).
- **C2:** added a general rule that forms use zodResolver.
- **I5, I6:** spec FR-016 and the Course Schedule Target entity note.
- **G4, G5:** a lock-then-assign test case and the SC-004 timing check.
- **U3:** the PR body must link the spec and the task IDs.

U2 (FR-060 active-session note) is also added. A clarification bullet records these defaults.

## Outcome

- ✅ Impact: The CRITICAL and HIGH findings are resolved and the spec decisions are recorded. Ready for /sp.implement P0.
- 🧪 Tests: contracts type-check.
- 📁 Files: spec, tasks, research, 2 contracts, this PHR.
- 🔁 Next prompts: commit the planning artifacts → /sp.implement (Setup + Foundation + P0).
- 🧠 Reflection: Renumbering by order of appearance with a mapping kept the cross-references consistent. Phase ranges and parallel examples still needed a manual fix afterwards.
