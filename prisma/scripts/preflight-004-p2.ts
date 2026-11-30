// ============================================
// T050 (004-academic-setup P2): preflight for migration 004_p2_class_groups (research D2, D5)
//
//   npx tsx prisma/scripts/preflight-004-p2.ts    # report only
//
// Reports:
//   1. Row counts of the affected tables (record them with the migration).
//   2. Course-sections with more than one ACTIVE teacher. The migration keeps the newest ACTIVE row and
//      marks the others INACTIVE; this list is the "migration report" for those rows.
//   3. Assignments whose program level differs from the course's level (left as they are, fix by hand).
// Exits 1 only for (3), which the migration cannot settle on its own.
// Uses raw SQL only, so it runs both before and after the migration.
// ============================================

import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

type Count = { table_name: string; rows: bigint };
type ActiveDuplicate = { course_id: number; section_id: number; session_id: number; ids: number[] };
type LevelMismatch = { id: number; course_id: number; program_level_id: number; course_level_id: number };

async function main(): Promise<void> {
  const counts = await prisma.$queryRaw<Count[]>`
    SELECT 'assigned_courses' AS table_name, count(*) AS rows FROM assigned_courses
    UNION ALL SELECT 'monthly_attendance', count(*) FROM monthly_attendance
    UNION ALL SELECT 'timetable_entries', count(*) FROM timetable_entries
    UNION ALL SELECT 'courses', count(*) FROM courses
    UNION ALL SELECT 'sections', count(*) FROM sections`;
  console.log("Row counts:");
  for (const c of counts) console.log(`  ${c.table_name.padEnd(20)} ${c.rows}`);

  const duplicates = await prisma.$queryRaw<ActiveDuplicate[]>`
    SELECT course_id, section_id, session_id,
           array_agg(id ORDER BY assigned_at DESC, id DESC) AS ids
    FROM assigned_courses
    WHERE status = 'ACTIVE'
    GROUP BY course_id, section_id, session_id
    HAVING count(*) > 1
    ORDER BY course_id, section_id, session_id`;
  console.log(`\nCourse-sections with more than one ACTIVE teacher: ${duplicates.length}`);
  for (const d of duplicates) {
    const [keep, ...rest] = d.ids;
    console.log(
      `  course ${d.course_id} / section ${d.section_id} / session ${d.session_id}: keep #${keep}, set INACTIVE ${rest
        .map((id) => `#${id}`)
        .join(", ")}`
    );
  }

  const mismatches = await prisma.$queryRaw<LevelMismatch[]>`
    SELECT a.id, a.course_id, a.program_level_id, c.program_level_id AS course_level_id
    FROM assigned_courses a
    JOIN courses c ON c.id = a.course_id
    WHERE a.program_level_id <> c.program_level_id
    ORDER BY a.id`;
  console.log(`\nAssignments whose level differs from the course's level: ${mismatches.length}`);
  for (const m of mismatches) {
    console.log(`  #${m.id}: course ${m.course_id} is level ${m.course_level_id}, assignment says ${m.program_level_id}`);
  }

  if (mismatches.length > 0) {
    console.error("\nFix the level mismatches above before migrating.");
    process.exitCode = 1;
  } else {
    console.log("\nPreflight OK.");
  }
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
