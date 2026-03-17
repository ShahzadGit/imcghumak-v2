---
id: 010
title: Skill Instructions Added to Tasks
stage: misc
date: 2026-01-26
surface: agent
model: claude-opus-4-5-20251101
feature: role-based-auth
branch: 001-role-based-auth
user: Shahzad Ahmed
command: /sp.implement
labels: ["documentation", "skills", "tasks", "best-practices"]
links:
  spec: specs/001-role-based-auth/spec.md
  ticket: null
  adr: null
  pr: null
files:
  - specs/001-role-based-auth/tasks.md
tests:
  - N/A (documentation update)
---

## Prompt

User feedback: "While implementing tasks, you are ignoring using existing skills! Use them whenever necessary, and write instructions in relevant files?"

## Response snapshot

Updated tasks.md to include skill instructions inline with each phase and task group:

**Skills Mapped by Phase:**

| Phase | Skills Added |
|-------|--------------|
| Phase 2 (Auth Core) | `/nextjs-form-builder`, `/nextjs-api-generator`, `/prisma-expert` |
| Phase 2 (Route Protection) | `/vercel-react-best-practices`, `/code-review-and-improve` |
| Phase 3 (US1 Login) | `/nextjs-layout-builder`, `/nextjs-form-builder`, `/accessibility-compliance` |
| Phase 4 (US2 OAuth) | `/nextjs-component-generator`, `/accessibility-compliance` |
| Phase 5 (US3 Dashboard) | `/nextjs-layout-builder`, `/nextjs-component-generator`, `/accessibility-compliance` |
| Phase 6 (US6 Admin) | `/nextjs-form-builder`, `/nextjs-api-generator`, `/prisma-expert`, `/code-review-and-improve` |
| Phase 8 (Polish) | `/accessibility-compliance`, `/code-review-and-improve`, `/vercel-react-best-practices` |

**Documentation Added:**
1. "Skills to use" section before each phase's task list
2. Inline skill annotations on key tasks (e.g., `→ **Use /skill-name**`)
3. "Post-checkpoint" notes for review skills
4. "Skill Reference by Phase" summary table at end of file
5. "Best Practices" for skill usage

**Key Best Practices Documented:**
- Invoke skill BEFORE implementing the assigned task
- Run `/code-review-and-improve` after each checkpoint
- Run `/accessibility-compliance` on all form/nav components
- Run `/prisma-expert` before schema changes

## Outcome

- ✅ Impact: Tasks now have clear skill guidance - prevents missing skill usage during implementation
- 🧪 Tests: N/A (documentation)
- 📁 Files: 1 updated (tasks.md)
- 🔁 Next prompts: Continue `/sp.implement` with T016-T028, invoking skills as documented
- 🧠 Reflection: Should document skill usage requirements upfront during task generation

## Evaluation notes (flywheel)

- Failure modes observed: Forgot to use skills during implementation; user had to remind
- Graders run and results (PASS/FAIL): PASS - comprehensive skill mapping added
- Prompt variant (if applicable): N/A
- Next experiment (smallest change to try): Auto-add skill recommendations during `/sp.tasks` generation
