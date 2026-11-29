# ADR-0002: Class-Group Teaching Unit, Assignment History and Timetable Data Model

- **Status:** Accepted
- **Date:** 2026-11-29
- **Feature:** 004-academic-setup
- **Context:**
  - **Requirements:**
    - Combined classes are allowed: one teacher teaches one course to students drawn from several sections in the same period. For electives, only the students who take the course attend (FR-043).
    - There may be only one active teacher per course-section (FR-041), with reassignment history kept (FR-042).
    - Period sets and rooms must be customisable (FR-050–FR-052).
  - **Problems in the current schema:**
    - `AssignedCourse @@unique([facultyId, courseId, sectionId, sessionId])` blocks reassigning a class from teacher X to Y and back to X.
    - `MonthlyAttendance` (feature 003) references `AssignedCourse` per section, so that row must stay per section.
    - `TimetableEntry` copies the teacher and stores times and room as free text. A reassignment can't carry over, and clashes can't be computed across different period sets (morning HSSC vs evening BS).

## Decision

- **Teaching unit:** `ClassGroup` (courseId, sessionId, isCombined, name?) plus `ClassGroupSection @@unique([courseId, sectionId, sessionId])`. Every course-section that is taught belongs to exactly one group. A normal class is a group with one section.
- **Membership is derived, never stored:**
  - For a compulsory course, members are all active enrollments in the member sections.
  - For an elective, members are students with an ACTIVE `RegisteredCourse` for it.

  Elective and discipline changes therefore update groups automatically.
- **Assignment history:** `AssignedCourse` stays as the per-section row, so attendance keeps working.
  - It gains `classGroupId` and `activeKey String? @unique`. `activeKey` is `"{course}:{section}:{session}"` while ACTIVE and null otherwise. The database then enforces one active teacher without a partial index.
  - The old 4-column unique is dropped and replaced by `@@index([facultyId, sessionId])`.
  - Reassign runs in one transaction: old rows become TRANSFERRED with `unassignedAt` set, new ACTIVE rows are created, and an audit row is written.
- **Time model:**
  - `PeriodSet(days Day[])` → `Period(startMinute, endMinute, isBreak, sortOrder)`.
  - `Shift` → `ShiftSchedule(shiftId, sessionId, periodSetId)`.
  - `Program.defaultShiftId` sets the default shift; `Section.shiftId` overrides it.
- **Rooms:** `RoomType` plus `Room @@unique([building, name])`. A room that is in use can be deactivated but never deleted.
- **Targets and limits:** `Course.weeklyPeriods` and `Course.needsConsecutivePeriods`, plus an `AcademicSettings` singleton (30 periods per week, 6 per day).
- **TimetableEntry reshaped:** classGroupId, sessionId, day, periodId, copied startMinute/endMinute, roomId, status, updatedById.
  - There is **no teacher column**; the teacher comes from the group's ACTIVE assignment.
  - The old table is renamed `timetable_entries_legacy`.
- **Combined class across different period sets:** every member section's period set must contain a non-break period with exactly the same minutes. Otherwise the save is refused.

## Consequences

### Positive

- A reassignment flows into the timetable and the dashboards automatically (FR-054).
- Clash checks compare minutes as integers across any period sets.
- Attendance (003) is unaffected, per-section history is kept, and X→Y→X reassignment is allowed.
- One model covers normal classes, combined classes and elective subsets.

### Negative

- Many more tables: ClassGroup, ClassGroupSection, PeriodSet, Period, Shift, ShiftSchedule, RoomType, Room, AcademicSettings.
- `activeKey` is a duplicated string that must be updated on every status change.
- Derived membership costs a query per view. Preloading the context reduces this.
- Merging sections into a combined group drops their DRAFT entries, which must be placed again.
- Reshaping `TimetableEntry` is destructive. This is mitigated because nothing writes to it today and the legacy table is kept.

## Alternatives Considered

- **Teacher stored only on `ClassGroup`:** attendance needs per-section rows, so history would be duplicated. Rejected.
- **One `AssignedCourse` row spanning several sections:** breaks `MonthlyAttendance` and the `sectionId` foreign key. Rejected.
- **A partial unique index written in raw SQL:** Prisma migrate treats it as drift. Rejected.
- **Keep the teacher copied on `TimetableEntry`:** goes stale after reassignment. Rejected.
- **Free-text "HH:mm" times:** string comparisons make overlap checks error-prone. Rejected.
- **A separate per-course target table:** more than needed, because each course already belongs to one level. Rejected.

## References

- Feature Spec: specs/004-academic-setup/spec.md (FR-040–FR-045, FR-050–FR-057)
- Implementation Plan: specs/004-academic-setup/plan.md
- Research: specs/004-academic-setup/research.md (D2; D3; D5, phases P2 and P3)
- Data Model: specs/004-academic-setup/data-model.md (P2, P3)
- Contracts: specs/004-academic-setup/contracts/p2-faculty-assignment.ts, specs/004-academic-setup/contracts/p3-timetable.ts
- Related ADRs: ADR-0003 (its publish model builds on this entry shape)
- Evaluator Evidence: history/prompts/004-academic-setup/006-academic-setup-adrs.misc.prompt.md
