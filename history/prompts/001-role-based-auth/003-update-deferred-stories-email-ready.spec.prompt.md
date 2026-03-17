---
id: 003
title: Update Deferred Stories for Email Service
stage: spec
date: 2026-02-06
surface: agent
model: claude-opus-4-5-20251101
feature: 001-role-based-auth
branch: 001-role-based-auth
user: developer
command: /sp.specify
labels: ["email-service", "user-registration", "password-recovery", "spec-update"]
links:
  spec: specs/001-role-based-auth/spec.md
  ticket: null
  adr: null
  pr: null
files:
  - specs/001-role-based-auth/spec.md
  - specs/001-role-based-auth/tasks.md
  - specs/001-role-based-auth/plan.md
tests:
  - none (specification update only)
---

## Prompt

Email service is setup, update specs for DEFERRED User stories

## Response snapshot

Updated the Role-Based Authentication specification to activate the previously deferred user stories:

**User Story 4 - User Registration**: Changed from "P3 - DEFERRED" to "P2 - Active"
- Users can now self-register with name, email, and password
- Welcome emails sent on successful registration
- Default role: STUDENT
- 9 new tasks added (T086-T094)

**User Story 5 - Password Recovery**: Changed from "P3 - DEFERRED" to "P2 - Active"
- Users can request password reset via email
- Secure, time-limited (1 hour), single-use tokens
- Security: no email enumeration (same message for valid/invalid emails)
- 12 new tasks added (T095-T106)

**Changes made:**
- spec.md: Updated US4 and US5 from DEFERRED to Active status
- spec.md: Added new functional requirements FR-024 through FR-027
- spec.md: Updated assumptions (email service available)
- spec.md: Removed deferred stories from Out of Scope
- spec.md: Added new edge cases for registration and password recovery
- tasks.md: Added Phase 9 (US4 - Registration) with 9 tasks
- tasks.md: Added Phase 10 (US5 - Password Recovery) with 12 tasks
- tasks.md: Updated user story mapping and task summary
- plan.md: Updated notes and verification checklist

## Outcome

- ✅ Impact: Enabled self-service registration and password recovery features
- 🧪 Tests: N/A (specification update only)
- 📁 Files: 3 files modified (spec.md, tasks.md, plan.md)
- 🔁 Next prompts: /sp.implement to execute Phase 9 and Phase 10 tasks
- 🧠 Reflection: Email service (lib/email.ts with nodemailer) was already implemented, enabling these deferred features

## Evaluation notes (flywheel)

- Failure modes observed: None
- Graders run and results (PASS/FAIL): N/A
- Prompt variant (if applicable): Standard /sp.specify update flow
- Next experiment (smallest change to try): Consider running /sp.analyze to verify consistency across updated artifacts
