---
id: 006
title: Implementation Plan Generation
stage: plan
date: 2026-03-20
surface: agent
model: claude-opus-4-6
feature: 002-apply-online
branch: main
user: Shahzad Ahmed
command: /sp.plan
labels: ["implementation-plan", "data-model", "contracts", "research", "phases"]
links:
  spec: specs/002-apply-online/spec.md
  ticket: null
  adr: null
  pr: null
files:
  - specs/002-apply-online/plan.md
  - specs/002-apply-online/research.md
  - specs/002-apply-online/data-model.md
  - specs/002-apply-online/quickstart.md
  - specs/002-apply-online/contracts/lookup-data.ts
  - specs/002-apply-online/contracts/admission-window.ts
  - specs/002-apply-online/contracts/student-profile.ts
  - specs/002-apply-online/contracts/application.ts
  - specs/002-apply-online/contracts/admin-applications.ts
  - specs/002-apply-online/contracts/merit-list.ts
  - specs/002-apply-online/contracts/manual-entry.ts
tests:
  - none (planning phase only)
---

## Prompt

/sp.plan (no additional user input — invoked after spec production-readiness confirmation)

## Response snapshot

Generated complete implementation plan with Phase 0 (research) and Phase 1 (design & contracts) artifacts for the 002-apply-online feature.

**Artifacts produced:**
1. `plan.md` — Full implementation plan with 9 phases (A–I), technical context, constitution check (ALL PASS), project structure, 5 architectural decisions, and complexity tracking.
2. `research.md` — 10 research findings (R-1 through R-10) covering server action patterns, transaction strategy, CourseDiscipline join approach, dashboard aggregation, claim flow implementation, profile lock enforcement, merit list query strategy, form validation, navigation updates, and elective selection UI.
3. `data-model.md` — Complete schema change specification: 2 new enums (ApplicationSource, ClaimStatus), 3 new models (CourseDiscipline, ApplicationCourseSelection, ProfileClaimRequest), modifications to 8 existing models (Program, ProgramDiscipline, Student, Parent, AdmissionWindow, AdmissionApplication, Course, Discipline, User), and migration strategy with data migration scripts.
4. `quickstart.md` — Implementation order, key patterns (server action, validation schema, transactional bulk ops), and file checklist per phase.
5. `contracts/` — 7 contract files defining TypeScript types for all server actions: lookup-data (Programs, Disciplines, Courses, Sections, Sessions), admission-window (CRUD + lifecycle), student-profile (tabbed saves), application (browse, submit, view), admin-applications (dashboard, filtering, processing), merit-list (generation, approve top N), manual-entry (manual admission + claim flow).

**Implementation phases:**
- Phase A: Schema Migration (14+ changes in single migration)
- Phase B: Lookup Data CRUD (US1)
- Phase C: Student Profile (US3A)
- Phase D: Admission Windows (US2)
- Phase E: Student Application (US3, US4, US8)
- Phase F: Admin Application Management (US5, US6)
- Phase G: Manual Entry & Claim Flow (US5A)
- Phase H: Merit List (US7)
- Phase I: Dashboard & Navigation Updates

**Architectural decisions detected:**
- AD-1: Server Actions over API Routes
- AD-2: Single Migration for All Schema Changes
- AD-3: CourseCombination as Derived, Not Stored
- AD-4: ActionResult Pattern for Server Actions
- AD-5: Tabbed Profile with Independent Saves

Constitution check passed both pre-Phase 0 and post-Phase 1.

## Outcome

- ✅ Impact: Complete implementation plan with 9 phases, 10 research findings, full data model specification, 7 contract files, and quickstart guide. All constitution gates passed.
- 🧪 Tests: none (planning phase only)
- 📁 Files: 11 files created in specs/002-apply-online/
- 🔁 Next prompts: /sp.tasks to generate actionable task breakdown, or /sp.adr "server-actions-and-migration-strategy" to document architectural decisions
- 🧠 Reflection: The plan maps cleanly from the spec's 8 user stories to 9 implementation phases with clear dependencies. The existing codebase patterns (ActionResult, Zod validation, server actions) provide strong conventions to follow, reducing design decisions. The single-migration approach for 14 schema changes is justified by the interdependency of the changes.

## Evaluation notes (flywheel)

- Failure modes observed: The setup-plan.ps1 script resolved to specs/main/ instead of specs/002-apply-online/ (same branch-name issue as prior sessions). Workaround: used correct path directly. The update-agent-context.ps1 parsed the template plan (specs/main/plan.md) instead of the real one — parsed placeholder values but did not corrupt CLAUDE.md.
- Graders run and results (PASS/FAIL): Constitution check PASS (all 8 articles). Artifact completeness PASS — plan.md, research.md, data-model.md, quickstart.md, 7 contracts all generated. Cross-reference PASS — contract types align with spec FRs and data-model entities.
- Prompt variant (if applicable): Default /sp.plan invocation with no additional user input.
- Next experiment (smallest change to try): Fix setup-plan.ps1 to accept explicit feature name parameter to avoid branch-name-based resolution issues.
