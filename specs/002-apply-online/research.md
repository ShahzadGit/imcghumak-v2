# Research: Apply Online — Admission Management System

**Date**: 2026-03-20 | **Spec**: `specs/002-apply-online/spec.md`

## Phase 0 Research Findings

No NEEDS CLARIFICATION items remain — all technical context resolved from existing codebase and spec clarifications.

### R-1: Server Action Patterns (Existing Codebase)

**Decision**: Follow the established Server Action pattern from `app/(dashboard)/dashboard/admin/users/actions.ts`.
**Rationale**: The codebase already has a mature pattern: `"use server"` directive, auth check via `auth()`, Zod schema validation, Prisma queries, `revalidatePath()`, and `ActionResult<T>` return type. Reusing this pattern ensures consistency and reduces learning curve.
**Alternatives considered**: API Routes (`app/api/`) — rejected because spec 001 doesn't use them for mutations; would introduce inconsistency.

### R-2: Prisma Transaction Pattern for Bulk Operations

**Decision**: Use `prisma.$transaction()` with interactive transactions for bulk approve/reject and manual entry (student + application in one operation).
**Rationale**: Spec requires atomic bulk operations (SC-009: "partial failures result in complete rollback"). Interactive transactions allow conditional logic within the transaction boundary.
**Alternatives considered**: Sequential mutations with manual rollback — fragile, violates SC-009.

### R-3: CourseDiscipline Many-to-Many Pattern

**Decision**: Explicit join model `CourseDiscipline` (not Prisma implicit many-to-many) with `courseId` + `disciplineId` + `@@unique` constraint.
**Rationale**: Explicit model allows future extension (e.g., adding `isActive`, `sortOrder`). Follows existing pattern where `ProgramDiscipline` is already an explicit join table.
**Alternatives considered**: Prisma implicit many-to-many (`Course @relation("CourseDisciplines") disciplines Discipline[]`) — less flexible, no future extensibility.

### R-4: Dashboard Stats Aggregation

**Decision**: Server-side aggregation using Prisma `groupBy` for dashboard stats. CourseCombination grouping uses raw SQL or application-level grouping of `ApplicationCourseSelection` records.
**Rationale**: `groupBy` handles Program→Discipline→Status counts efficiently. CourseCombination (unique elective set per application) requires joining `ApplicationCourseSelection` and grouping by the combination — Prisma's `groupBy` doesn't support this natively, so application-level grouping after fetching course selections is appropriate at this scale (~2000 students).
**Alternatives considered**: Database views or materialized tables — over-engineering for ~2000 users.

### R-5: CNIC Claim Flow Implementation

**Decision**: Claim detection happens during registration (in the auth signup flow). If CNIC matches a manual Student (userId = null), create `ProfileClaimRequest` instead of `Student`. Show claim status on student dashboard.
**Rationale**: Registration is the natural detection point. The existing signup action (`app/(auth)/signup/actions.ts`) already creates Student records — extend it to check for CNIC matches first.
**Alternatives considered**: Post-registration detection (student enters CNIC in profile) — too late, student already has a separate profile.

### R-6: Profile Lock Enforcement

**Decision**: Server-side status check in every profile save action. Client-side read-only rendering when `student.status !== 'APPLICANT'`.
**Rationale**: Security requires server enforcement (constitution Art. VI.3). Client-side is UX convenience only.
**Alternatives considered**: Middleware-level check — too coarse, would block all student routes.

### R-7: Merit List Query Strategy

**Decision**: Single query joining `AdmissionApplication` → `Student` → `AcademicRecord`, filtering by window ID and status = PENDING, ordering by `MAX(marksObtained)` descending, tie-breaking by `applicationDate` ascending.
**Rationale**: SC-005 requires <5 seconds for 500 applicants. A single indexed query with JOIN is well within this bound. The `@@index([studentId])` on AcademicRecord ensures the join is fast.
**Alternatives considered**: Separate queries + application-level sort — unnecessary complexity.

### R-8: Form Validation Strategy

**Decision**: Zod schemas in `lib/validations/` shared between client (React Hook Form `zodResolver`) and server (schema.parse in actions). One schema source, two validation points.
**Rationale**: Constitution Art. VI.2 requires client AND server validation. Shared schemas prevent drift. Matches existing pattern (`lib/validations/auth.ts`, `lib/validations/user.ts`).
**Alternatives considered**: Separate client/server schemas — maintenance burden, drift risk.

### R-9: Navigation Updates

**Decision**: Extend existing `lib/dashboard-navigation.ts` with new menu items for Admin academic management and admissions. Add student profile and admissions navigation.
**Rationale**: `dashboard-navigation.ts` (6KB) already defines role-based sidebar items. Adding entries here keeps navigation centralized.
**Alternatives considered**: Hardcoded navigation per page — violates DRY, inconsistent with existing approach.

### R-10: Elective Selection UI

**Decision**: Checkbox group for elective courses within the application form. Compulsory courses shown as disabled/checked. Real-time counter showing "Selected X of min-max electives."
**Rationale**: Simple, accessible (keyboard navigable checkboxes), matches the min/max validation model. shadcn Checkbox component provides proper ARIA support.
**Alternatives considered**: Drag-and-drop course selection — over-engineered for selecting 2-3 electives.
