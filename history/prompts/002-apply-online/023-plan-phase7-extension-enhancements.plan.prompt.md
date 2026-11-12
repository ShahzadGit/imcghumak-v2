---
id: 023
title: Plan Phase 7 Extension Enhancements
stage: plan
date: 2026-03-28
surface: agent
model: claude-opus-4-6
feature: 002-apply-online
branch: 002-apply-online
user: Shahzad Ahmed
command: /sp.plan
labels: ["planning", "phase7-extension", "grouped-view", "bulk-operations", "merit-sorting", "superseded"]
links:
  spec: specs/002-apply-online/spec.md
  ticket: null
  adr: null
  pr: null
files:
  - specs/002-apply-online/plan.md
  - specs/002-apply-online/research.md
tests:
  - null
---

## Prompt

Plan the newly incorporated feature enhancements, keep the already plans intact, if any change, in the existing plan, is mandatory do ask?

## Response snapshot

Restored existing plan from git (setup-plan.ps1 had overwritten it with template). Added Phase J — Admin Application Processing Extensions with 7 sub-phases:

- **J.1**: Grouped applicant view (query-level GROUP BY studentId + sessionId)
- **J.2**: Dashboard counts reflect unique students (DISTINCT studentId)
- **J.3**: Merit-based sorting (MAX marksObtained/totalMarks percentage)
- **J.4**: Preference-aware bulk operations (auto-select preferenceOrder=1, concurrent skip)
- **J.5**: Superseded choice hiding (NOT EXISTS subquery for approved students)
- **J.6**: Application detail card redesign (radio buttons + approve/reject at top)
- **J.7**: Student portal updates (rejection remarks, superseded labels)

No changes to existing Phases A-I. 3 new architectural decisions (AD-6, AD-7, AD-8). 5 new research findings (R-11 through R-15). Constitution re-check passed. Implementation order: J.1 → J.5 → J.2 → J.3 → J.6 → J.4 → J.7.

Key: No schema changes needed — all enhancements are query-level and UI-level modifications to existing Phase F code.

## Outcome

- ✅ Impact: Complete implementation plan for Phase 7 extension; existing plan preserved
- 🧪 Tests: N/A (planning phase, no code changes)
- 📁 Files: specs/002-apply-online/plan.md, specs/002-apply-online/research.md
- 🔁 Next prompts: /sp.tasks to generate implementation tasks for Phase J
- 🧠 Reflection: User explicitly requested preserving existing plans — restored from git after setup-plan.ps1 overwrote with template. Phase J is purely additive with no schema changes, making it a clean extension.

## Evaluation notes (flywheel)

- Failure modes observed: setup-plan.ps1 overwrites existing plan with template — need to restore from git first
- Graders run and results (PASS/FAIL): Manual review PASS — existing Phases A-I intact, Phase J consistent with spec clarifications
- Prompt variant (if applicable): N/A
- Next experiment (smallest change to try): N/A
