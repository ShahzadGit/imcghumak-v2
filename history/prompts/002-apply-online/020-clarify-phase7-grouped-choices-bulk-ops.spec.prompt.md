---
id: 020
title: Clarify Phase 7 Grouped Choices Bulk Ops
stage: spec
date: 2026-03-27
surface: agent
model: claude-opus-4-6
feature: 002-apply-online
branch: 002-apply-online
user: Shahzad Ahmed
command: /sp.clarify
labels: ["clarification", "phase7-extension", "bulk-operations", "grouped-applications", "admin-processing"]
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

I need to extend the features in the following phase:
Phase 7: US5, US6 — Admin Views & Processes Applications (Priority: P1)

Although this Phase has been implemented, but extension in following scenarios are needed:
1. Since a student applies for at most three disciplines in same application window or in different ones, the current system flow takes it as three different applications, but i think they should be treated as one.
   This would make the total and pending counts clear and non-ambigious. Similarly, the list will include only one row instead of three for a single applicant.
2. "Bulk Approve" and "Bulk Reject" Buttons visible but disabled with tooltip that select an "Specific Window to Enable". Make Pending as default status. Once selected they are Enabled. Arrange all rows as per obtainedMarks in a Window.
3. For Bulk Approve, only the 1st choice Preference will be selected. If there are any Applicant with 2nd or 3rd Choices they should be deselected (As these cases will be handled individually, after there 1st choice is handled/rejected). Prompt/Alert the user for confirmation with relevant informing Message box before going forward. Status changes for all the selected to APPROVED.
4. For Bulk Reject, only the 1st choice will be selected, 2nd choice will be selected if 1st is already rejected, as it might be low on merit list, Where Admin/Staff will enter "Remakrs" for rejection; which may be saved and communicated to Applicant on Portal. This will make the Application available to other Choices. Status Stays PENDING not Rejected
5. After the Approval of any choice, the other choices should not appear in the list of Pending cases. Any change of Choice will be made by Admin/Staff after receiving a manual request from Applicant
6. A Student will be Rejected if all three choices are rejected.
7. When an Admin/Staff views an Application, the "All Applications by Student" should come on top and Choices should be option box and "Approve" and "Reject" buttons shoulb be placed in this card.

As of my understanding I should enhance these requirements may be incomplete/disconnected therefore i should draft more elegent spces by using /sp.clarify -> /sp.plan -> /sp.tasks and then /sp.implement for this additions/enhancements; before implementing the upcoming Phases
But what do you suggest...?

## Response snapshot

Ran /sp.clarify with 5 targeted questions to resolve ambiguities in the Phase 7 extension scenarios. All 5 answered and integrated into spec.md:

1. **Application grouping model** → Query-level grouping (GROUP BY studentId + sessionId). No schema change. UI shows one row per student with nested choices.
2. **When REJECTED status is set** → Bulk reject sets individual application to REJECTED immediately. "Student fully rejected" is derived when all choices = REJECTED.
3. **Bulk approve selection logic** → Auto-select only preferenceOrder = 1 for the selected window. 2nd/3rd choices deselected, handled individually.
4. **Bulk reject remarks** → Single shared remark entered once, applied to all selected applications.
5. **Student portal visibility after approval** → Student sees all choices. Approved one highlighted, others show "Superseded" (derived label, not stored).

Updated sections: US5 (acceptance scenarios 1,4,6,7,8,9,10), US6 (rewritten with 10 scenarios), US8 (scenarios 3,6), FR-030/031/032/033/033A-D/042/043, Edge Cases (4 new entries), Clarifications session 2026-03-27.

## Outcome

- ✅ Impact: Resolved 5 critical ambiguities in Phase 7 extension; spec ready for /sp.plan
- 🧪 Tests: N/A (spec clarification, no code changes)
- 📁 Files: specs/002-apply-online/spec.md
- 🔁 Next prompts: /sp.plan for Phase 7 extension implementation planning, then /sp.tasks
- 🧠 Reflection: User's original 7 scenarios had conflicting state transitions (PENDING vs REJECTED in bulk reject). Clarification resolved this by making REJECTED immediate and "fully rejected" derived.

## Evaluation notes (flywheel)

- Failure modes observed: Scenario 4 contradicted Scenario 6 on rejection status — required explicit resolution
- Graders run and results (PASS/FAIL): Manual review PASS — all 5 clarifications integrated without contradicting existing spec
- Prompt variant (if applicable): N/A
- Next experiment (smallest change to try): N/A
