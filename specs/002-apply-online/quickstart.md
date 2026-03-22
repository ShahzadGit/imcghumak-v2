# Quickstart: Apply Online — Admission Management System

**Date**: 2026-03-20 | **Spec**: `specs/002-apply-online/spec.md` | **Plan**: `specs/002-apply-online/plan.md`

## Prerequisites

- Spec 001 (role-based auth) fully implemented
- PostgreSQL database running with current schema
- Prisma client generated (`npx prisma generate`)
- At least one Admin user seeded

## Implementation Order

```
Phase A: Schema Migration (foundation — no UI)
   ↓
Phase B: Lookup Data CRUD (US1 — Admin academic management)
   ↓
Phase C: Student Profile (US3A — tabbed profile)
   ↓
Phase D: Admission Windows (US2 — Admin opens windows)
   ↓
Phase E: Student Application (US3, US4, US8 — browse, apply, view outcomes)
   ↓
Phase F: Admin Application Mgmt (US5, US6 — dashboard, filtering, processing)
   ↓
Phase G: Manual Entry & Claim (US5A — manual admission + CNIC claim)
   ↓
Phase H: Merit List (US7 — merit generation + bulk approve)
   ↓
Phase I: Dashboard & Navigation Updates
```

## Quick Commands

```bash
# After schema changes (Phase A):
npx prisma migrate dev --name 002-apply-online
npx prisma generate

# Run the dev server:
npm run dev

# Check types:
npx tsc --noEmit
```

## Key Patterns to Follow

### Server Action Pattern (from spec 001)

```typescript
// app/(dashboard)/dashboard/admin/admissions/windows/actions.ts
"use server";

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { createWindowSchema } from "@/lib/validations/admission-window";

export type ActionResult<T = void> =
  | { success: true; data: T }
  | { success: false; error: string };

export async function createWindow(input: unknown): Promise<ActionResult<{ id: number }>> {
  const session = await auth();
  if (!session?.user || !["ADMIN", "STAFF"].includes(session.user.role)) {
    return { success: false, error: "Unauthorized" };
  }

  const parsed = createWindowSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message };
  }

  // ... prisma create
  revalidatePath("/dashboard/admin/admissions/windows");
  return { success: true, data: { id: window.id } };
}
```

### Validation Schema Pattern

```typescript
// lib/validations/admission-window.ts
import { z } from "zod";

export const createWindowSchema = z.object({
  programId: z.number().int().positive(),
  disciplineId: z.number().int().positive(),
  sessionId: z.number().int().positive(),
  maxSeats: z.number().int().positive().nullable().optional(),
  startDate: z.coerce.date(),
  endDate: z.coerce.date(),
}).refine(data => data.endDate > data.startDate, {
  message: "End date must be after start date",
  path: ["endDate"],
});
```

### Transactional Bulk Operations

```typescript
// For bulk approve (SC-009: atomic — all succeed or all fail)
const result = await prisma.$transaction(async (tx) => {
  const updated = await Promise.all(
    applicationIds.map(id =>
      tx.admissionApplication.update({
        where: { id },
        data: { status: "APPROVED", decisionDate: new Date() },
      })
    )
  );
  return updated.length;
});
```

## File Checklist by Phase

### Phase A: Schema
- [ ] `prisma/schema.prisma` — All 14+ changes
- [ ] Migration script with data migration for fullName and CourseDiscipline

### Phase B: Lookup Data
- [ ] `lib/validations/academic.ts`
- [ ] `app/(dashboard)/dashboard/admin/academic/programs/actions.ts`
- [ ] `app/(dashboard)/dashboard/admin/academic/programs/page.tsx`
- [ ] Same pattern for disciplines, courses, sections, sessions
- [ ] Components: ProgramForm, ProgramList, etc.

### Phase C: Student Profile
- [ ] `lib/validations/student-profile.ts`
- [ ] `app/(dashboard)/dashboard/student/profile/actions.ts`
- [ ] `app/(dashboard)/dashboard/student/profile/page.tsx`
- [ ] Components: ProfileTabs, PersonalInfoTab, ContactDetailsTab, GuardianInfoTab, AcademicRecordsTab

### Phase D: Admission Windows
- [ ] `lib/validations/admission-window.ts`
- [ ] `app/(dashboard)/dashboard/admin/admissions/windows/actions.ts`
- [ ] `app/(dashboard)/dashboard/admin/admissions/windows/page.tsx`
- [ ] Components: WindowForm, WindowList

### Phase E: Student Application
- [ ] `lib/validations/application.ts`
- [ ] `app/(dashboard)/dashboard/student/admissions/page.tsx`
- [ ] `app/(dashboard)/dashboard/student/admissions/apply/[windowId]/page.tsx`
- [ ] `app/(dashboard)/dashboard/student/admissions/apply/actions.ts`
- [ ] `app/(dashboard)/dashboard/student/admissions/my-applications/page.tsx`
- [ ] Components: OpenAdmissionsList, ApplicationForm, CourseSelectionPanel, MyApplicationsList

### Phase F: Admin Applications
- [ ] `lib/validations/admin-applications.ts`
- [ ] `app/(dashboard)/dashboard/admin/admissions/applications/actions.ts`
- [ ] `app/(dashboard)/dashboard/admin/admissions/applications/page.tsx`
- [ ] `app/(dashboard)/dashboard/admin/admissions/applications/[id]/page.tsx`
- [ ] Components: ApplicationDashboard, ApplicationList, ApplicationDetail, BulkActions

### Phase G: Manual Entry & Claims
- [ ] `app/(dashboard)/dashboard/admin/admissions/manual-entry/actions.ts`
- [ ] `app/(dashboard)/dashboard/admin/admissions/manual-entry/page.tsx`
- [ ] `app/(dashboard)/dashboard/admin/admissions/claims/actions.ts`
- [ ] `app/(dashboard)/dashboard/admin/admissions/claims/page.tsx`
- [ ] Extend `app/(auth)/signup/actions.ts` for CNIC claim detection
- [ ] Components: ManualEntryForm, ClaimRequestList

### Phase H: Merit List
- [ ] `app/(dashboard)/dashboard/admin/admissions/merit/actions.ts`
- [ ] `app/(dashboard)/dashboard/admin/admissions/merit/page.tsx`
- [ ] Components: MeritList

### Phase I: Navigation
- [ ] `lib/dashboard-navigation.ts` — Add academic + admissions menu items
- [ ] Update existing student dashboard views as needed
