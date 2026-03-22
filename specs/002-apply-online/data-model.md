# Data Model: Apply Online — Admission Management System

**Date**: 2026-03-20 | **Spec**: `specs/002-apply-online/spec.md`

## Schema Changes Summary

17 changes to `prisma/schema.prisma` applied in a single migration.

---

## New Enums

### ApplicationSource

```prisma
enum ApplicationSource {
  ONLINE
  MANUAL
}
```

### ClaimStatus

```prisma
enum ClaimStatus {
  PENDING
  APPROVED
  REJECTED
}
```

---

## New Models

### CourseDiscipline

Replaces the single `Course.disciplineId` FK with a many-to-many join table.

```prisma
model CourseDiscipline {
  id           Int      @id @default(autoincrement())
  courseId      Int      @map("course_id")
  disciplineId Int      @map("discipline_id")
  createdAt    DateTime @default(now()) @map("created_at")

  course     Course     @relation(fields: [courseId], references: [id], onDelete: Cascade)
  discipline Discipline @relation(fields: [disciplineId], references: [id], onDelete: Cascade)

  @@unique([courseId, disciplineId])
  @@index([disciplineId])
  @@map("course_disciplines")
}
```

**Validation rules**:
- courseId must reference an existing, active Course
- disciplineId must reference an existing, active Discipline
- Combination must be unique

### ApplicationCourseSelection

Records which courses (compulsory + electives) a student selected in their application.

```prisma
model ApplicationCourseSelection {
  id            Int      @id @default(autoincrement())
  applicationId String   @map("application_id")
  courseId       Int      @map("course_id")
  isCompulsory  Boolean  @map("is_compulsory") // snapshot at submission time
  createdAt     DateTime @default(now()) @map("created_at")

  application AdmissionApplication @relation(fields: [applicationId], references: [id], onDelete: Cascade)
  course      Course               @relation(fields: [courseId], references: [id], onDelete: Restrict)

  @@unique([applicationId, courseId])
  @@index([courseId])
  @@map("application_course_selections")
}
```

**Validation rules**:
- applicationId must reference an existing AdmissionApplication
- courseId must reference an existing Course
- isCompulsory is set by the system (true for compulsory courses, false for student-selected electives)
- Combination must be unique (no duplicate course per application)

### ApplicationStatusHistory

Tracks all status changes on admission applications for audit trail (SC-010).

```prisma
model ApplicationStatusHistory {
  id            Int      @id @default(autoincrement())
  applicationId String   @map("application_id")
  fromStatus    String?  @map("from_status")   // null for initial submission
  toStatus      String   @map("to_status")
  changedById   String?  @map("changed_by_id") // null for system actions (e.g., window cancellation)
  remarks       String?
  createdAt     DateTime @default(now()) @map("created_at")

  application AdmissionApplication @relation(fields: [applicationId], references: [id], onDelete: Cascade)
  changedBy   User?                @relation("StatusChanges", fields: [changedById], references: [id], onDelete: SetNull)

  @@index([applicationId])
  @@map("application_status_history")
}
```

**Validation rules**:
- applicationId must reference an existing AdmissionApplication
- toStatus must be a valid application status (PENDING, APPROVED, REJECTED)
- fromStatus is null only for initial submission (toStatus = PENDING)
- changedById is null for system-triggered changes (e.g., window cancellation auto-reject)
- Records are append-only — never updated or deleted

### ProfileClaimRequest

Tracks CNIC-based claim flow when an online registrant matches a manual Student.

```prisma
model ProfileClaimRequest {
  id              String      @id @default(cuid())
  claimantUserId  String      @map("claimant_user_id")
  targetStudentId String      @map("target_student_id")
  status          ClaimStatus @default(PENDING)
  requestedAt     DateTime    @default(now()) @map("requested_at")
  reviewedById    String?     @map("reviewed_by_id")
  reviewedAt      DateTime?   @map("reviewed_at")
  createdAt       DateTime    @default(now()) @map("created_at")
  updatedAt       DateTime    @updatedAt @map("updated_at")

  claimant      User    @relation("ClaimRequests", fields: [claimantUserId], references: [id], onDelete: Cascade)
  targetStudent Student @relation(fields: [targetStudentId], references: [id], onDelete: Cascade)
  reviewedBy    User?   @relation("ClaimReviews", fields: [reviewedById], references: [id], onDelete: SetNull)

  @@index([claimantUserId])
  @@index([targetStudentId])
  @@index([status])
  @@map("profile_claim_requests")
}
```

**Validation rules**:
- Only one PENDING claim per targetStudentId (enforced in application logic)
- claimantUserId must be a User with no existing Student record
- targetStudentId must be a Student with userId = null (manual entry)
- On approval: set `targetStudent.userId = claimantUserId`
- On rejection: create new Student for claimant with null CNIC

**State transitions**:
```
PENDING → APPROVED (Admin sets targetStudent.userId, reviewedById, reviewedAt)
PENDING → REJECTED (Admin creates new Student for claimant, reviewedById, reviewedAt)
```

---

## Modified Models

### Program (add field)

```prisma
// Add to Program model:
maxApplicationsPerStudent Int @default(3) @map("max_applications_per_student")
```

### ProgramDiscipline (add fields)

```prisma
// Add to ProgramDiscipline model:
minElectives Int @default(0) @map("min_electives")
maxElectives Int @default(0) @map("max_electives")
```

### Student (multiple changes)

```prisma
// Change userId from required to optional:
userId String? @unique @map("user_id")

// Change user relation to optional:
user User? @relation(fields: [userId], references: [id], onDelete: Cascade)

// Add fullName (required):
fullName String @map("full_name")

// Add guardian fields:
guardianName       String?  @map("guardian_name")
guardianContact    String?  @map("guardian_contact")
guardianCNIC       String?  @map("guardian_cnic")
guardianOccupation String?  @map("guardian_occupation")
guardianAddress    String?  @map("guardian_address")

// Add parent relation:
parent Parent? @relation(fields: [parentId], references: [id], onDelete: SetNull)

// Remove applicationDate field entirely

// Add new relations:
profileClaimRequests ProfileClaimRequest[]
```

**Note**: `fullName` is required but nullable in migration (must populate existing records first — migration script sets `fullName` from `User.name` for existing students).

### Parent (add relation)

```prisma
// Add to Parent model:
children Student[]
```

### AdmissionWindow (remove field)

```prisma
// Remove:
// maxApplicationsPerStudent Int @default(3) @map("max_applications_per_student")
```

### AdmissionApplication (add fields + relations)

```prisma
// Add source field:
source ApplicationSource @default(ONLINE)

// Add relations:
courseSelections ApplicationCourseSelection[]
statusHistory   ApplicationStatusHistory[]
```

### Course (replace disciplineId with CourseDiscipline)

```prisma
// Remove:
// disciplineId Int? @map("discipline_id")
// discipline Discipline? @relation(fields: [disciplineId], references: [id], onDelete: Restrict)
// @@index([disciplineId])

// Add:
courseDisciplines CourseDiscipline[]
```

### Discipline (add relation)

```prisma
// Add:
courseDisciplines CourseDiscipline[]
```

### User (add relations for claim flow + status history)

```prisma
// Add:
claimRequests  ProfileClaimRequest[]        @relation("ClaimRequests")
claimReviews   ProfileClaimRequest[]        @relation("ClaimReviews")
statusChanges  ApplicationStatusHistory[]   @relation("StatusChanges")
```

---

## Migration Strategy

1. **Data migration for fullName**: Set `fullName` from joined `User.name` for all existing Student records before making the column required.
2. **Data migration for Course.disciplineId → CourseDiscipline**: For each Course with non-null disciplineId, create a CourseDiscipline record, then drop the column.
3. **Nullable userId**: Change column from NOT NULL to NULLABLE. Existing records keep their values.
4. **Remove applicationDate**: Drop column after confirming no application code references it (it's unused — spec 001 never populated it meaningfully).

```sql
-- Migration pseudocode (Prisma will generate actual SQL):

-- Step 1: Add new columns/tables (nullable or with defaults)
ALTER TABLE students ADD COLUMN full_name TEXT;
ALTER TABLE students ADD COLUMN guardian_name TEXT;
-- ... etc

-- Step 2: Populate fullName from User.name
UPDATE students SET full_name = (SELECT name FROM users WHERE users.id = students.user_id);
UPDATE students SET full_name = 'Unknown' WHERE full_name IS NULL;

-- Step 3: Make fullName required
ALTER TABLE students ALTER COLUMN full_name SET NOT NULL;

-- Step 4: Migrate Course.disciplineId to CourseDiscipline
INSERT INTO course_disciplines (course_id, discipline_id, created_at)
SELECT id, discipline_id, NOW() FROM courses WHERE discipline_id IS NOT NULL;

-- Step 5: Drop old columns
ALTER TABLE courses DROP COLUMN discipline_id;
ALTER TABLE students DROP COLUMN application_date;
ALTER TABLE admission_windows DROP COLUMN max_applications_per_student;

-- Step 6: Add parent relation, new models, etc.
```

---

## Entity Relationship Summary

```
User (1) ──optional── (1) Student
User (1) ──optional── (1) Parent
Parent (1) ──── (many) Student [via parentId]

Program (1) ──── (many) ProgramLevel
Program (1) ──── (many) ProgramDiscipline ──── (many) Discipline
Program (1) ──── (many) AdmissionWindow
Program (1) ──── (many) Course

Course (many) ──── CourseDiscipline ──── (many) Discipline
Course (1) ──── (many) ApplicationCourseSelection

AdmissionWindow (1) ──── (many) AdmissionApplication
Student (1) ──── (many) AdmissionApplication
AdmissionApplication (1) ──── (many) ApplicationCourseSelection
AdmissionApplication (1) ──── (many) ApplicationStatusHistory

User (1) ──── (many) ApplicationStatusHistory [as changedBy]

Student (1) ──── (many) AcademicRecord
Student (1) ──── (many) ProfileClaimRequest [as target]
User (1) ──── (many) ProfileClaimRequest [as claimant]
User (1) ──── (many) ProfileClaimRequest [as reviewer]
```
