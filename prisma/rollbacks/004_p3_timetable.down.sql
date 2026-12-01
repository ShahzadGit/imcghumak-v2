-- ============================================
-- Rollback for 004_p3_timetable (research D5)
-- Run by hand:  psql -f prisma/rollbacks/004_p3_timetable.down.sql "$DIRECT_URL"
-- Then delete the _prisma_migrations row:
--   DELETE FROM _prisma_migrations WHERE migration_name LIKE '%_004_p3_timetable';
-- and restore the P2 schema.prisma (git checkout of the pre-P3 schema).
--
-- New-shape timetable entries, periods, shifts and rooms are DROPPED (take a pg_dump first if they matter).
-- The legacy table is renamed back with its original pkey, sequence, indexes and foreign keys.
-- ============================================

BEGIN;

-- New-shape timetable
DROP TABLE IF EXISTS "timetable_entries";

-- Section / program shift links
ALTER TABLE "sections" DROP CONSTRAINT IF EXISTS "sections_shift_id_fkey";
ALTER TABLE "sections" DROP COLUMN IF EXISTS "shift_id";
ALTER TABLE "programs" DROP CONSTRAINT IF EXISTS "programs_default_shift_id_fkey";
ALTER TABLE "programs" DROP COLUMN IF EXISTS "default_shift_id";

-- Periods, shifts, rooms
DROP TABLE IF EXISTS "shift_schedules";
DROP TABLE IF EXISTS "periods";
DROP TABLE IF EXISTS "period_sets";
DROP TABLE IF EXISTS "shifts";
DROP TABLE IF EXISTS "rooms";
DROP TABLE IF EXISTS "room_types";
DROP TYPE IF EXISTS "TimetableEntryStatus";

-- Legacy table back to its old name and shape
ALTER TABLE "timetable_entries_legacy" RENAME TO "timetable_entries";
ALTER TABLE "timetable_entries" RENAME CONSTRAINT "timetable_entries_legacy_pkey" TO "timetable_entries_pkey";
ALTER SEQUENCE "timetable_entries_legacy_id_seq" RENAME TO "timetable_entries_id_seq";

CREATE INDEX "timetable_entries_faculty_id_idx" ON "timetable_entries"("faculty_id");
CREATE INDEX "timetable_entries_course_id_idx" ON "timetable_entries"("course_id");
CREATE INDEX "timetable_entries_program_level_id_idx" ON "timetable_entries"("program_level_id");
CREATE INDEX "timetable_entries_section_id_idx" ON "timetable_entries"("section_id");
CREATE INDEX "timetable_entries_session_id_idx" ON "timetable_entries"("session_id");
CREATE INDEX "timetable_entries_day_idx" ON "timetable_entries"("day");

ALTER TABLE "timetable_entries" ADD CONSTRAINT "timetable_entries_faculty_id_fkey" FOREIGN KEY ("faculty_id") REFERENCES "faculty_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "timetable_entries" ADD CONSTRAINT "timetable_entries_course_id_fkey" FOREIGN KEY ("course_id") REFERENCES "courses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "timetable_entries" ADD CONSTRAINT "timetable_entries_program_level_id_fkey" FOREIGN KEY ("program_level_id") REFERENCES "program_levels"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "timetable_entries" ADD CONSTRAINT "timetable_entries_section_id_fkey" FOREIGN KEY ("section_id") REFERENCES "sections"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "timetable_entries" ADD CONSTRAINT "timetable_entries_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "academic_sessions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

COMMIT;
