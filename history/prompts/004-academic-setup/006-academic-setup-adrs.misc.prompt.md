---
id: 006
title: Academic Setup ADRs
stage: misc
date: 2026-11-29
surface: agent
model: claude-opus-5-5
feature: 004-academic-setup
branch: 004-academic-setup
user: ShahzadGit
command: /sp.adr
labels: ["adr", "roll-numbers", "class-groups", "timetable", "publish-model", "clash-engine"]
links:
  spec: specs/004-academic-setup/spec.md
  ticket: null
  adr: history/adr/0001-roll-number-identity-and-counter.md, history/adr/0002-class-group-assignment-and-timetable-model.md, history/adr/0003-timetable-publish-and-clash-enforcement.md
  pr: null
files:
 - history/adr/0001-roll-number-identity-and-counter.md
 - history/adr/0002-class-group-assignment-and-timetable-model.md
 - history/adr/0003-timetable-publish-and-clash-enforcement.md
 - specs/004-academic-setup/plan.md
 - history/prompts/004-academic-setup/006-academic-setup-adrs.misc.prompt.md
tests:
 - none (documentation only)
---

## Prompt

Do i need any short or no prompt for "/sp.tasks"

If ADSs are important and effective run them

(Invoked /sp.adr with: Create three ADRs for 004-academic-setup from specs/004-academic-setup/plan.md and research.md: (1) roll-number-identity-and-counter (D1), (2) timetable-assignment-combined-class-model (D2+D3 model), (3) timetable-publish-model (D3 publish + D4 server re-check/optimistic version))

## Response snapshot

Recommended a short /sp.tasks prompt (ordering, migrations first, tests first, [P]/[US] tags, skill annotations and reference table). The user then asked for the ADRs, so I created three clustered ADRs in the empty history/adr/:

- ADR-0001: roll-number identity, counter and format validation.
- ADR-0002: class-group unit, assignment history with activeKey, and the period/shift/room/entry model.
- ADR-0003: DRAFT/PUBLISHED publish model with the class group as unit, the pure clash engine enforced client-side and in the transaction, and optimistic version.

Each ADR passed the significance test, lists alternatives with reasons, and gives positive and negative consequences. plan.md now links all three instead of the old suggestions. No create-adr script exists in .specify/scripts/powershell, so the files were written by hand from .specify/templates/adr-template.md.

## Outcome

- ✅ Impact: Three ADRs record the long-lived data-model decisions before tasks are generated.
- 🧪 Tests: none (documentation).
- 📁 Files: 3 ADRs, plan.md ADR section, this PHR.
- 🔁 Next prompts: /sp.tasks (with the short prompt suggested).
- 🧠 Reflection: Clustered D2+D3 model into one ADR and D3 publish + D4 into another, because each pair would change together.
