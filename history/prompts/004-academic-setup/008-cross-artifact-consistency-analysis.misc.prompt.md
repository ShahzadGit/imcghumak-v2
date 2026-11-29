---
id: 008
title: Cross-Artifact Consistency Analysis
stage: misc
date: 2026-11-29
surface: agent
model: claude-opus-5-5
feature: 004-academic-setup
branch: 004-academic-setup
user: ShahzadGit
command: /sp.analyze
labels: ["analyze", "consistency", "coverage", "constitution"]
links:
  spec: specs/004-academic-setup/spec.md
  ticket: null
  adr: null
  pr: null
files:
 - history/prompts/004-academic-setup/008-cross-artifact-consistency-analysis.misc.prompt.md
tests:
 - none (read-only analysis)
---

## Prompt

/sp.analyze (no arguments)

## Response snapshot

I ran a read-only analysis of spec.md, plan.md and tasks.md against the constitution. It produced 17 findings: 1 CRITICAL, 1 HIGH, 8 MEDIUM and 7 LOW.

- **CRITICAL:** constitution 7.8 requires screen reader testing of critical flows, and no task does it.
- **HIGH:** the P1 migration replaces Section's composite unique key with a global one. `admin/academic/sections/actions.ts:96,144` still uses `programLevelId_disciplineId_name`, and no task updates it, so the build would break.
- **MEDIUM:**
  - no way to resolve duplicate section names that the preflight check finds;
  - no warning for entries whose teacher has been deactivated;
  - FR-058 export is not covered;
  - retiring a roll number on withdrawal is not covered;
  - FR-053 requires a room on every entry, but `roomId` is nullable;
  - FR-051 says every program MUST have a default shift, but an edge case allows none;
  - AuditLog is added to the schema in Foundation but only migrated in P0;
  - FR-012 compulsory courses come only from the application's snapshot;
  - client-side validation is not stated.

Every one of the 47 FRs has at least one task (4 only partially); 92 tasks; no duplications. I recommended fixing the CRITICAL and HIGH findings before /sp.implement, and offered remediation edits.

## Outcome

- ✅ Impact: Found a build-breaking gap (section unique key) and a constitution gap before implementation.
- 🧪 Tests: none.
- 📁 Files: this PHR only (analysis is read-only).
- 🔁 Next prompts: approve remediation edits → commit → /sp.implement P0.
- 🧠 Reflection: Grepping the code for the composite-key names being dropped caught a break that reading the documents alone would have missed.
