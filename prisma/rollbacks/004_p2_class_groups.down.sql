-- ============================================
-- Rollback for 004_p2_class_groups (research D5)
-- Run by hand:  psql "$DIRECT_URL" -f prisma/rollbacks/004_p2_class_groups.down.sql
-- Then delete the _prisma_migrations row:
--   DELETE FROM _prisma_migrations WHERE migration_name LIKE '%_004_p2_class_groups';
-- ============================================

BEGIN;

-- The old unique (faculty, course, section, session) allowed only one row per teacher per course-section.
-- Reassigning X → Y → X creates a second row for X, so remove such duplicates first: keep the ACTIVE row if
-- there is one, otherwise the newest. Rows referenced by monthly_attendance are re-pointed to the kept row.
CREATE TEMP TABLE "_p2_keep" AS
SELECT id,
       first_value(id) OVER (
         PARTITION BY faculty_id, course_id, section_id, session_id
         ORDER BY (status = 'ACTIVE') DESC, assigned_at DESC, id DESC
       ) AS keep_id
FROM "assigned_courses";

UPDATE "monthly_attendance" m
SET assigned_course_id = k.keep_id
FROM "_p2_keep" k
WHERE m.assigned_course_id = k.id AND k.id <> k.keep_id
  AND NOT EXISTS (
    SELECT 1 FROM "monthly_attendance" x
    WHERE x.enrollment_id = m.enrollment_id AND x.assigned_course_id = k.keep_id
      AND x.month = m.month AND x.year = m.year
  );

DELETE FROM "assigned_courses" a USING "_p2_keep" k WHERE a.id = k.id AND k.id <> k.keep_id;
DROP TABLE "_p2_keep";

ALTER TABLE "assigned_courses" DROP CONSTRAINT IF EXISTS "assigned_courses_class_group_id_fkey";
DROP INDEX IF EXISTS "assigned_courses_active_key_key";
DROP INDEX IF EXISTS "assigned_courses_faculty_id_session_id_idx";
DROP INDEX IF EXISTS "assigned_courses_class_group_id_idx";
ALTER TABLE "assigned_courses" DROP COLUMN IF EXISTS "active_key", DROP COLUMN IF EXISTS "class_group_id";
CREATE UNIQUE INDEX "assigned_courses_faculty_id_course_id_section_id_session_id_key"
  ON "assigned_courses"("faculty_id", "course_id", "section_id", "session_id");

DROP TABLE IF EXISTS "class_group_sections";
DROP TABLE IF EXISTS "class_groups";
DROP TABLE IF EXISTS "academic_settings";

ALTER TABLE "courses" DROP COLUMN IF EXISTS "weekly_periods", DROP COLUMN IF EXISTS "needs_consecutive_periods";

COMMIT;
