// 004-academic-setup T098 (P3b): moved to the Schedule menu (FR-063); keeps old links working.
import { redirectToSchedule } from "@/lib/schedule/legacy-redirect";

export default async function MovedPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return redirectToSchedule("timetable/print", searchParams);
}
