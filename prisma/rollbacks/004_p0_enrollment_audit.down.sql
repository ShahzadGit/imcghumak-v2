-- Rollback for 20261129184350_004_p0_enrollment_audit (004-academic-setup P0)
-- Run manually against a database copy first:
--   psql "$DIRECT_URL" -f prisma/rollbacks/004_p0_enrollment_audit.down.sql
-- Then remove the migration row:
--   DELETE FROM "_prisma_migrations" WHERE migration_name = '20261129184350_004_p0_enrollment_audit';
BEGIN;

DROP TABLE IF EXISTS "audit_logs";

DROP INDEX IF EXISTS "application_course_selections_application_id_is_approved_idx";
ALTER TABLE "application_course_selections"
  DROP COLUMN IF EXISTS "is_approved",
  DROP COLUMN IF EXISTS "is_requested";

ALTER INDEX IF EXISTS "admission_applications_student_id_admission_window_id_prefe_key"
  RENAME TO "admission_applications_student_id_admission_window_id_prefere_k";

COMMIT;
