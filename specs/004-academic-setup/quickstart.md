# Quickstart: Manual checks for 004 Academic Setup

Run after each phase ships. Seed users: `admin@…` (ADMIN), a STAFF user, `faculty@…` (FACULTY), `student@…` (STUDENT). Passwords are in `prisma/seed.ts`.

```bash
npx prisma migrate dev        # applies the phase migration
npx prisma db seed            # adds period set, shifts, rooms, default format, sample cohort
npm run dev
npm test                      # Vitest: all suites green before manual checks
```

## P0 — Approval with electives, then enrollment

1. As STAFF, open `/dashboard/admin/admissions/applications` (it must load now, D7). Open a PENDING HSSC-I ICS application, change an elective (Physics → Statistics), approve. ✅ The status history shows the approval; the audit log has `APPLICATION_ELECTIVES_APPROVED`.
2. Try an elective count outside the discipline's min/max. ✅ Refused with the reason.
3. As that student, open My applications. ✅ The approved combination (with Statistics) is shown.
4. As STAFF, open `/dashboard/admin/academic-setup/enrollment`, filter ICS, tick 2 applicants, Confirm. ✅ Both are ENROLLED, enrolled in **the window's session**, and registered for compulsory courses + approved electives. No section, no roll number.
5. Confirm one of them again. ✅ "Already enrolled" for that item; the others in the batch still succeed.
6. As STAFF, try Reverse. ✅ Hidden or forbidden. As ADMIN, reverse an unsectioned one. ✅ Back to ADMITTED.
7. Regression: approve, reject, bulk approve and reprocess from 002 still behave as before (`npm test -- admin-applications`).

## P1 — Sectioning, pending list, roll numbers, formats

1. Seed or enroll 75 ICS students: 50 PHY+CS, 25 STAT+CS.
2. `/academic-setup/sectioning`, pick the session / HSSC-I / ICS. ✅ Two combination groups with counts.
3. FIRST_N 40 by merit → new section "ICS-A"; the remaining 10 → new "ICS-B"; STAT+CS → new "ICS-C". ✅ Preview first; counts 40/10/25.
4. Create a section named "ICS-A" again. ✅ Refused (name taken).
5. Mark one student pending (SECTION) without a reason. ✅ Refused. With a reason ✅ listed under Pending.
6. Generate roll numbers before locking. ✅ "Lock sectioning first". Lock, then generate ALPHABETICAL. ✅ 26ICS001…26ICS074 across all three sections; the pending student is skipped and listed.
7. Resolve the pending student into ICS-B and generate again. ✅ Gets 26ICS075. No one else changes.
8. Move a numbered student from ICS-A to ICS-C. ✅ Roll number unchanged.
9. Change discipline of 26ICS014 to PREMED with REISSUE. ✅ Gets the next 26PREMED serial; 26ICS014 is retired and never reused; the student is unsectioned in PREMED. Repeat with KEEP on another student. ✅ Keeps the number.
10. Change electives of a student within ICS. ✅ Roll number and section unchanged; registered courses updated.
11. Formats: as ADMIN set BS = YY+PROGRAM+DISCIPLINE+SERIAL. ✅ Live preview "26BSCS001". Set ADP = YY+DISCIPLINE+SERIAL while BS also has CS without PROGRAM… ✅ Refused, naming the program and code. As STAFF ✅ view only.
12. Concurrency: run `npm test -- roll-number` (two parallel generations on one scope). ✅ No duplicates; serials are contiguous.

## P2 — Teacher assignment and combined classes (ADMIN)

1. As STAFF open `/academic-setup/faculty-assignment`. ✅ Read-only, no pickers. As ADMIN ✅ the grid shows sections × courses.
2. Assign Physics/ICS-A → Teacher X, then → Teacher Y. ✅ History: X TRANSFERRED (with end date), Y ACTIVE. Assign back to X. ✅ Allowed (old unique removed).
3. Create a combined Statistics class for ICS-A + ICS-B with Teacher Z. ✅ Both cells show Z; the load panel counts it once.
4. Push a teacher over 30 periods per week. ✅ Highlighted, still saved.
5. Deactivate a teacher's user. ✅ Their cells are flagged for reassignment.

## P3 — Shifts, periods, rooms, timetable, publishing

1. `/academic-setup/periods`: create "HSSC Morning" P1–P7 with a break and "BS Evening". Add overlapping periods. ✅ Refused. Create shifts Morning and Evening, link them to the sets for the session, set HSSC's default = Morning, and set section "BS-I CS-E" to Evening.
2. `/academic-setup/rooms`: add room type "Computer Lab", rooms R-101, Lab-1 (Block A, floor 1). Duplicate name in the same building. ✅ Refused.
3. `/academic-setup/timetable?section=ICS-A`: place Physics (X) Mon P1, Room R-101. Open PREMED-A and place a course taught by X at Mon P1. ✅ Red TEACHER clash immediately; Save is disabled; a forced server save returns CLASH.
4. Place the combined Statistics class in one room. ✅ It appears in ICS-A and ICS-B, with no clash.
5. Place two electives of ICS-A at the same time with no shared students. ✅ Allowed. Make one student take both. ✅ STUDENT clash with count 1.
6. Schedule Physics 4 times with a target of 6. ✅ Warning "4 of 6".
7. Publish ICS-A. ✅ A warning lists ICS-B (combined); after publishing, the faculty and student dashboards show it.
8. Move an entry (teacher request), don't publish. ✅ The student still sees the old slot; the grid shows "Unpublished changes". Discard. ✅ Back to published.
9. Reassign Physics to Y in P2, then publish. ✅ Y sees it in My timetable; X no longer does.
10. Two browsers edit ICS-A; the second saves a now-clashing change. ✅ STALE or CLASH refusal with the current state.
11. Print the section, teacher and room views. ✅ One A4 landscape page each.
12. As an applicant student (not ENROLLED). ✅ No timetable item in nav; direct URL → forbidden.

## P3b — Period-wise master grid and Schedule menu (supersedes P3 steps 3–12)

1. Admin nav → **Schedule**. ✅ Tabs Periods & shifts, Rooms, Timetable; Academic Setup no longer shows them. Open `/dashboard/admin/academic-setup/timetable`. ✅ Redirects to `/dashboard/admin/schedule/timetable`. Log in as STAFF. ✅ Schedule is in the nav and works.
2. Timetable: pick the session, HSSC-I, Morning. ✅ One row per Morning section, columns P1–P7 with the break column, no day names.
3. In ICS-A P1 place Physics (X), R-101; days are preselected as all. ✅ The cell shows "Physics · X · R-101" with no days. In ICS-B P1 place Physics (X). ✅ Red TEACHER clash in both cells immediately; Save disabled; a forced server save returns CLASH.
4. Move ICS-B Physics to P3. ✅ Clash gone; all its days and room moved.
5. In ICS-A P6 place Physics Practical (X, target 2) in Lab-1: no days preselected; pick Tue, Thu. ✅ The cell shows "(Tue, Thu)" and the course counts 2. Place Physics Practical on Wed in ICS-A's P1 (Physics all days). ✅ SECTION (or STUDENT) clash naming Wed.
6. Place the combined Statistics class in ICS-A P4. ✅ It also appears in ICS-B's row, no clash.
7. Two electives of ICS-A in P5 with no shared students. ✅ Both shown in the cell. Make one student take both. ✅ STUDENT clash with count 1.
8. Save, then **Publish all**. ✅ The combined warning lists ICS-B; every clash-free section is published; a section with a flagged clash is listed as refused.
9. Log in as X → My timetable. ✅ ICS-A row "Physics 6 + Physics Practical 2 = 8", ICS-B row 6, grand total 14; no day columns, practical cell shows "Tue, Thu".
10. Log in as an ICS-A student who takes Physics but not Statistics. ✅ The whole ICS-A timetable, including Statistics and the practical; no other section reachable.
11. Move a placement, don't publish. ✅ Students still see the old one; the row shows "Unpublished changes". Discard. ✅ Back to published.
12. Print the section, teacher and room views. ✅ Period columns, one A4 landscape page each.
13. Two browsers edit the same grid; the second saves a now-clashing change. ✅ STALE or CLASH refusal with the current state.
