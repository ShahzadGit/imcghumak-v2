---
id: 008
title: Clarify Student Dashboard Structure
stage: spec
date: 2026-02-24
surface: agent
model: claude-opus-4-6
feature: 001-role-based-auth
branch: 001-role-based-auth
user: architect
command: /sp.clarify
labels: ["dashboard", "student-status", "conditional-rendering", "ux-flow"]
links:
  spec: specs/001-role-based-auth/spec.md
  ticket: null
  adr: null
  pr: null
files:
  - specs/001-role-based-auth/spec.md
tests:
  - none
---

## Prompt

Since there will be various dashboards w.r.t students status, is this sitution is being handle in specs, if it really has to be...

## Response snapshot

Verified that the spec already covers status-based dashboard content via US8 (8 acceptance scenarios) and FR-030. Identified one implementation-level gap: the spec didn't specify whether the dashboard uses a single page with conditional rendering or separate sub-routes per status.

Clarified: Single `/dashboard/student` page with conditional sections based on `student.status` — ApplicationView for APPLICANT/REJECTED, AcademicView for ENROLLED, AlumniView for GRADUATED, StatusNoticeView for SUSPENDED/WITHDRAWN/EXPELLED. No separate sub-routes. Updated FR-030 to be explicit about the rendering pattern.

## Outcome

- ✅ Impact: FR-030 updated with explicit rendering strategy (single page, conditional sections)
- 🧪 Tests: none (spec-level clarification only)
- 📁 Files: specs/001-role-based-auth/spec.md
- 🔁 Next prompts: /sp.plan (update plan with US8 implementation details)
- 🧠 Reflection: Spec already had good coverage of what each status sees. The gap was only about how — single page vs sub-routes — which impacts task decomposition.

## Evaluation notes (flywheel)

- Failure modes observed: none
- Graders run and results (PASS/FAIL): N/A — spec clarification
- Prompt variant (if applicable): N/A
- Next experiment (smallest change to try): Proceed to plan update
