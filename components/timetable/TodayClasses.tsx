// ============================================
// T086 (004-academic-setup P3): "Today's classes" for the faculty and student dashboards (FR-060)
// Server component: reads the signed-in user's PUBLISHED timetable and lists today's slots.
// ============================================

import Link from "next/link";
import { getMyTimetable } from "@/lib/timetable/my-timetable";
import { DAY_NAMES, type DayName } from "@/lib/timetable/clash-engine";
import { formatRange } from "@/lib/timetable/time";

/** Today's weekday in Pakistan time; Sunday has no classes. */
function today(): DayName | null {
  const name = new Intl.DateTimeFormat("en-US", { weekday: "long", timeZone: "Asia/Karachi" }).format(new Date()).toUpperCase();
  return (DAY_NAMES as readonly string[]).includes(name) ? (name as DayName) : null;
}

export async function TodayClasses({ href }: { href: string }) {
  const res = await getMyTimetable();
  const day = today();
  if (!res.success) return <p className="text-sm text-muted-foreground">{res.error}</p>;
  // Per-day PUBLISHED rows (the grid itself has no day columns since P3b)
  const cells = res.data.grid && day ? (res.data.slots ?? []).filter((c) => c.day === day) : [];

  return (
    <div className="space-y-3">
      {!res.data.grid ? (
        <p className="text-sm text-muted-foreground">{res.data.message}</p>
      ) : cells.length === 0 ? (
        <p className="text-sm text-muted-foreground">No classes today.</p>
      ) : (
        <ul className="divide-y">
          {cells.map((c) => (
            <li key={`${c.startMinute}-${c.course}`} className="flex flex-wrap justify-between gap-2 py-2 text-sm">
              <span className="font-medium">
                {formatRange(c.startMinute, c.endMinute)} · {c.course}
              </span>
              <span className="text-muted-foreground">
                {[c.sections.join(" + "), c.room].filter(Boolean).join(" · ")}
              </span>
            </li>
          ))}
        </ul>
      )}
      <Link href={href} className="text-sm font-medium underline underline-offset-4">
        View my full timetable
      </Link>
    </div>
  );
}
