// ============================================
// T079 (004-academic-setup P3): read-only week grid (FR-058, FR-060, SC-008)
// A semantic table (caption, column and row headers) so screen readers announce "Monday, P1 08:00–08:45"
// for each cell. Server-compatible (no hooks). Print: fits one A4 landscape page (see .week-grid print CSS).
// ============================================

import { DAY_LONG, DAY_SHORT } from "@/lib/timetable/clash-engine";
import { formatRange } from "@/lib/timetable/time";
import { cellsAt, type WeekGrid as WeekGridData } from "@/lib/timetable/week-grid";
import { cn } from "@/lib/utils";

interface WeekGridProps {
  grid: WeekGridData;
  /** Hide the teacher line (e.g. the teacher's own view) or the sections line (a section's view) */
  hide?: { teacher?: boolean; sections?: boolean };
  className?: string;
}

export function WeekGrid({ grid, hide, className }: WeekGridProps) {
  return (
    <div className={cn("week-grid overflow-x-auto", className)}>
      <table className="w-full border-collapse text-sm print:text-[9pt]">
        <caption className="mb-2 text-left text-base font-semibold print:text-[12pt]">{grid.title}</caption>
        <thead>
          <tr>
            <th scope="col" className="w-28 border bg-muted/50 p-2 text-left print:p-1">
              Period
            </th>
            {grid.days.map((d) => (
              <th key={d} scope="col" className="border bg-muted/50 p-2 text-left print:p-1">
                <abbr title={DAY_LONG[d]} className="no-underline">
                  {DAY_SHORT[d]}
                </abbr>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {grid.rows.length === 0 ? (
            <tr>
              <td colSpan={grid.days.length + 1} className="border p-4 text-center text-muted-foreground">
                No classes scheduled.
              </td>
            </tr>
          ) : (
            grid.rows.map((row) => (
              <tr key={`${row.startMinute}-${row.endMinute}`} className={row.isBreak ? "bg-muted/40" : undefined}>
                <th scope="row" className="border p-2 text-left align-top font-medium print:p-1">
                  <span className="block">{row.label}</span>
                  <span className="block text-xs font-normal text-muted-foreground">{formatRange(row.startMinute, row.endMinute)}</span>
                </th>
                {row.isBreak ? (
                  <td colSpan={grid.days.length} className="border p-2 text-center text-muted-foreground italic print:p-1">
                    Break
                  </td>
                ) : (
                  grid.days.map((d) => {
                    const cells = cellsAt(grid, d, row);
                    return (
                      <td key={d} className="border p-2 align-top print:p-1">
                        {cells.length === 0 ? (
                          <span className="sr-only">Free</span>
                        ) : (
                          <ul className="space-y-1.5">
                            {cells.map((c) => (
                              <li key={`${c.course}-${c.startMinute}-${c.room ?? ""}`} className="leading-tight">
                                <span className="block font-medium">{c.course}</span>
                                {!hide?.sections && c.sections.length > 0 && (
                                  <span className="block text-xs">{c.sections.join(" + ")}</span>
                                )}
                                {!hide?.teacher && (
                                  <span className="block text-xs text-muted-foreground">{c.teacher ?? "No teacher"}</span>
                                )}
                                {c.room && <span className="block text-xs text-muted-foreground">{c.room}</span>}
                                {c.startMinute !== row.startMinute && (
                                  <span className="block text-xs text-muted-foreground">{formatRange(c.startMinute, c.endMinute)}</span>
                                )}
                              </li>
                            ))}
                          </ul>
                        )}
                      </td>
                    );
                  })
                )}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}
