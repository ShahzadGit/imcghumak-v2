---
id: 023
title: Fix clash message naming itself
stage: refactor
date: 2026-12-02
surface: agent
model: claude-opus-5-5
feature: 004-academic-setup
branch: 004-academic-setup
user: ShahzadGit
command: none
labels: ["academic-setup", "p3b", "timetable", "clash-engine", "bugfix", "seed-data"]
links:
  spec: specs/004-academic-setup/spec.md
  ticket: null
  adr: history/adr/0003-timetable-publish-and-clash-enforcement.md
  pr: null
files:
 - lib/timetable/clash-engine.ts
 - lib/timetable/placements.ts
 - specs/004-academic-setup/contracts/p3-timetable.ts
 - __tests__/unit/clash-engine.test.ts
 - __tests__/unit/placements.test.ts
tests:
 - npx vitest run → 28 files, 372 passed (3 new; they fail on the old code). One run had the whole-session benchmark over 50 ms while the DB suites ran in parallel; it passed 3 of 3 runs alone and on the full re-run.
 - npx tsc --noEmit → clean
 - eslint lib/timetable and the two tests → clean
 - The user's moves replayed against the dev DB with the real engine, before and after the fix
---

## Prompt

While test the MasterGrid I intentionally placed English of Section A for same period against English of Section B  for the same period. Although i removed it or moved it to Urdu block but it keeps the same error assuming same clash which does not exist. Moreover it is showing the combined workload to English and Urdu. inspect and find reason before fixing.

## Response snapshot

Investigation:
- I replayed the moves against the dev DB with the real engine:
  - Sections B (#75) and D (#76).
  - English-I has groups 19 and 20; Urdu-I has groups 23 and 24.
- **Data:** every English-I and Urdu-I group has the same ACTIVE teacher, "Sample Teacher (English)". The seed assigns `URD101: "ENG"` (prisma/seed.ts:498), and there is no Urdu teacher. This is why the teacher's load shows English and Urdu together. It also means that moving English onto an Urdu period is a real teacher clash.
- **Bug:** a clash pair's message is written from the first entry's side ("X already teaches <other>"). groupClashesByPlacement copied that same text to both placements. So the second placement's message named itself, for example "already teaches English-I (D)" shown on English-I (D) after it was moved onto the Urdu-I (B) period. This read as the old English clash still being there.
- **Remove:** the replay gives 0 clashes after Remove.

Fix:
- The engine now adds `otherMessage` for TEACHER, ROOM and SECTION clashes. It is the clash worded from the second entry's side and names the first entry's class. STUDENT clashes don't need it, because their message names both courses.
- groupClashesByPlacement uses `otherMessage` for `entryKeys[1]`.
- The contract type is updated.
- The seed is not changed: whether to add an Urdu teacher is the user's decision.

## Outcome

- ✅ Impact: each class in a clash names the class it clashes with. Moving English onto the Urdu period now reads "already teaches Urdu-I (B)".
- 🧪 Tests: 372/372 pass, with 3 new regression tests.
- 📁 Files: see the list above.
- 🔁 Next prompts: decide whether the seed should get an Urdu teacher (or reassign Urdu in Assignments); continue the T113 checks.
- 🧠 Reflection: a pair message written from one side must not be shown on the other side. Replaying the scenario against real data told the data cause (shared teacher) apart from the display bug.

## Evaluation notes (flywheel)

- Failure modes observed: one-sided message reused for both ends of a pair; seed data that looks like a bug (one teacher for two subjects).
- Graders run and results (PASS/FAIL): vitest PASS, tsc PASS, eslint PASS.
- Prompt variant (if applicable): null
- Next experiment (smallest change to try): null
