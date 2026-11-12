/*
  Warnings:

  - Made the column `admission_window_id` on table `admission_applications` required. This step will fail if there are existing NULL values in that column.
  - Made the column `preference_order` on table `admission_applications` required. This step will fail if there are existing NULL values in that column.

*/
-- AlterTable
ALTER TABLE "admission_applications" ALTER COLUMN "admission_window_id" SET NOT NULL,
ALTER COLUMN "preference_order" SET NOT NULL;
