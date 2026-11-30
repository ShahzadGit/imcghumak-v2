// ============================================
// T029 (004-academic-setup P1): preflight for migration 004_p1_roll_numbers (FR-020, research D5)
//
//   npx tsx prisma/scripts/preflight-004-p1.ts                      # report only; exit 1 on problems
//   npx tsx prisma/scripts/preflight-004-p1.ts --fix-section-names  # rename duplicates (after review)
//
// Checks:
//   1. Section.name must become globally unique → lists duplicate names.
//   2. Student.rollNumber backfill → lists enrollment roll numbers held by more than one student
//      (those students are left without a permanent number and fixed by hand).
// Uses raw SQL only, so it runs both before and after the migration.
// ============================================

import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

type DuplicateSection = { id: number; name: string; discipline_code: string };
type RollCollision = { roll_number: string; students: string[] };

async function duplicateSectionNames(): Promise<DuplicateSection[]> {
  return prisma.$queryRaw<DuplicateSection[]>`
    SELECT s.id, s.name, d.code AS discipline_code
    FROM sections s
    JOIN disciplines d ON d.id = s.discipline_id
    WHERE s.name IN (SELECT name FROM sections GROUP BY name HAVING count(*) > 1)
    ORDER BY s.name, s.id`;
}

async function rollNumberCollisions(): Promise<RollCollision[]> {
  // Latest enrollment per student that has a roll number
  return prisma.$queryRaw<RollCollision[]>`
    WITH latest AS (
      SELECT DISTINCT ON (student_id) student_id, roll_number
      FROM student_enrollments
      WHERE roll_number IS NOT NULL
      ORDER BY student_id, enrolled_at DESC
    )
    SELECT roll_number, array_agg(student_id ORDER BY student_id) AS students
    FROM latest
    GROUP BY roll_number
    HAVING count(*) > 1
    ORDER BY roll_number`;
}

/** Renames every duplicate after the first to {DISCIPLINECODE}-{name}, adding -2, -3 … if still taken. */
async function fixSectionNames(dupes: DuplicateSection[]): Promise<void> {
  const taken = new Set((await prisma.section.findMany({ select: { name: true } })).map((s) => s.name));
  const seen = new Set<string>();
  console.log("\nRenaming duplicate section names (old → new):");
  for (const s of dupes) {
    if (!seen.has(s.name)) {
      seen.add(s.name); // the first one keeps its name
      continue;
    }
    const base = `${s.discipline_code}-${s.name}`;
    let candidate = base;
    for (let i = 2; taken.has(candidate); i++) candidate = `${base}-${i}`;
    await prisma.section.update({ where: { id: s.id }, data: { name: candidate } });
    taken.add(candidate);
    console.log(`  section ${s.id}: "${s.name}" → "${candidate}"`);
  }
}

async function main() {
  const fix = process.argv.includes("--fix-section-names");

  const counts = await prisma.$queryRaw<{ table: string; count: bigint }[]>`
    SELECT 'sections' AS table, count(*) FROM sections
    UNION ALL SELECT 'student_profiles', count(*) FROM student_profiles
    UNION ALL SELECT 'student_enrollments', count(*) FROM student_enrollments
    UNION ALL SELECT 'student_enrollments with roll_number', count(*) FROM student_enrollments WHERE roll_number IS NOT NULL`;
  console.log("Preflight counts:");
  for (const c of counts) console.log(`  ${c.table}: ${c.count}`);

  let dupes = await duplicateSectionNames();
  if (dupes.length > 0 && fix) {
    await fixSectionNames(dupes);
    dupes = await duplicateSectionNames();
  }
  const collisions = await rollNumberCollisions();

  console.log(`\nDuplicate section names: ${dupes.length === 0 ? "none" : ""}`);
  for (const s of dupes) console.log(`  "${s.name}" (section ${s.id}, discipline ${s.discipline_code})`);

  console.log(`Roll numbers shared by several students: ${collisions.length === 0 ? "none" : ""}`);
  for (const c of collisions) console.log(`  ${c.roll_number}: ${c.students.join(", ")} (left without a permanent number)`);

  if (dupes.length > 0) {
    console.error("\n✗ Fix duplicate section names first (review, then rerun with --fix-section-names).");
    process.exitCode = 1;
  } else if (collisions.length > 0) {
    console.error("\n✗ Roll-number collisions found; they will be left null by the backfill and must be fixed by hand.");
    process.exitCode = 1;
  } else {
    console.log("\n✓ Ready for 004_p1_roll_numbers");
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
