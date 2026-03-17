-- CreateEnum
CREATE TYPE "StudentStatus" AS ENUM ('APPLICANT', 'ADMITTED', 'ENROLLED', 'SUSPENDED', 'WITHDRAWN', 'EXPELLED', 'REJECTED', 'GRADUATED');

-- CreateEnum
CREATE TYPE "Gender" AS ENUM ('MALE', 'FEMALE', 'OTHER');

-- CreateEnum
CREATE TYPE "ApplicationStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

-- AlterTable
ALTER TABLE "student_profiles" ADD COLUMN     "application_date" TIMESTAMP(3),
ADD COLUMN     "avatar" TEXT,
ADD COLUMN     "board_or_uni_reg" TEXT,
ADD COLUMN     "class_id" INTEGER,
ADD COLUMN     "cnic" TEXT,
ADD COLUMN     "contact" TEXT,
ADD COLUMN     "contact_wtp" TEXT,
ADD COLUMN     "dob" TIMESTAMP(3),
ADD COLUMN     "gender" "Gender",
ADD COLUMN     "graduation_date" TIMESTAMP(3),
ADD COLUMN     "group_id" INTEGER,
ADD COLUMN     "last_institute" TEXT,
ADD COLUMN     "present_address" TEXT,
ADD COLUMN     "section_id" INTEGER,
ADD COLUMN     "session" TEXT,
ADD COLUMN     "status" "StudentStatus" NOT NULL DEFAULT 'APPLICANT';

-- CreateTable
CREATE TABLE "admission_applications" (
    "id" TEXT NOT NULL,
    "student_id" TEXT NOT NULL,
    "applied_class" TEXT,
    "application_date" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "decision_date" TIMESTAMP(3),
    "status" "ApplicationStatus" NOT NULL DEFAULT 'PENDING',
    "documents" TEXT,
    "remarks" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "admission_applications_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "admission_applications_student_id_idx" ON "admission_applications"("student_id");

-- CreateIndex
CREATE INDEX "admission_applications_status_idx" ON "admission_applications"("status");

-- CreateIndex
CREATE UNIQUE INDEX "student_profiles_cnic_key" ON "student_profiles"("cnic");

-- CreateIndex
CREATE UNIQUE INDEX "student_profiles_board_or_uni_reg_key" ON "student_profiles"("board_or_uni_reg");

-- CreateIndex
CREATE INDEX "student_profiles_status_idx" ON "student_profiles"("status");

-- CreateIndex
CREATE INDEX "student_profiles_class_id_idx" ON "student_profiles"("class_id");

-- CreateIndex
CREATE INDEX "student_profiles_session_idx" ON "student_profiles"("session");

-- AddForeignKey
ALTER TABLE "admission_applications" ADD CONSTRAINT "admission_applications_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "student_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;
