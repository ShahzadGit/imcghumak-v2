# ADR-0003: Timetable Publish Model and Clash Enforcement

- **Status:** Accepted
- **Date:** 2026-11-29
- **Feature:** 004-academic-setup
- **Context:**
  - Timetables are published per section (clarification Q2).
  - Students and faculty see only published timetables. Meanwhile Admin and Staff keep editing (teacher requests, room changes) without disturbing what is live (FR-060–FR-062).
  - Combined classes span sections, so publishing one section can affect another.
  - Hard clashes (teacher, room, section, student) must block saving, with live feedback within 1 second (SC-006).
  - Two people may edit at the same time.

## Decision

- **Two row sets in one table:** `TimetableEntry.status` is DRAFT or PUBLISHED, with `@@unique([classGroupId, day, startMinute, status])`. DRAFT rows are the complete working copy; PUBLISHED rows are the live snapshot.
- **The publish unit is the class group:**
  - Publishing section S copies DRAFT → PUBLISHED, in one transaction, for every group that includes S.
  - A combined group therefore publishes for its other member sections too.
  - The user is first shown those sections' names and must acknowledge them.
- **Discard** copies PUBLISHED → DRAFT for the same groups. A section has "unpublished changes" when DRAFT differs from PUBLISHED for any of its groups.
- **Clash engine:** a pure module, `lib/timetable/clash-engine.ts`, with no Prisma or React.
  - It sweeps each day's entries in time order to find overlaps.
  - Entries of the same group never clash with each other.
  - Student clashes are found by intersecting student sets.
  - Warnings: weekly target, teacher daily limit, consecutive periods, room capacity, inactive room, no teacher.
- **Enforced twice:**
  - The client runs the engine on a preloaded context, so feedback is instant.
  - The server rebuilds the context and runs the engine again **inside the save or publish transaction**. Any hard clash is refused with `CLASH`.
  - Publish checks the **mixed state**: other groups' PUBLISHED rows plus these groups' DRAFT rows.
- **Concurrency:** an optimistic `version` field, the latest `updatedAt` of the section's DRAFT rows. On a mismatch the save is refused with `STALE`, returning the current clashes.
- **Clashes are never stored.** After a reassignment, period change, room deactivation or elective change, they are simply computed again.
- "My timetable" reads only PUBLISHED rows.

## Consequences

### Positive

- The live timetable stays stable while edits continue, and discarding changes is simple.
- Both states use the same row shape, so there is no duplicate schema.
- One engine is unit-tested, benchmarked (under 50 ms for 2,500 entries), and shared by client and server.
- Because the server checks again, a clash-free timetable is guaranteed rather than just suggested by the UI.
- There are no stale clash flags to clean up.

### Negative

- A session can hold up to twice as many rows, and every query must filter by status.
- Publishing one section can publish changes in its combined partner sections. The warning and acknowledgement reduce the surprise.
- The client must preload a session-wide context (slim entries plus overlapping student sets), so the payload grows with the size of the session.
- Optimistic locking may refuse a save, and the user then has to redo it.

## Alternatives Considered

- **Separate `PublishedTimetable` snapshot tables:** double the schema for the same row shape. Rejected.
- **An `isPublished` flag on a single row:** can't hold a published version and a pending edit for the same slot. Rejected.
- **Whole-session versions:** ruled out by clarification Q2 (publish per section).
- **Publish unit = section only, splitting combined groups:** partner sections could show different times for the same class. Rejected.
- **Database exclusion constraints (btree_gist):** can't express the student and combined-class rules, and need a Postgres extension. Rejected.
- **A server-only check on every drop:** about 300 ms round trip per move, a worse experience. Rejected.
- **A pessimistic per-section edit lock:** locks left by users who walked away would block other staff. Rejected.

## References

- Feature Spec: specs/004-academic-setup/spec.md (FR-055–FR-062, SC-005, SC-006)
- Implementation Plan: specs/004-academic-setup/plan.md (risk 3: clash-check performance)
- Research: specs/004-academic-setup/research.md (D3 publish model, D4)
- Data Model: specs/004-academic-setup/data-model.md (P3)
- Contracts: specs/004-academic-setup/contracts/p3-timetable.ts
- Related ADRs: ADR-0002 (entry and class-group model)
- Evaluator Evidence: history/prompts/004-academic-setup/006-academic-setup-adrs.misc.prompt.md
