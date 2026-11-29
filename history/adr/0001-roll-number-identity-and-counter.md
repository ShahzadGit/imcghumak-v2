# ADR-0001: Roll-Number Identity, Allocation Counter and Format Validation

- **Status:** Accepted
- **Date:** 2026-11-29
- **Feature:** 004-academic-setup
- **Context:** The spec (FR-025–FR-032) requires roll numbers that:
  - are permanent and globally unique;
  - are never reissued once retired;
  - carry forward across sessions and promotions.

  The default format is YY+DISCIPLINE+SERIAL (e.g. 26ICS001), and Admin can customise it per program. The serial runs across a whole discipline intake, so overflow sections and late admissions take the next serial without anyone being renumbered.

  The existing schema stores `StudentEnrollment.rollNumber` with `@@unique([rollNumber, sessionId])`, which only guarantees uniqueness within one session. Staff may run generation for the same scope at the same moment, so allocation must be safe against races.

## Decision

- **Identity:** the current number lives on `Student.rollNumber String? @unique`, because it belongs to the person, not the session. `StudentEnrollment.rollNumber` stays as a per-session copy. Its existing unique is kept; it is implied by global uniqueness.
- **Never reissued:** every issued number is a row in `RollNumberRecord`, with these fields: `rollNumber @unique`, studentId, admissionYear, programId, disciplineId, serial, issuedAt, retiredAt, retireReason, isLegacy. Retired rows stay in the table, so the unique index forbids reuse.
- **Counter:** `RollNumberCounter @@unique([admissionYear, programId, disciplineId])` with a `lastSerial` column.
  - Serials are allocated inside an interactive `prisma.$transaction` via `upsert … update: { lastSerial: { increment: n } }`.
  - The Postgres row lock serialises concurrent runs, and the returned value gives the block `[last-n+1 … last]`.
  - If two runs create the counter at once, the loser gets P2002 and retries once.
  - The `RollNumberRecord` unique index is the final backstop.
- **Admission year:** the start year of the session of the student's first enrollment. It is reused on REISSUE after a discipline change.
- **Format:** `RollNumberFormat` per program, with these fields:
  - `tokens Json` (an ordered list of YY | PROGRAM | DISCIPLINE | SERIAL);
  - separator;
  - serialWidth (2–6);
  - startSerial.

  A program with no row uses the default.
- **Duplicate-proof validation** (pure function `validateFormat`):
  - YY, DISCIPLINE and SERIAL are required.
  - Each token may appear at most once.
  - A format without PROGRAM is refused if another program without PROGRAM shares a discipline code. The error names the program and the code.

## Consequences

### Positive

- Global uniqueness and "never reissued" are guaranteed by the database, not by code remembering to check.
- Promotion (005) needs no renumbering: later enrollments copy `Student.rollNumber`.
- Locking is simple, standard Postgres. No advisory locks, sequences or SERIALIZABLE retries.
- Late admissions and resolved pending students get the next serial, and no one else's number changes.
- The format check is a pure function that is easy to unit test.

### Negative

- Three new tables, plus a per-session copy that must be kept in sync.
- The counter's row lock serialises generation per scope. This is acceptable because runs are rare and short.
- Legacy numbers (e.g. seed "2025-001") don't fit any format. They are kept as `isLegacy` with an empty scope, and collisions need fixing by hand.
- The format check is conservative and may refuse formats that would be safe in practice.

## Alternatives Considered

- **Roll number only on `StudentEnrollment`:** unique only per session, and every promotion copies the number and risks drift. Rejected.
- **A Postgres sequence per scope:** scopes are too many and created on the fly, and each new sequence needs DDL at runtime. Rejected.
- **`SELECT max(serial)+1`:** races when two runs happen at once. Rejected.
- **SERIALIZABLE isolation:** retry storms, and awkward to use from Prisma. Rejected.
- **Section-based serials (YY+SECTION+SERIAL):** breaks when students move sections, and the user chose a discipline-wide serial. Rejected.

## References

- Feature Spec: specs/004-academic-setup/spec.md (FR-025–FR-033, Clarifications 2026-11-29)
- Implementation Plan: specs/004-academic-setup/plan.md
- Research: specs/004-academic-setup/research.md (D1; D5, phase P1)
- Data Model: specs/004-academic-setup/data-model.md (P1)
- Contracts: specs/004-academic-setup/contracts/p1-sectioning-roll-numbers.ts
- Related ADRs: none
- Evaluator Evidence: history/prompts/004-academic-setup/006-academic-setup-adrs.misc.prompt.md
