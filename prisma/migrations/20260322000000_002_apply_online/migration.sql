-- ============================================
-- Migration: 002_apply_online
-- Includes: Academic structure tables + Apply Online schema changes
-- Data migrations: fullName population, Course.disciplineId → CourseDiscipline
-- ============================================

-- CreateEnum
CREATE TYPE "ApplicationSource" AS ENUM ('ONLINE', 'MANUAL');

-- CreateEnum
CREATE TYPE "ClaimStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

-- CreateEnum
CREATE TYPE "AcademicType" AS ENUM ('ANNUAL', 'SEMESTER');

-- CreateEnum
CREATE TYPE "EnrollmentStatus" AS ENUM ('ACTIVE', 'PROMOTED', 'REPEATED', 'DROPPED', 'COMPLETED');

-- CreateEnum
CREATE TYPE "AdmissionWindowStatus" AS ENUM ('DRAFT', 'OPEN', 'CLOSED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "AssessmentType" AS ENUM ('EXAM', 'TEST', 'ASSIGNMENT', 'QUIZ', 'PROJECT');

-- CreateEnum
CREATE TYPE "RegistrationStatus" AS ENUM ('ACTIVE', 'DROPPED', 'COMPLETED');

-- CreateEnum
CREATE TYPE "AssignmentStatus" AS ENUM ('ACTIVE', 'INACTIVE', 'TRANSFERRED');

-- CreateEnum
CREATE TYPE "Day" AS ENUM ('MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY');

-- ============================================
-- ACADEMIC STRUCTURE TABLES (from 001 schema, not yet migrated)
-- ============================================

-- CreateTable
CREATE TABLE "programs" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "academic_type" "AcademicType" NOT NULL,
    "duration_years" INTEGER NOT NULL,
    "total_levels" INTEGER NOT NULL,
    "max_applications_per_student" INTEGER NOT NULL DEFAULT 3,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "programs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "program_levels" (
    "id" SERIAL NOT NULL,
    "program_id" INTEGER NOT NULL,
    "level_number" INTEGER NOT NULL,
    "label" TEXT NOT NULL,
    "is_repeater" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "program_levels_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "disciplines" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "disciplines_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "program_disciplines" (
    "id" SERIAL NOT NULL,
    "program_id" INTEGER NOT NULL,
    "discipline_id" INTEGER NOT NULL,
    "min_electives" INTEGER NOT NULL DEFAULT 0,
    "max_electives" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "program_disciplines_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sections" (
    "id" SERIAL NOT NULL,
    "program_level_id" INTEGER NOT NULL,
    "discipline_id" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "sections_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "academic_sessions" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "start_date" TIMESTAMP(3) NOT NULL,
    "end_date" TIMESTAMP(3) NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "academic_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "student_enrollments" (
    "id" TEXT NOT NULL,
    "student_id" TEXT NOT NULL,
    "program_level_id" INTEGER NOT NULL,
    "discipline_id" INTEGER NOT NULL,
    "section_id" INTEGER,
    "session_id" INTEGER NOT NULL,
    "roll_number" TEXT,
    "status" "EnrollmentStatus" NOT NULL DEFAULT 'ACTIVE',
    "enrolled_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completed_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "student_enrollments_pkey" PRIMARY KEY ("id")
);

-- CreateTable (courses WITHOUT discipline_id — new many-to-many via CourseDiscipline)
CREATE TABLE "courses" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "program_id" INTEGER NOT NULL,
    "program_level_id" INTEGER NOT NULL,
    "credit_hours" INTEGER,
    "is_compulsory" BOOLEAN NOT NULL DEFAULT false,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "courses_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "academic_records" (
    "id" SERIAL NOT NULL,
    "student_id" TEXT NOT NULL,
    "degree_name" TEXT,
    "board_name" TEXT,
    "passing_year" INTEGER,
    "board_roll_no" TEXT,
    "total_marks" INTEGER,
    "marks_obtained" INTEGER,
    "grade" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "academic_records_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "registered_courses" (
    "id" SERIAL NOT NULL,
    "enrollment_id" TEXT NOT NULL,
    "course_id" INTEGER NOT NULL,
    "status" "RegistrationStatus" NOT NULL DEFAULT 'ACTIVE',
    "registered_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "dropped_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "registered_courses_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "assigned_courses" (
    "id" SERIAL NOT NULL,
    "faculty_id" TEXT NOT NULL,
    "course_id" INTEGER NOT NULL,
    "program_level_id" INTEGER NOT NULL,
    "section_id" INTEGER NOT NULL,
    "session_id" INTEGER NOT NULL,
    "status" "AssignmentStatus" NOT NULL DEFAULT 'ACTIVE',
    "assigned_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "unassigned_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "assigned_courses_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "timetable_entries" (
    "id" SERIAL NOT NULL,
    "faculty_id" TEXT NOT NULL,
    "course_id" INTEGER NOT NULL,
    "program_level_id" INTEGER NOT NULL,
    "section_id" INTEGER NOT NULL,
    "session_id" INTEGER NOT NULL,
    "day" "Day" NOT NULL,
    "start_time" TEXT NOT NULL,
    "end_time" TEXT NOT NULL,
    "room_no" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "timetable_entries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "monthly_attendance" (
    "id" SERIAL NOT NULL,
    "enrollment_id" TEXT NOT NULL,
    "assigned_course_id" INTEGER NOT NULL,
    "month" INTEGER NOT NULL,
    "year" INTEGER NOT NULL,
    "total_lectures" INTEGER,
    "attended_lectures" INTEGER,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "monthly_attendance_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "assessments" (
    "id" SERIAL NOT NULL,
    "title" TEXT NOT NULL,
    "type" "AssessmentType" NOT NULL,
    "course_id" INTEGER NOT NULL,
    "program_level_id" INTEGER NOT NULL,
    "section_id" INTEGER,
    "session_id" INTEGER NOT NULL,
    "created_by_id" TEXT NOT NULL,
    "max_marks" INTEGER NOT NULL,
    "pass_marks" INTEGER,
    "start_date" TIMESTAMP(3),
    "end_date" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "assessments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "results" (
    "id" SERIAL NOT NULL,
    "assessment_id" INTEGER NOT NULL,
    "enrollment_id" TEXT NOT NULL,
    "marks_obtained" INTEGER,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "results_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "events" (
    "id" SERIAL NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "start_time" TIMESTAMP(3) NOT NULL,
    "end_time" TIMESTAMP(3) NOT NULL,
    "program_id" INTEGER,
    "program_level_id" INTEGER,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "announcements" (
    "id" SERIAL NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "date" TIMESTAMP(3) NOT NULL,
    "program_id" INTEGER,
    "program_level_id" INTEGER,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "announcements_pkey" PRIMARY KEY ("id")
);

-- ============================================
-- ADMISSION WINDOWS (new table for 002)
-- ============================================

-- CreateTable
CREATE TABLE "admission_windows" (
    "id" SERIAL NOT NULL,
    "program_id" INTEGER NOT NULL,
    "discipline_id" INTEGER NOT NULL,
    "session_id" INTEGER NOT NULL,
    "opened_by_id" TEXT NOT NULL,
    "max_seats" INTEGER,
    "start_date" TIMESTAMP(3) NOT NULL,
    "end_date" TIMESTAMP(3) NOT NULL,
    "status" "AdmissionWindowStatus" NOT NULL DEFAULT 'DRAFT',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "admission_windows_pkey" PRIMARY KEY ("id")
);

-- ============================================
-- NEW MODELS FOR 002-APPLY-ONLINE
-- ============================================

-- CreateTable
CREATE TABLE "course_disciplines" (
    "id" SERIAL NOT NULL,
    "course_id" INTEGER NOT NULL,
    "discipline_id" INTEGER NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "course_disciplines_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "application_course_selections" (
    "id" SERIAL NOT NULL,
    "application_id" TEXT NOT NULL,
    "course_id" INTEGER NOT NULL,
    "is_compulsory" BOOLEAN NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "application_course_selections_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "application_status_history" (
    "id" SERIAL NOT NULL,
    "application_id" TEXT NOT NULL,
    "from_status" TEXT,
    "to_status" TEXT NOT NULL,
    "changed_by_id" TEXT,
    "remarks" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "application_status_history_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "profile_claim_requests" (
    "id" TEXT NOT NULL,
    "claimant_user_id" TEXT NOT NULL,
    "target_student_id" TEXT NOT NULL,
    "status" "ClaimStatus" NOT NULL DEFAULT 'PENDING',
    "requested_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reviewed_by_id" TEXT,
    "reviewed_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "profile_claim_requests_pkey" PRIMARY KEY ("id")
);

-- ============================================
-- ALTER EXISTING TABLES
-- ============================================

-- DropIndex (old student_profiles indexes from previous schema)
DROP INDEX IF EXISTS "admission_applications_student_id_idx";
DROP INDEX IF EXISTS "password_reset_tokens_email_token_key";
DROP INDEX IF EXISTS "student_profiles_class_id_idx";
DROP INDEX IF EXISTS "student_profiles_roll_number_key";
DROP INDEX IF EXISTS "student_profiles_session_idx";

-- AlterTable: admission_applications
-- Drop old columns, add new ones
ALTER TABLE "admission_applications" DROP COLUMN IF EXISTS "applied_class",
ADD COLUMN IF NOT EXISTS "admission_window_id" INTEGER,
ADD COLUMN IF NOT EXISTS "preference_order" INTEGER,
ADD COLUMN     "source" "ApplicationSource" NOT NULL DEFAULT 'ONLINE';

-- AlterTable: student_profiles
-- Step 1: Add new columns as nullable first
ALTER TABLE "student_profiles" DROP COLUMN IF EXISTS "class",
DROP COLUMN IF EXISTS "class_id",
DROP COLUMN IF EXISTS "group_id",
DROP COLUMN IF EXISTS "roll_number",
DROP COLUMN IF EXISTS "section",
DROP COLUMN IF EXISTS "section_id",
DROP COLUMN IF EXISTS "session",
ADD COLUMN     "guardian_address" TEXT,
ADD COLUMN     "guardian_cnic" TEXT,
ADD COLUMN     "guardian_contact" TEXT,
ADD COLUMN     "guardian_name" TEXT,
ADD COLUMN     "guardian_occupation" TEXT;

-- Step 2: Add full_name as nullable first
ALTER TABLE "student_profiles" ADD COLUMN "full_name" TEXT;

-- Step 3: DATA MIGRATION — Populate full_name from User.name for existing students
UPDATE "student_profiles" SET "full_name" = (
    SELECT COALESCE("users"."name", 'Unknown')
    FROM "users"
    WHERE "users"."id" = "student_profiles"."user_id"
)
WHERE "full_name" IS NULL AND "user_id" IS NOT NULL;

-- Set fallback for any remaining nulls (manual entries without user_id)
UPDATE "student_profiles" SET "full_name" = 'Unknown' WHERE "full_name" IS NULL;

-- Step 4: Make full_name NOT NULL now that all rows are populated
ALTER TABLE "student_profiles" ALTER COLUMN "full_name" SET NOT NULL;

-- Step 5: Make user_id optional (drop NOT NULL constraint)
ALTER TABLE "student_profiles" ALTER COLUMN "user_id" DROP NOT NULL;

-- Step 6: Drop application_date
ALTER TABLE "student_profiles" DROP COLUMN IF EXISTS "application_date";

-- ============================================
-- INDEXES — Academic Structure
-- ============================================

CREATE UNIQUE INDEX "programs_name_key" ON "programs"("name");
CREATE UNIQUE INDEX "programs_code_key" ON "programs"("code");

CREATE INDEX "program_levels_program_id_idx" ON "program_levels"("program_id");
CREATE UNIQUE INDEX "program_levels_program_id_level_number_is_repeater_key" ON "program_levels"("program_id", "level_number", "is_repeater");

CREATE UNIQUE INDEX "disciplines_name_key" ON "disciplines"("name");
CREATE UNIQUE INDEX "disciplines_code_key" ON "disciplines"("code");

CREATE INDEX "program_disciplines_discipline_id_idx" ON "program_disciplines"("discipline_id");
CREATE UNIQUE INDEX "program_disciplines_program_id_discipline_id_key" ON "program_disciplines"("program_id", "discipline_id");

CREATE INDEX "sections_program_level_id_idx" ON "sections"("program_level_id");
CREATE INDEX "sections_discipline_id_idx" ON "sections"("discipline_id");
CREATE UNIQUE INDEX "sections_program_level_id_discipline_id_name_key" ON "sections"("program_level_id", "discipline_id", "name");

CREATE UNIQUE INDEX "academic_sessions_name_key" ON "academic_sessions"("name");
CREATE INDEX "academic_sessions_is_active_idx" ON "academic_sessions"("is_active");

CREATE INDEX "student_enrollments_program_level_id_idx" ON "student_enrollments"("program_level_id");
CREATE INDEX "student_enrollments_discipline_id_idx" ON "student_enrollments"("discipline_id");
CREATE INDEX "student_enrollments_session_id_idx" ON "student_enrollments"("session_id");
CREATE INDEX "student_enrollments_status_idx" ON "student_enrollments"("status");
CREATE UNIQUE INDEX "student_enrollments_student_id_session_id_key" ON "student_enrollments"("student_id", "session_id");
CREATE UNIQUE INDEX "student_enrollments_roll_number_session_id_key" ON "student_enrollments"("roll_number", "session_id");

CREATE UNIQUE INDEX "courses_code_key" ON "courses"("code");
CREATE INDEX "courses_program_id_idx" ON "courses"("program_id");
CREATE INDEX "courses_program_level_id_idx" ON "courses"("program_level_id");
CREATE INDEX "courses_is_active_idx" ON "courses"("is_active");

CREATE INDEX "academic_records_student_id_idx" ON "academic_records"("student_id");

CREATE INDEX "registered_courses_course_id_idx" ON "registered_courses"("course_id");
CREATE INDEX "registered_courses_status_idx" ON "registered_courses"("status");
CREATE UNIQUE INDEX "registered_courses_enrollment_id_course_id_key" ON "registered_courses"("enrollment_id", "course_id");

CREATE INDEX "assigned_courses_course_id_idx" ON "assigned_courses"("course_id");
CREATE INDEX "assigned_courses_program_level_id_idx" ON "assigned_courses"("program_level_id");
CREATE INDEX "assigned_courses_section_id_idx" ON "assigned_courses"("section_id");
CREATE INDEX "assigned_courses_session_id_idx" ON "assigned_courses"("session_id");
CREATE INDEX "assigned_courses_status_idx" ON "assigned_courses"("status");
CREATE UNIQUE INDEX "assigned_courses_faculty_id_course_id_section_id_session_id_key" ON "assigned_courses"("faculty_id", "course_id", "section_id", "session_id");

CREATE INDEX "timetable_entries_faculty_id_idx" ON "timetable_entries"("faculty_id");
CREATE INDEX "timetable_entries_course_id_idx" ON "timetable_entries"("course_id");
CREATE INDEX "timetable_entries_program_level_id_idx" ON "timetable_entries"("program_level_id");
CREATE INDEX "timetable_entries_section_id_idx" ON "timetable_entries"("section_id");
CREATE INDEX "timetable_entries_session_id_idx" ON "timetable_entries"("session_id");
CREATE INDEX "timetable_entries_day_idx" ON "timetable_entries"("day");

CREATE INDEX "monthly_attendance_enrollment_id_idx" ON "monthly_attendance"("enrollment_id");
CREATE INDEX "monthly_attendance_assigned_course_id_idx" ON "monthly_attendance"("assigned_course_id");
CREATE UNIQUE INDEX "monthly_attendance_enrollment_id_assigned_course_id_month_y_key" ON "monthly_attendance"("enrollment_id", "assigned_course_id", "month", "year");

CREATE INDEX "assessments_course_id_session_id_idx" ON "assessments"("course_id", "session_id");
CREATE INDEX "assessments_program_level_id_idx" ON "assessments"("program_level_id");
CREATE INDEX "assessments_section_id_idx" ON "assessments"("section_id");
CREATE INDEX "assessments_created_by_id_idx" ON "assessments"("created_by_id");
CREATE INDEX "assessments_type_idx" ON "assessments"("type");

CREATE INDEX "results_assessment_id_idx" ON "results"("assessment_id");
CREATE UNIQUE INDEX "results_enrollment_id_assessment_id_key" ON "results"("enrollment_id", "assessment_id");

CREATE INDEX "events_program_id_idx" ON "events"("program_id");
CREATE INDEX "events_program_level_id_idx" ON "events"("program_level_id");
CREATE INDEX "events_start_time_idx" ON "events"("start_time");

CREATE INDEX "announcements_program_id_idx" ON "announcements"("program_id");
CREATE INDEX "announcements_program_level_id_idx" ON "announcements"("program_level_id");
CREATE INDEX "announcements_date_idx" ON "announcements"("date");

-- ============================================
-- INDEXES — Admission Windows
-- ============================================

CREATE INDEX "admission_windows_program_id_idx" ON "admission_windows"("program_id");
CREATE INDEX "admission_windows_discipline_id_idx" ON "admission_windows"("discipline_id");
CREATE INDEX "admission_windows_session_id_idx" ON "admission_windows"("session_id");
CREATE INDEX "admission_windows_opened_by_id_idx" ON "admission_windows"("opened_by_id");
CREATE INDEX "admission_windows_status_idx" ON "admission_windows"("status");
CREATE UNIQUE INDEX "admission_windows_program_id_discipline_id_session_id_key" ON "admission_windows"("program_id", "discipline_id", "session_id");

-- ============================================
-- INDEXES — 002-apply-online new models
-- ============================================

CREATE INDEX "course_disciplines_discipline_id_idx" ON "course_disciplines"("discipline_id");
CREATE UNIQUE INDEX "course_disciplines_course_id_discipline_id_key" ON "course_disciplines"("course_id", "discipline_id");

CREATE INDEX "application_course_selections_course_id_idx" ON "application_course_selections"("course_id");
CREATE UNIQUE INDEX "application_course_selections_application_id_course_id_key" ON "application_course_selections"("application_id", "course_id");

CREATE INDEX "application_status_history_application_id_idx" ON "application_status_history"("application_id");

CREATE INDEX "profile_claim_requests_claimant_user_id_idx" ON "profile_claim_requests"("claimant_user_id");
CREATE INDEX "profile_claim_requests_target_student_id_idx" ON "profile_claim_requests"("target_student_id");
CREATE INDEX "profile_claim_requests_status_idx" ON "profile_claim_requests"("status");

-- ============================================
-- INDEXES — Admission Applications (rebuilt)
-- ============================================

CREATE INDEX "admission_applications_admission_window_id_idx" ON "admission_applications"("admission_window_id");
CREATE INDEX "admission_applications_application_date_idx" ON "admission_applications"("application_date");
CREATE UNIQUE INDEX "admission_applications_student_id_admission_window_id_key" ON "admission_applications"("student_id", "admission_window_id");

-- ============================================
-- FOREIGN KEYS — Academic Structure
-- ============================================

ALTER TABLE "program_levels" ADD CONSTRAINT "program_levels_program_id_fkey" FOREIGN KEY ("program_id") REFERENCES "programs"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "program_disciplines" ADD CONSTRAINT "program_disciplines_program_id_fkey" FOREIGN KEY ("program_id") REFERENCES "programs"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "program_disciplines" ADD CONSTRAINT "program_disciplines_discipline_id_fkey" FOREIGN KEY ("discipline_id") REFERENCES "disciplines"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "sections" ADD CONSTRAINT "sections_program_level_id_fkey" FOREIGN KEY ("program_level_id") REFERENCES "program_levels"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "sections" ADD CONSTRAINT "sections_discipline_id_fkey" FOREIGN KEY ("discipline_id") REFERENCES "disciplines"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "student_enrollments" ADD CONSTRAINT "student_enrollments_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "student_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "student_enrollments" ADD CONSTRAINT "student_enrollments_program_level_id_fkey" FOREIGN KEY ("program_level_id") REFERENCES "program_levels"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "student_enrollments" ADD CONSTRAINT "student_enrollments_discipline_id_fkey" FOREIGN KEY ("discipline_id") REFERENCES "disciplines"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "student_enrollments" ADD CONSTRAINT "student_enrollments_section_id_fkey" FOREIGN KEY ("section_id") REFERENCES "sections"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "student_enrollments" ADD CONSTRAINT "student_enrollments_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "academic_sessions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "courses" ADD CONSTRAINT "courses_program_id_fkey" FOREIGN KEY ("program_id") REFERENCES "programs"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "courses" ADD CONSTRAINT "courses_program_level_id_fkey" FOREIGN KEY ("program_level_id") REFERENCES "program_levels"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "academic_records" ADD CONSTRAINT "academic_records_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "student_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "registered_courses" ADD CONSTRAINT "registered_courses_enrollment_id_fkey" FOREIGN KEY ("enrollment_id") REFERENCES "student_enrollments"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "registered_courses" ADD CONSTRAINT "registered_courses_course_id_fkey" FOREIGN KEY ("course_id") REFERENCES "courses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "assigned_courses" ADD CONSTRAINT "assigned_courses_faculty_id_fkey" FOREIGN KEY ("faculty_id") REFERENCES "faculty_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "assigned_courses" ADD CONSTRAINT "assigned_courses_course_id_fkey" FOREIGN KEY ("course_id") REFERENCES "courses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "assigned_courses" ADD CONSTRAINT "assigned_courses_program_level_id_fkey" FOREIGN KEY ("program_level_id") REFERENCES "program_levels"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "assigned_courses" ADD CONSTRAINT "assigned_courses_section_id_fkey" FOREIGN KEY ("section_id") REFERENCES "sections"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "assigned_courses" ADD CONSTRAINT "assigned_courses_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "academic_sessions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "timetable_entries" ADD CONSTRAINT "timetable_entries_faculty_id_fkey" FOREIGN KEY ("faculty_id") REFERENCES "faculty_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "timetable_entries" ADD CONSTRAINT "timetable_entries_course_id_fkey" FOREIGN KEY ("course_id") REFERENCES "courses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "timetable_entries" ADD CONSTRAINT "timetable_entries_program_level_id_fkey" FOREIGN KEY ("program_level_id") REFERENCES "program_levels"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "timetable_entries" ADD CONSTRAINT "timetable_entries_section_id_fkey" FOREIGN KEY ("section_id") REFERENCES "sections"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "timetable_entries" ADD CONSTRAINT "timetable_entries_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "academic_sessions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "monthly_attendance" ADD CONSTRAINT "monthly_attendance_enrollment_id_fkey" FOREIGN KEY ("enrollment_id") REFERENCES "student_enrollments"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "monthly_attendance" ADD CONSTRAINT "monthly_attendance_assigned_course_id_fkey" FOREIGN KEY ("assigned_course_id") REFERENCES "assigned_courses"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "assessments" ADD CONSTRAINT "assessments_course_id_fkey" FOREIGN KEY ("course_id") REFERENCES "courses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "assessments" ADD CONSTRAINT "assessments_program_level_id_fkey" FOREIGN KEY ("program_level_id") REFERENCES "program_levels"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "assessments" ADD CONSTRAINT "assessments_section_id_fkey" FOREIGN KEY ("section_id") REFERENCES "sections"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "assessments" ADD CONSTRAINT "assessments_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "academic_sessions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "assessments" ADD CONSTRAINT "assessments_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "results" ADD CONSTRAINT "results_assessment_id_fkey" FOREIGN KEY ("assessment_id") REFERENCES "assessments"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "results" ADD CONSTRAINT "results_enrollment_id_fkey" FOREIGN KEY ("enrollment_id") REFERENCES "student_enrollments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "events" ADD CONSTRAINT "events_program_id_fkey" FOREIGN KEY ("program_id") REFERENCES "programs"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "events" ADD CONSTRAINT "events_program_level_id_fkey" FOREIGN KEY ("program_level_id") REFERENCES "program_levels"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "announcements" ADD CONSTRAINT "announcements_program_id_fkey" FOREIGN KEY ("program_id") REFERENCES "programs"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "announcements" ADD CONSTRAINT "announcements_program_level_id_fkey" FOREIGN KEY ("program_level_id") REFERENCES "program_levels"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- ============================================
-- FOREIGN KEYS — Admission & 002-apply-online
-- ============================================

ALTER TABLE "student_profiles" ADD CONSTRAINT "student_profiles_parent_id_fkey" FOREIGN KEY ("parent_id") REFERENCES "parent_profiles"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "admission_windows" ADD CONSTRAINT "admission_windows_program_id_fkey" FOREIGN KEY ("program_id") REFERENCES "programs"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "admission_windows" ADD CONSTRAINT "admission_windows_discipline_id_fkey" FOREIGN KEY ("discipline_id") REFERENCES "disciplines"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "admission_windows" ADD CONSTRAINT "admission_windows_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "academic_sessions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "admission_windows" ADD CONSTRAINT "admission_windows_opened_by_id_fkey" FOREIGN KEY ("opened_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "admission_applications" ADD CONSTRAINT "admission_applications_admission_window_id_fkey" FOREIGN KEY ("admission_window_id") REFERENCES "admission_windows"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "course_disciplines" ADD CONSTRAINT "course_disciplines_course_id_fkey" FOREIGN KEY ("course_id") REFERENCES "courses"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "course_disciplines" ADD CONSTRAINT "course_disciplines_discipline_id_fkey" FOREIGN KEY ("discipline_id") REFERENCES "disciplines"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "application_course_selections" ADD CONSTRAINT "application_course_selections_application_id_fkey" FOREIGN KEY ("application_id") REFERENCES "admission_applications"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "application_course_selections" ADD CONSTRAINT "application_course_selections_course_id_fkey" FOREIGN KEY ("course_id") REFERENCES "courses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "application_status_history" ADD CONSTRAINT "application_status_history_application_id_fkey" FOREIGN KEY ("application_id") REFERENCES "admission_applications"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "application_status_history" ADD CONSTRAINT "application_status_history_changed_by_id_fkey" FOREIGN KEY ("changed_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "profile_claim_requests" ADD CONSTRAINT "profile_claim_requests_claimant_user_id_fkey" FOREIGN KEY ("claimant_user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "profile_claim_requests" ADD CONSTRAINT "profile_claim_requests_target_student_id_fkey" FOREIGN KEY ("target_student_id") REFERENCES "student_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "profile_claim_requests" ADD CONSTRAINT "profile_claim_requests_reviewed_by_id_fkey" FOREIGN KEY ("reviewed_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
