// ============================================
// T035 (004-academic-setup P1): elective combinations (FR-021)
// Students with the same electives share a combination key, e.g. "CS+PHY".
// Pure and client-safe.
// ============================================

/** Sorted elective codes joined with "+"; "" when the student has no electives. */
export function combinationKey(electiveCodes: readonly string[]): string {
  return [...electiveCodes].sort((a, b) => a.localeCompare(b)).join("+");
}

export type CombinationBucket<T> = { key: string; electives: string[]; members: T[] };

/** Groups items by their elective combination; groups sorted by key, members keep input order. */
export function groupByCombination<T extends { electiveCodes: readonly string[] }>(
  items: readonly T[]
): CombinationBucket<T>[] {
  const groups = new Map<string, CombinationBucket<T>>();
  for (const item of items) {
    const key = combinationKey(item.electiveCodes);
    let group = groups.get(key);
    if (!group) {
      group = { key, electives: [...item.electiveCodes].sort((a, b) => a.localeCompare(b)), members: [] };
      groups.set(key, group);
    }
    group.members.push(item);
  }
  return [...groups.values()].sort((a, b) => a.key.localeCompare(b.key));
}

/** Merit order (FR-025): percentage descending, missing marks last, ties alphabetical. */
export function compareByMerit(
  a: { fullName: string; meritPercentage: number | null; id: string },
  b: { fullName: string; meritPercentage: number | null; id: string }
): number {
  const pa = a.meritPercentage ?? -1;
  const pb = b.meritPercentage ?? -1;
  if (pa !== pb) return pb - pa;
  return compareByName(a, b);
}

/** Alphabetical by full name, then id so the order is stable. */
export function compareByName(a: { fullName: string; id: string }, b: { fullName: string; id: string }): number {
  return a.fullName.localeCompare(b.fullName, "en", { sensitivity: "base" }) || a.id.localeCompare(b.id);
}
