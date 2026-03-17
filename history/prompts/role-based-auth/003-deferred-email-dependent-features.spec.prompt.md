---
id: 003
title: Deferred Email-Dependent Features
stage: spec
date: 2026-01-26
surface: agent
model: claude-opus-4-5-20251101
feature: role-based-auth
branch: 001-role-based-auth
user: Shahzad Ahmed
command: /sp.specify
labels: ["specification", "update", "deferred", "email", "admin-accounts"]
links:
  spec: specs/001-role-based-auth/spec.md
  ticket: null
  adr: null
  pr: null
files:
  - specs/001-role-based-auth/spec.md
  - specs/001-role-based-auth/plan.md
  - specs/001-role-based-auth/checklists/requirements.md
tests:
  - N/A (specification update)
---

## Prompt

User clarified: "In 'User Story 4' we are registering new users. It requires an Email delivery service, which is not in place yet, but will be implemented later on. For now admin-created accounts will be focused."

## Response snapshot

Updated specification and plan to defer email-dependent features:

**Deferred to Future Iteration**:
- User Story 4 (Self-Registration) - P2 → P3 DEFERRED
- User Story 5 (Password Recovery via email) - P2 → P3 DEFERRED
- FR-007, FR-010, FR-011 - Marked as deferred
- SC-002, SC-003 - Marked as deferred
- Phase 7 (Password Recovery) - Entire phase deferred
- Phase 3 tasks: signup page, forgot password page - Deferred

**Priority Elevations**:
- User Story 6 (Admin User Management) - P2 → P1 CRITICAL
  - Now the PRIMARY mechanism for user account creation

**New Requirements Added**:
- FR-023: Admin password reset capability
- SC-011: Admin user creation time target (<2 min)
- SC-012: Admin password reset time target (<30 sec)
- Phase 6.6: Implement admin password reset for users

**Interim Solutions Documented**:
- All user accounts created by administrators
- Password resets handled by administrators manually
- Google OAuth users auto-register with Student role (can be promoted by Admin)

## Outcome

- ✅ Impact: Spec and plan updated to reflect deferred features and interim solutions
- 🧪 Tests: N/A (specification update)
- 📁 Files: 3 updated (spec.md, plan.md, requirements.md)
- 🔁 Next prompts: `/sp.tasks` to generate implementation tasks with updated scope
- 🧠 Reflection: Clear scope reduction with documented interim solutions and future implementation notes

## Evaluation notes (flywheel)

- Failure modes observed: None
- Graders run and results (PASS/FAIL): PASS - all updates consistent across spec, plan, and checklist
- Prompt variant (if applicable): N/A
- Next experiment (smallest change to try): N/A
