-- DropIndex
DROP INDEX "assigned_courses_faculty_id_course_id_section_id_session_id_key";

-- AlterTable
ALTER TABLE "assigned_courses" ADD COLUMN     "active_key" TEXT,
ADD COLUMN     "class_group_id" INTEGER;

-- AlterTable
ALTER TABLE "courses" ADD COLUMN     "needs_consecutive_periods" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "weekly_periods" INTEGER;

-- CreateTable
CREATE TABLE "class_groups" (
    "id" SERIAL NOT NULL,
    "course_id" INTEGER NOT NULL,
    "session_id" INTEGER NOT NULL,
    "name" TEXT,
    "is_combined" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "class_groups_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "class_group_sections" (
    "id" SERIAL NOT NULL,
    "class_group_id" INTEGER NOT NULL,
    "section_id" INTEGER NOT NULL,
    "course_id" INTEGER NOT NULL,
    "session_id" INTEGER NOT NULL,

    CONSTRAINT "class_group_sections_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "academic_settings" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "max_teacher_periods_per_week" INTEGER NOT NULL DEFAULT 30,
    "max_teacher_periods_per_day" INTEGER NOT NULL DEFAULT 6,

    CONSTRAINT "academic_settings_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "class_groups_course_id_session_id_idx" ON "class_groups"("course_id", "session_id");

-- CreateIndex
CREATE INDEX "class_group_sections_class_group_id_idx" ON "class_group_sections"("class_group_id");

-- CreateIndex
CREATE INDEX "class_group_sections_section_id_idx" ON "class_group_sections"("section_id");

-- CreateIndex
CREATE UNIQUE INDEX "class_group_sections_course_id_section_id_session_id_key" ON "class_group_sections"("course_id", "section_id", "session_id");

-- CreateIndex
CREATE UNIQUE INDEX "assigned_courses_active_key_key" ON "assigned_courses"("active_key");

-- CreateIndex
CREATE INDEX "assigned_courses_faculty_id_session_id_idx" ON "assigned_courses"("faculty_id", "session_id");

-- CreateIndex
CREATE INDEX "assigned_courses_class_group_id_idx" ON "assigned_courses"("class_group_id");

-- AddForeignKey
ALTER TABLE "class_groups" ADD CONSTRAINT "class_groups_course_id_fkey" FOREIGN KEY ("course_id") REFERENCES "courses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "class_groups" ADD CONSTRAINT "class_groups_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "academic_sessions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "class_group_sections" ADD CONSTRAINT "class_group_sections_class_group_id_fkey" FOREIGN KEY ("class_group_id") REFERENCES "class_groups"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "class_group_sections" ADD CONSTRAINT "class_group_sections_section_id_fkey" FOREIGN KEY ("section_id") REFERENCES "sections"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "assigned_courses" ADD CONSTRAINT "assigned_courses_class_group_id_fkey" FOREIGN KEY ("class_group_id") REFERENCES "class_groups"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- ============================================
-- Backfill (004-academic-setup P2, research D2/D5)
-- ============================================

-- Single settings row with the defaults (30 periods per week, 6 per day)
INSERT INTO "academic_settings" ("id") VALUES (1) ON CONFLICT ("id") DO NOTHING;

-- At most one ACTIVE teacher per course-section: keep the newest ACTIVE row, the others become INACTIVE
-- (prisma/scripts/preflight-004-p2.ts lists them beforehand as the migration report)
WITH ranked AS (
  SELECT id, row_number() OVER (
           PARTITION BY course_id, section_id, session_id
           ORDER BY assigned_at DESC, id DESC
         ) AS rn
  FROM "assigned_courses"
  WHERE status = 'ACTIVE'
)
UPDATE "assigned_courses" a
SET status = 'INACTIVE', unassigned_at = COALESCE(a.unassigned_at, CURRENT_TIMESTAMP)
FROM ranked r
WHERE a.id = r.id AND r.rn > 1;

-- One single-section class group per existing (course, section, session)
CREATE TEMP TABLE "_p2_groups" AS
SELECT t.course_id, t.section_id, t.session_id, nextval(pg_get_serial_sequence('class_groups', 'id')) AS group_id
FROM (SELECT DISTINCT course_id, section_id, session_id FROM "assigned_courses") t;

INSERT INTO "class_groups" ("id", "course_id", "session_id", "is_combined", "updated_at")
SELECT group_id, course_id, session_id, false, CURRENT_TIMESTAMP FROM "_p2_groups";

INSERT INTO "class_group_sections" ("class_group_id", "section_id", "course_id", "session_id")
SELECT group_id, section_id, course_id, session_id FROM "_p2_groups";

UPDATE "assigned_courses" a
SET class_group_id = g.group_id
FROM "_p2_groups" g
WHERE a.course_id = g.course_id AND a.section_id = g.section_id AND a.session_id = g.session_id;

DROP TABLE "_p2_groups";

-- Active key on the remaining ACTIVE rows
UPDATE "assigned_courses"
SET active_key = course_id || ':' || section_id || ':' || session_id
WHERE status = 'ACTIVE';
