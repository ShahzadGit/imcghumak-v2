// ============================================
// T013 (004-academic-setup): shared merit calculation
// Merit = best AcademicRecord percentage (marksObtained ÷ totalMarks × 100).
// Used by the admissions merit list and by roll-number ordering (FR-025).
// ============================================

export type MarksRecord = {
  totalMarks: number | null;
  marksObtained: number | null;
};

/** The record with the highest percentage, plus that percentage. Null if none is usable. */
export function bestRecord<T extends MarksRecord>(records: readonly T[]): (T & { percentage: number }) | null {
  let best: (T & { percentage: number }) | null = null;
  for (const record of records) {
    if (record.totalMarks == null || record.marksObtained == null || record.totalMarks <= 0) continue;
    const percentage = (record.marksObtained / record.totalMarks) * 100;
    if (!best || percentage > best.percentage) {
      best = { ...record, percentage };
    }
  }
  return best;
}

/** Highest percentage across the records, or null. */
export function bestPercentage(records: readonly MarksRecord[]): number | null {
  return bestRecord(records)?.percentage ?? null;
}
