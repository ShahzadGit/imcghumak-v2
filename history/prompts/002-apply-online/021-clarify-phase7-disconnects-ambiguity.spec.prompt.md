---
id: 021
title: Clarify Phase 7 Disconnects and Ambiguity
stage: spec
date: 2026-03-28
surface: agent
model: claude-opus-4-6
feature: 002-apply-online
branch: 002-apply-online
user: Shahzad Ahmed
command: /sp.clarify
labels: ["clarification", "phase7-extension", "disconnectivity", "merit-sorting", "derived-status", "concurrency"]
links:
  spec: specs/002-apply-online/spec.md
  ticket: null
  adr: null
  pr: null
files:
  - specs/002-apply-online/spec.md
tests:
  - null
---

## Prompt

find any diconnectivity or ambiguity in the latest added features

## Response snapshot

Ran /sp.clarify focused on disconnectivities in the Phase 7 extension features added in the previous session. Found and resolved 5 gaps:

1. **Which AcademicRecord for merit sorting** → Highest percentage (marksObtained / totalMarks) from student's best record. Same formula across admin list, bulk ops, and merit list.
2. **Derived student-level status for grouped row** → Priority-based: APPROVED > PENDING > REJECTED. First match wins.
3. **Superseded applications DB status** → Stays PENDING in DB. "Superseded" derived at query time. Fully reversible if approval is undone.
4. **Bulk operations on OPEN vs CLOSED windows** → Allowed on both. No window status restriction. Consistent with individual approve/reject.
5. **Concurrent bulk operations** → Skip already-processed applications. Report "N processed, M skipped." No distributed locking.

Updated sections: US6.4, FR-031, FR-033, FR-033C, FR-037, Edge Cases (1 new), Clarifications session 2026-03-28.

## Outcome

- ✅ Impact: Resolved 5 disconnectivities in Phase 7 extension; spec now internally consistent
- 🧪 Tests: N/A (spec clarification, no code changes)
- 📁 Files: specs/002-apply-online/spec.md
- 🔁 Next prompts: /sp.plan for Phase 7 extension implementation planning
- 🧠 Reflection: Key disconnect was merit sorting source — AcademicRecord ambiguity would have caused implementation confusion. Superseded DB status question prevented a data integrity issue.

## Evaluation notes (flywheel)

- Failure modes observed: Original spec used vague "most recent/relevant degree" for merit — needed concrete formula
- Graders run and results (PASS/FAIL): Manual review PASS — all 5 clarifications consistent with prior session answers
- Prompt variant (if applicable): N/A
- Next experiment (smallest change to try): N/A
