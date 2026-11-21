---
id: 041
title: Check GitHub Remote Link
stage: general
date: 2026-11-21
surface: agent
model: claude-opus-5-5
feature: none
branch: 002-apply-online
user: ShahzadGit
command: none
labels: ["git", "github", "remote"]
links:
  spec: null
  ticket: null
  adr: null
  pr: null
files:
 - history/prompts/general/041-check-github-remote-link.general.prompt.md
tests:
 - none
---

## Prompt

Is this project linked to a repository on github.com

## Response snapshot

Yes. `origin` points to https://github.com/ShahzadGit/imcghumak.git (fetch and push). No local branch (main, 001-role-based-auth, 002-apply-online) has an upstream tracking branch set. The remote is the original `imcghumak` repo, not a separate v2 repo, so pushing from this v2 copy would land on the original repo; per the local-only workflow, nothing is pushed.

## Outcome

- ✅ Impact: Confirmed remote configuration; no changes made to git state.
- 🧪 Tests: none
- 📁 Files: Only this PHR was added.
- 🔁 Next prompts: Decide whether to repoint origin to a new v2 repo or remove it.
- 🧠 Reflection: The remote URL matches the original repo, which matters given the no-push rule.

## Evaluation notes (flywheel)

- Failure modes observed: none
- Graders run and results (PASS/FAIL): n/a
- Prompt variant (if applicable): n/a
- Next experiment (smallest change to try): n/a
