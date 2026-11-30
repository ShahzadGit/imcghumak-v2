-- CreateEnum
CREATE TYPE "PlacementKind" AS ENUM ('SECTION', 'ROLL_NUMBER');

-- DropIndex
DROP INDEX "sections_program_level_id_discipline_id_name_key";

-- AlterTable
ALTER TABLE "student_profiles" ADD COLUMN     "roll_number" TEXT;

-- CreateTable
CREATE TABLE "roll_number_records" (
    "id" SERIAL NOT NULL,
    "roll_number" TEXT NOT NULL,
    "student_id" TEXT NOT NULL,
    "admission_year" INTEGER,
    "program_id" INTEGER,
    "discipline_id" INTEGER,
    "serial" INTEGER,
    "is_legacy" BOOLEAN NOT NULL DEFAULT false,
    "issued_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "issued_by_id" TEXT,
    "retired_at" TIMESTAMP(3),
    "retire_reason" TEXT,

    CONSTRAINT "roll_number_records_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "roll_number_counters" (
    "id" SERIAL NOT NULL,
    "admission_year" INTEGER NOT NULL,
    "program_id" INTEGER NOT NULL,
    "discipline_id" INTEGER NOT NULL,
    "last_serial" INTEGER NOT NULL DEFAULT 0,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "roll_number_counters_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "roll_number_formats" (
    "id" SERIAL NOT NULL,
    "program_id" INTEGER NOT NULL,
    "tokens" JSONB NOT NULL,
    "separator" TEXT NOT NULL DEFAULT '',
    "serial_width" INTEGER NOT NULL DEFAULT 3,
    "start_serial" INTEGER NOT NULL DEFAULT 1,
    "updated_by_id" TEXT,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "roll_number_formats_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sectioning_locks" (
    "id" SERIAL NOT NULL,
    "session_id" INTEGER NOT NULL,
    "program_level_id" INTEGER NOT NULL,
    "discipline_id" INTEGER NOT NULL,
    "locked_by_id" TEXT,
    "locked_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "first_run_at" TIMESTAMP(3),

    CONSTRAINT "sectioning_locks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pending_placements" (
    "id" SERIAL NOT NULL,
    "enrollment_id" TEXT NOT NULL,
    "kind" "PlacementKind" NOT NULL,
    "reason" TEXT NOT NULL,
    "open_key" TEXT,
    "created_by_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "resolved_at" TIMESTAMP(3),
    "resolved_by_id" TEXT,

    CONSTRAINT "pending_placements_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "roll_number_records_roll_number_key" ON "roll_number_records"("roll_number");

-- CreateIndex
CREATE INDEX "roll_number_records_student_id_idx" ON "roll_number_records"("student_id");

-- CreateIndex
CREATE INDEX "roll_number_records_admission_year_program_id_discipline_id_idx" ON "roll_number_records"("admission_year", "program_id", "discipline_id");

-- CreateIndex
CREATE UNIQUE INDEX "roll_number_counters_admission_year_program_id_discipline_i_key" ON "roll_number_counters"("admission_year", "program_id", "discipline_id");

-- CreateIndex
CREATE UNIQUE INDEX "roll_number_formats_program_id_key" ON "roll_number_formats"("program_id");

-- CreateIndex
CREATE UNIQUE INDEX "sectioning_locks_session_id_program_level_id_discipline_id_key" ON "sectioning_locks"("session_id", "program_level_id", "discipline_id");

-- CreateIndex
CREATE UNIQUE INDEX "pending_placements_open_key_key" ON "pending_placements"("open_key");

-- CreateIndex
CREATE INDEX "pending_placements_enrollment_id_idx" ON "pending_placements"("enrollment_id");

-- CreateIndex
CREATE UNIQUE INDEX "sections_name_key" ON "sections"("name");

-- CreateIndex
CREATE UNIQUE INDEX "student_profiles_roll_number_key" ON "student_profiles"("roll_number");

-- AddForeignKey
ALTER TABLE "roll_number_records" ADD CONSTRAINT "roll_number_records_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "student_profiles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "roll_number_records" ADD CONSTRAINT "roll_number_records_program_id_fkey" FOREIGN KEY ("program_id") REFERENCES "programs"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "roll_number_records" ADD CONSTRAINT "roll_number_records_discipline_id_fkey" FOREIGN KEY ("discipline_id") REFERENCES "disciplines"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "roll_number_formats" ADD CONSTRAINT "roll_number_formats_program_id_fkey" FOREIGN KEY ("program_id") REFERENCES "programs"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pending_placements" ADD CONSTRAINT "pending_placements_enrollment_id_fkey" FOREIGN KEY ("enrollment_id") REFERENCES "student_enrollments"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- ============================================
-- Backfill (research D5): each student's latest enrollment roll number becomes the permanent
-- Student.rollNumber when no other student holds the same number. Legacy numbers keep their
-- text and get a RollNumberRecord with is_legacy = true and no scope. Collisions stay null
-- (listed by prisma/scripts/preflight-004-p1.ts) and are fixed by hand.
-- ============================================
WITH latest AS (
  SELECT DISTINCT ON (student_id) student_id, roll_number
  FROM student_enrollments
  WHERE roll_number IS NOT NULL
  ORDER BY student_id, enrolled_at DESC
),
unique_latest AS (
  SELECT student_id, roll_number
  FROM latest
  WHERE roll_number IN (SELECT roll_number FROM latest GROUP BY roll_number HAVING count(*) = 1)
)
UPDATE "student_profiles" sp
SET "roll_number" = ul.roll_number
FROM unique_latest ul
WHERE sp.id = ul.student_id;

INSERT INTO "roll_number_records" ("roll_number", "student_id", "is_legacy")
SELECT "roll_number", "id", true
FROM "student_profiles"
WHERE "roll_number" IS NOT NULL;
