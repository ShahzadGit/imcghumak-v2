---
id: 004
title: Cross-Reference Review Gaps and Conflicts
stage: spec
date: 2026-03-20
surface: agent
model: claude-opus-4-6
feature: 002-apply-online
branch: main
user: Shahzad Ahmed
command: /sp.clarify
labels: ["cross-reference", "cnic-claim-flow", "startDate-visibility", "maxApplicationsPerStudent", "parent-student-relation", "applicationDate-removal"]
links:
  spec: specs/002-apply-online/spec.md
  ticket: null
  adr: null
  pr: null
files:
  - specs/002-apply-online/spec.md
tests:
  - none (spec clarification only)
---

## Prompt

Thouroughly review the specs, compare it with previous one & 'd:\React Projects\imcghumak-v2\specs\001-role-based-auth\spec.md' and with the current schema; find any ambiguities, gaps, conflicts and missing and disconnected parts; Think harder

## Response snapshot

Performed deep cross-reference analysis across 002-apply-online spec, 001-role-based-auth spec, and prisma/schema.prisma. Identified 5 significant issues and ran 5 clarification questions:

1. **CNIC uniqueness vs claim flow (CRITICAL)**: FR-010E enforces `Student.cnic @unique` but FR-031E's claim flow described creating a "temporary new profile" with the same CNIC — a direct contradiction. Resolved: No duplicate Student created during claim flow. ProfileClaimRequest model tracks claims. User has no Student record until claim resolved. New ProfileClaimRequest entity added to spec.
2. **startDate visibility gap**: US3 only filtered by `endDate >= today`, allowing students to see/apply to windows before their start date. Resolved: Windows visible only when `startDate <= today AND endDate >= today AND status = OPEN`. Updated US3, FR-016, FR-018, and edge cases.
3. **maxApplicationsPerStudent scope conflict**: Field stored per-window but enforced per-program — different windows could have conflicting values. Resolved: Moved from AdmissionWindow to Program model. Single value per program, enforced across all windows per session. Updated FR-001, FR-015, FR-022, US2, US3, and Program entity.
4. **Student.parentId orphaned FK (cross-spec)**: Schema had `parentId` on Student with index but no `@relation` to Parent. Parent model only linked to User. Resolved: Student.parentId → Parent.id relation (one parent, many students). Guardian fields remain separate for admission form data.
5. **Student.applicationDate redundancy**: Field on Student duplicated AdmissionApplication.applicationDate with no clear semantics for multi-application students. Resolved: Remove it — query earliest application date when needed.

Updated spec with: Session 2026-03-20 (c) with 5 Q&A entries, ProfileClaimRequest new entity, US5A scenarios 5-7 rewritten for claim flow without duplicates, FR-031E rewritten with ProfileClaimRequest details, new edge cases (pending claim blocks application, dual claim), Program entity updated (maxApplicationsPerStudent), AdmissionWindow entity updated (maxApplicationsPerStudent removed), Student entity updated (parentId relation documented), Non-Goals updated with all schema changes.

## Outcome

- ✅ Impact: Five cross-artifact conflicts/gaps resolved — CNIC uniqueness contradiction (critical), startDate visibility, maxApplicationsPerStudent scope, parent-student relation, applicationDate redundancy. Total new entities: 1 (ProfileClaimRequest). Total schema changes documented: 11.
- 🧪 Tests: none (spec clarification only)
- 📁 Files: specs/002-apply-online/spec.md updated
- 🔁 Next prompts: /sp.plan to generate implementation plan
- 🧠 Reflection: The CNIC uniqueness vs claim flow contradiction was the highest-severity find — it would have caused a runtime crash during registration. The cross-spec analysis (comparing 001 and 002 specs against the live schema) surfaced issues invisible from reading any single artifact alone. The parentId orphan was a schema-level defect that neither spec documented.

## Evaluation notes (flywheel)

- Failure modes observed: Single-artifact reviews missed cross-cutting issues. CNIC uniqueness conflict only visible when tracing the claim flow against the DB constraint. parentId orphan only visible when comparing schema relations against spec entity definitions.
- Graders run and results (PASS/FAIL): Manual review PASS — no unresolved placeholders, no contradictory statements remain, all updated sections consistent with clarified answers, ProfileClaimRequest fully specified.
- Prompt variant (if applicable): User-requested thorough cross-reference review with explicit "think harder" instruction.
- Next experiment (smallest change to try): Add automated cross-artifact consistency check that compares spec Key Entities against schema models for missing relations, orphaned FKs, and field mismatches.
