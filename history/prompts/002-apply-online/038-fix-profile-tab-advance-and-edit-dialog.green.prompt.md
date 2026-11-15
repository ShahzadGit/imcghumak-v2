---
id: 038
title: Fix profile tab advance and edit dialog
stage: green
date: 2026-11-15
surface: agent
model: claude-opus-5-5
feature: 002-apply-online
branch: 002-apply-online
user: ShahzadGit
command: none
labels: ["student-profile", "bugfix", "react-hook-form", "tabs"]
links:
  spec: specs/002-apply-online/spec.md
  ticket: null
  adr: null
  pr: null
files:
 - components/dashboard/student/profile/ProfileTabs.tsx
 - components/dashboard/student/profile/AcademicRecordsTab.tsx
tests:
 - npx tsc --noEmit PASS
 - eslint on changed files PASS
 - Manual browser verification pending (user)
---

## Prompt

While test the admission portal as a student in url: http://localhost:3000/dashboard/student/profile
I notice following issues:
1. There are four tabs (Personal, Contact, Guardian, Academic Record) When a student saves a Personal data the data is saved but the screen does not move to the  next tab automatically, instead the user has to click on the tab.
2. When an Academic Record is added, and user clicks on the Edit button the modal does not load or display the already saved data. Which it should.

Fix the above without breaking the flow.

## Response snapshot

1. ProfileTabs was uncontrolled (`defaultValue`). Made it controlled; Personal/Contact/Guardian success now awaits the profile refresh and then advances to the next tab (Academic Records, the last tab, stays put). Awaiting matters because Radix unmounts inactive tabs and forms read defaultValues on mount. Error and CNIC-claim paths don't call onSaved, so they stay on the tab.
2. AcademicRecordDialog is always mounted; useForm defaultValues were captured once with record=null. Added a useEffect that resets the form from the selected record (or blank for Add) whenever the dialog opens, via a shared toFormValues helper using `??` so zero marks aren't dropped.

## Outcome

- ✅ Impact: Auto-advance after save; Edit dialog pre-fills saved data.
- 🧪 Tests: tsc + eslint pass; manual browser check pending.
- 📁 Files: 2 modified.
- 🔁 Next prompts: Verify in browser; commit.
- 🧠 Reflection: Both bugs were state-lifetime issues (uncontrolled tabs, mount-time defaultValues).

## Evaluation notes (flywheel)

- Failure modes observed: none
- Graders run and results (PASS/FAIL): tsc PASS, eslint PASS
- Prompt variant (if applicable): null
- Next experiment (smallest change to try): null
