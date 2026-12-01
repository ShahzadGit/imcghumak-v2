-- ============================================
-- 004-academic-setup P3 (T060): shifts, period sets, rooms, reshaped timetable (research D3, D5)
-- Preflight (2026-12-01): timetable_entries 0 rows, sections 3, class_groups 14, programs 3.
-- The old timetable_entries table is RENAMED to timetable_entries_legacy (kept, no FKs, for manual
-- re-entry) and a new timetable_entries table is created. Rollback: prisma/rollbacks/004_p3_timetable.down.sql
-- ============================================

-- CreateEnum
CREATE TYPE "TimetableEntryStatus" AS ENUM ('DRAFT', 'PUBLISHED');

-- Legacy table: rename, drop its FKs and indexes, rename pkey and sequence so the new table can use the names
ALTER TABLE "timetable_entries" DROP CONSTRAINT "timetable_entries_course_id_fkey";
ALTER TABLE "timetable_entries" DROP CONSTRAINT "timetable_entries_faculty_id_fkey";
ALTER TABLE "timetable_entries" DROP CONSTRAINT "timetable_entries_program_level_id_fkey";
ALTER TABLE "timetable_entries" DROP CONSTRAINT "timetable_entries_section_id_fkey";
ALTER TABLE "timetable_entries" DROP CONSTRAINT "timetable_entries_session_id_fkey";
DROP INDEX "timetable_entries_course_id_idx";
DROP INDEX "timetable_entries_day_idx";
DROP INDEX "timetable_entries_faculty_id_idx";
DROP INDEX "timetable_entries_program_level_id_idx";
DROP INDEX "timetable_entries_section_id_idx";
DROP INDEX "timetable_entries_session_id_idx";
ALTER TABLE "timetable_entries" RENAME TO "timetable_entries_legacy";
ALTER TABLE "timetable_entries_legacy" RENAME CONSTRAINT "timetable_entries_pkey" TO "timetable_entries_legacy_pkey";
ALTER SEQUENCE "timetable_entries_id_seq" RENAME TO "timetable_entries_legacy_id_seq";

-- AlterTable
ALTER TABLE "programs" ADD COLUMN     "default_shift_id" INTEGER;

-- AlterTable
ALTER TABLE "sections" ADD COLUMN     "shift_id" INTEGER;

-- CreateTable (new shape)
CREATE TABLE "timetable_entries" (
    "id" SERIAL NOT NULL,
    "class_group_id" INTEGER NOT NULL,
    "session_id" INTEGER NOT NULL,
    "day" "Day" NOT NULL,
    "period_id" INTEGER NOT NULL,
    "start_minute" INTEGER NOT NULL,
    "end_minute" INTEGER NOT NULL,
    "room_id" INTEGER,
    "status" "TimetableEntryStatus" NOT NULL DEFAULT 'DRAFT',
    "updated_by_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "timetable_entries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "period_sets" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "days" "Day"[],
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "period_sets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "periods" (
    "id" SERIAL NOT NULL,
    "period_set_id" INTEGER NOT NULL,
    "sort_order" INTEGER NOT NULL,
    "label" TEXT NOT NULL,
    "start_minute" INTEGER NOT NULL,
    "end_minute" INTEGER NOT NULL,
    "is_break" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "periods_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "shifts" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "shifts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "shift_schedules" (
    "id" SERIAL NOT NULL,
    "shift_id" INTEGER NOT NULL,
    "session_id" INTEGER NOT NULL,
    "period_set_id" INTEGER NOT NULL,

    CONSTRAINT "shift_schedules_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "room_types" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "room_types_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "rooms" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "building" TEXT NOT NULL,
    "floor" TEXT,
    "room_type_id" INTEGER NOT NULL,
    "capacity" INTEGER,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "rooms_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "period_sets_name_key" ON "period_sets"("name");

-- CreateIndex
CREATE UNIQUE INDEX "periods_period_set_id_sort_order_key" ON "periods"("period_set_id", "sort_order");

-- CreateIndex
CREATE UNIQUE INDEX "shifts_name_key" ON "shifts"("name");

-- CreateIndex
CREATE INDEX "shift_schedules_period_set_id_idx" ON "shift_schedules"("period_set_id");

-- CreateIndex
CREATE UNIQUE INDEX "shift_schedules_shift_id_session_id_key" ON "shift_schedules"("shift_id", "session_id");

-- CreateIndex
CREATE UNIQUE INDEX "room_types_name_key" ON "room_types"("name");

-- CreateIndex
CREATE INDEX "rooms_room_type_id_idx" ON "rooms"("room_type_id");

-- CreateIndex
CREATE UNIQUE INDEX "rooms_building_name_key" ON "rooms"("building", "name");

-- CreateIndex
CREATE INDEX "timetable_entries_session_id_day_status_idx" ON "timetable_entries"("session_id", "day", "status");

-- CreateIndex
CREATE INDEX "timetable_entries_period_id_idx" ON "timetable_entries"("period_id");

-- CreateIndex
CREATE INDEX "timetable_entries_room_id_idx" ON "timetable_entries"("room_id");

-- CreateIndex
CREATE UNIQUE INDEX "timetable_entries_class_group_id_day_start_minute_status_key" ON "timetable_entries"("class_group_id", "day", "start_minute", "status");

-- AddForeignKey
ALTER TABLE "programs" ADD CONSTRAINT "programs_default_shift_id_fkey" FOREIGN KEY ("default_shift_id") REFERENCES "shifts"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sections" ADD CONSTRAINT "sections_shift_id_fkey" FOREIGN KEY ("shift_id") REFERENCES "shifts"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "periods" ADD CONSTRAINT "periods_period_set_id_fkey" FOREIGN KEY ("period_set_id") REFERENCES "period_sets"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shift_schedules" ADD CONSTRAINT "shift_schedules_shift_id_fkey" FOREIGN KEY ("shift_id") REFERENCES "shifts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shift_schedules" ADD CONSTRAINT "shift_schedules_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "academic_sessions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shift_schedules" ADD CONSTRAINT "shift_schedules_period_set_id_fkey" FOREIGN KEY ("period_set_id") REFERENCES "period_sets"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "rooms" ADD CONSTRAINT "rooms_room_type_id_fkey" FOREIGN KEY ("room_type_id") REFERENCES "room_types"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "timetable_entries" ADD CONSTRAINT "timetable_entries_class_group_id_fkey" FOREIGN KEY ("class_group_id") REFERENCES "class_groups"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "timetable_entries" ADD CONSTRAINT "timetable_entries_period_id_fkey" FOREIGN KEY ("period_id") REFERENCES "periods"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "timetable_entries" ADD CONSTRAINT "timetable_entries_room_id_fkey" FOREIGN KEY ("room_id") REFERENCES "rooms"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "timetable_entries" ADD CONSTRAINT "timetable_entries_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "academic_sessions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Seed room types (FR-052)
INSERT INTO "room_types" ("name") VALUES ('Classroom'), ('Lab'), ('Hall') ON CONFLICT ("name") DO NOTHING;
