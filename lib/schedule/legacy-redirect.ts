// ============================================
// 004-academic-setup T098 (P3b): old Academic Setup addresses of the schedule pages redirect here (FR-063)
// ============================================

import { redirect } from "next/navigation";
import { SCHEDULE_BASE } from "./tabs";

type Params = Record<string, string | string[] | undefined>;

/** Redirects to `${SCHEDULE_BASE}/${subPath}`, keeping the query string. */
export async function redirectToSchedule(subPath: string, searchParams: Promise<Params>): Promise<never> {
  const params = await searchParams;
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    for (const v of Array.isArray(value) ? value : value === undefined ? [] : [value]) query.append(key, v);
  }
  const qs = query.toString();
  redirect(`${SCHEDULE_BASE}/${subPath}${qs ? `?${qs}` : ""}`);
}
