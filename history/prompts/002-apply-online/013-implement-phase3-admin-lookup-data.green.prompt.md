---
id: 013
title: Implement Phase 3 Admin Lookup Data
stage: green
date: 2026-03-22
surface: agent
model: claude-opus-4-6
feature: 002-apply-online
branch: 002-apply-online
user: Shahzad Ahmed
command: /sp.implement
labels: ["server-actions", "crud", "forms", "components", "phase-3", "US1"]
links:
  spec: specs/002-apply-online/spec.md
  ticket: null
  adr: null
  pr: null
files:
  - app/(dashboard)/dashboard/admin/academic/programs/actions.ts
  - app/(dashboard)/dashboard/admin/academic/programs/page.tsx
  - app/(dashboard)/dashboard/admin/academic/disciplines/actions.ts
  - app/(dashboard)/dashboard/admin/academic/disciplines/page.tsx
  - app/(dashboard)/dashboard/admin/academic/courses/actions.ts
  - app/(dashboard)/dashboard/admin/academic/courses/page.tsx
  - app/(dashboard)/dashboard/admin/academic/sections/actions.ts
  - app/(dashboard)/dashboard/admin/academic/sections/page.tsx
  - app/(dashboard)/dashboard/admin/academic/sessions/actions.ts
  - app/(dashboard)/dashboard/admin/academic/sessions/page.tsx
  - app/(dashboard)/dashboard/admin/academic/layout.tsx
  - components/dashboard/admin/academic/ProgramForm.tsx
  - components/dashboard/admin/academic/ProgramList.tsx
  - components/dashboard/admin/academic/DisciplineForm.tsx
  - components/dashboard/admin/academic/DisciplineList.tsx
  - components/dashboard/admin/academic/CourseForm.tsx
  - components/dashboard/admin/academic/CourseList.tsx
  - components/dashboard/admin/academic/CourseDisciplineManager.tsx
  - components/dashboard/admin/academic/SectionForm.tsx
  - components/dashboard/admin/academic/SessionForm.tsx
  - components/ui/tabs.tsx
  - specs/002-apply-online/tasks.md
tests:
  - npx tsc --noEmit (excluding spec contracts — PASS)
---

## Prompt

Phase 3 (US1 — Admin Manages Lookup Data)

## Response snapshot

Implemented all 20 Phase 3 tasks (T019–T038) for US1 — Admin Manages Lookup Data:

**Server Actions (5 files)**:
1. **Programs** (`programs/actions.ts`): createProgram (with auto ProgramLevel generation using Roman numerals), updateProgram, toggleProgramActive, listPrograms, getProgram
2. **Disciplines** (`disciplines/actions.ts`): createDiscipline, updateDiscipline, toggleDisciplineActive, listDisciplines + ProgramDiscipline actions: linkDiscipline, unlinkDiscipline, updateElectiveLimits, listProgramDisciplines
3. **Courses** (`courses/actions.ts`): createCourse (with CourseDiscipline links in transaction), updateCourse, toggleCourseActive, manageCourseDisciplines (full replacement), listCourses (with discipline filter), listProgramLevels helper
4. **Sections** (`sections/actions.ts`): createSection (with uniqueness check on programLevelId+disciplineId+name), updateSection, toggleSectionActive, listSections
5. **Sessions** (`sessions/actions.ts`): createSession, updateSession (with cross-date validation), toggleSessionActive, listSessions

**Components (9 files)**:
- ProgramForm, ProgramList, DisciplineForm, DisciplineList (with LinkDisciplineDialog), CourseForm, CourseList, CourseDisciplineManager, SectionForm, SessionForm
- All follow existing patterns: React Hook Form + Zod resolver, useTransition, ActionResult pattern, Dialog/Table/Badge/DropdownMenu from shadcn/ui

**Pages (5 files)**: Server components for Programs, Disciplines, Courses (with parallel data fetching); Client components for Sections and Sessions (with useEffect loading)

**Layout**: Academic management layout with tab-style sub-navigation using active path detection

## Outcome

- ✅ Impact: Phase 3 complete — Admin can fully manage all academic lookup data (Programs, Disciplines, Courses, Sections, Sessions) with CRUD operations, ProgramDiscipline linking with elective limits, CourseDiscipline many-to-many management
- 🧪 Tests: TypeScript compilation passes (excluding pre-existing spec contracts error)
- 📁 Files: 21 new files created, 1 file updated (tasks.md T019–T038 marked [X])
- 🔁 Next prompts: Phase 4 (US3A — Student Completes Profile) or Phase 3+4 can run in parallel since both depend only on Phase 2
- 🧠 Reflection: Clean implementation following established patterns from spec 001. All server actions use verifyAdminAccess + Zod safeParse + ActionResult<T> pattern. Transaction usage for multi-step operations (Program+ProgramLevels, Course+CourseDisciplines). Shadcn Tabs component installed for layout navigation.

## Evaluation notes (flywheel)

- Failure modes observed: None — clean implementation following established patterns
- Graders run and results (PASS/FAIL): tsc --noEmit PASS (excluding spec contracts)
- Prompt variant (if applicable): N/A
- Next experiment (smallest change to try): N/A
