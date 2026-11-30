-- Rollback for 20261130183847_004_p1_roll_numbers (004-academic-setup P1)
-- Run manually against a database copy first:
--   psql "$DIRECT_URL" -f prisma/rollbacks/004_p1_roll_numbers.down.sql
-- Then remove the migration row:
--   DELETE FROM "_prisma_migrations" WHERE migration_name = '20261130183847_004_p1_roll_numbers';
-- Note: the per-level section key is restored; it fails if two sections in one level and
-- discipline now share a name (not possible while the global key holds).
BEGIN;

DROP TABLE IF EXISTS "pending_placements";
DROP TABLE IF EXISTS "sectioning_locks";
DROP TABLE IF EXISTS "roll_number_formats";
DROP TABLE IF EXISTS "roll_number_counters";
DROP TABLE IF EXISTS "roll_number_records";
DROP TYPE IF EXISTS "PlacementKind";

DROP INDEX IF EXISTS "student_profiles_roll_number_key";
ALTER TABLE "student_profiles" DROP COLUMN IF EXISTS "roll_number";

DROP INDEX IF EXISTS "sections_name_key";
CREATE UNIQUE INDEX "sections_program_level_id_discipline_id_name_key"
  ON "sections"("program_level_id", "discipline_id", "name");

COMMIT;
