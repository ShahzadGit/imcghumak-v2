---
id: 010
title: Add Skill Annotations to Tasks
stage: misc
date: 2026-03-22
surface: agent
model: claude-opus-4-6
feature: 002-apply-online
branch: main
user: Shahzad Ahmed
command: remediate
labels: ["skills", "tasks", "process-improvement", "feedback"]
links:
  spec: specs/002-apply-online/spec.md
  ticket: null
  adr: null
  pr: null
files:
  - specs/002-apply-online/tasks.md
tests:
  - none (artifact improvement only)
---

## Prompt

I do not see any mention of using the available skills as done in previous auth-tasks, It was also mentioned in CLAUDE.md. Review if the avaiable skills are worthwhile for the current tasks, and do they need to be mentioned here...

## Response snapshot

Reviewed the 001-role-based-auth/tasks.md pattern (established after PHR 010 feedback) and found 002-apply-online/tasks.md had zero skill annotations. Added:

1. **"Skills to use:" lines** — added to all 11 phases with specific skill recommendations:
   - Phase 1: None (pure Zod schemas)
   - Phase 2: `/prisma-expert` for schema migration
   - Phase 3–9: Phase-specific combinations of `/prisma-expert`, `/nextjs-form-builder`, `/nextjs-component-generator`, `/nextjs-api-generator`, `/nextjs-layout-builder`, `/accessibility-compliance`
   - Phase 10: `/accessibility-compliance`, `/code-review-and-improve`, `/vercel-react-best-practices`
   - Phase 11: `/prisma-expert` for test setup

2. **Skill Reference by Phase table** — consolidated mapping of all phases to primary skills with task ranges

3. **Best Practices section** — 5 rules for skill invocation order and timing

Also saved a feedback memory to prevent this gap in future task generation.

## Outcome

- ✅ Impact: tasks.md now has full skill coverage matching auth pattern. Skills will be properly invoked during `/sp.implement`.
- 🧪 Tests: None (process improvement)
- 📁 Files: 1 file modified (tasks.md)
- 🔁 Next prompts: `/sp.implement` to begin execution
- 🧠 Reflection: This was a known feedback item (PHR 010 from auth feature). The gap occurred because `/sp.tasks` skill template doesn't include skill annotation as a step. Saved feedback memory to catch this automatically in future task generation.

## Evaluation notes (flywheel)

- Failure modes observed: /sp.tasks skill doesn't prompt for skill annotations — relies on memory/CLAUDE.md awareness
- Graders run and results (PASS/FAIL): Pattern match PASS — all 11 phases annotated, reference table complete
- Prompt variant (if applicable): User noticed gap and prompted review
- Next experiment (smallest change to try): Consider adding skill annotation step to /sp.tasks skill template itself
