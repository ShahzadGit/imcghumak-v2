---
id: 047
title: Branch Per Module Workflow Advice
stage: general
date: 2026-11-21
surface: agent
model: claude-opus-5-5
feature: none
branch: main
user: ShahzadGit
command: none
labels: ["git", "workflow", "branching"]
links:
  spec: null
  ticket: null
  adr: null
  pr: null
files:
 - history/prompts/general/047-branch-per-module-workflow-advice.general.prompt.md
tests:
 - none
---

## Prompt

before pushing to github, just tell me if i am correct. That i am working on different branches, like two as of now, as conidering them as software modules and merging them to main. Later if i need any improvements or refinements i check in to the same branch and do the spec changes and refine and merge it to main. Is it a good idea to keep the branches live and switch among them. Be concise and simple in wording.

## Response snapshot

Mostly correct: one branch per module that is merged into main is good practice. Reusing an old branch for refinements is risky because it falls behind main, which causes conflicts and can bring back old code. Better: create a new short-lived branch from the latest main for each refinement (e.g. 002-apply-online-v2), update the same specs/002-apply-online folder there, and merge it. If reusing an old branch, first merge main into it. Keep the old branches as history if you like, but don't work on them long-term.

## Outcome

- ✅ Impact: Clarified the branching workflow.
- 🧪 Tests: none
- 📁 Files: Only this PHR.
- 🔁 Next prompts: Push to the new GitHub repo.
- 🧠 Reflection: The user's module mental model fits; branches should stay short-lived.

## Evaluation notes (flywheel)

- Failure modes observed: none
- Graders run and results (PASS/FAIL): n/a
- Prompt variant (if applicable): n/a
- Next experiment (smallest change to try): n/a
