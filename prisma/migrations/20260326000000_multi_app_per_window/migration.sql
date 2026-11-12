-- AlterTable: Allow multiple applications per student per window (different elective combos)
-- Drop the old unique constraint (studentId, admissionWindowId)
-- Add new unique constraint (studentId, admissionWindowId, preferenceOrder)

DROP INDEX IF EXISTS "admission_applications_student_id_admission_window_id_key";

CREATE UNIQUE INDEX "admission_applications_student_id_admission_window_id_prefere_key"
ON "admission_applications"("student_id", "admission_window_id", "preference_order");
