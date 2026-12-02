// ============================================
// 004-academic-setup T090: audit-log viewer filters from the URL (FR-070)
// Pure and client-safe. Bad values are dropped, never thrown: the page shows everything instead.
// ============================================

export type AuditFilters = {
  entityType: string | null;
  /** Inclusive start (local midnight of the chosen day). */
  from: Date | null;
  /** Exclusive end (local midnight of the day after the chosen "to" day). */
  to: Date | null;
  page: number;
};

type SearchParams = Record<string, string | string[] | undefined>;

const ENTITY_RE = /^[A-Za-z][A-Za-z0-9]{0,63}$/;
const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

function first(v: string | string[] | undefined): string {
  return (Array.isArray(v) ? v[0] : v)?.trim() ?? "";
}

/** "2026-12-01" → local midnight, plus `addDays`; null for anything that is not a real date. */
function day(value: string, addDays = 0): Date | null {
  const m = DATE_RE.exec(value);
  if (!m) return null;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const date = new Date(y, mo - 1, d);
  if (date.getFullYear() !== y || date.getMonth() !== mo - 1 || date.getDate() !== d) return null;
  return addDays ? new Date(y, mo - 1, d + addDays) : date;
}

export function parseAuditFilters(sp: SearchParams): AuditFilters {
  const entity = first(sp.entity);
  const page = Number.parseInt(first(sp.page), 10);
  return {
    entityType: ENTITY_RE.test(entity) ? entity : null,
    from: day(first(sp.from)),
    to: day(first(sp.to), 1),
    page: Number.isFinite(page) && page >= 1 ? page : 1,
  };
}

/** Date → "YYYY-MM-DD" in local time (to refill the form's date inputs). */
export function toDateInput(date: Date | null, minusDays = 0): string {
  if (!date) return "";
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate() - minusDays);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
