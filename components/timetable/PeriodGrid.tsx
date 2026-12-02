// ============================================
// T106 (004-academic-setup P3b): read-only period grid (FR-058, FR-060, SC-008; research D9)
// Rows are sections (or combined classes), columns are periods. There are no day columns: a class that does not
// run every day shows its days ("Tue, Thu"). A semantic table (caption, row and column headers), so a screen
// reader announces "ICS-A, P1 08:00–08:45" for each cell. Server-compatible (no hooks). Print: A4 landscape.
// ============================================

import type { PeriodGrid as PeriodGridData, PeriodGridRow } from "@/lib/timetable/period-grid";
import { formatRange } from "@/lib/timetable/time";
import { cn } from "@/lib/utils";

interface PeriodGridProps {
  grid: PeriodGridData;
  /** Hide the teacher line (a teacher's own view) or the sections line (a section's own view) */
  hide?: { teacher?: boolean; sections?: boolean };
  /** Header of the row column ("Section", "Class") */
  rowHeader?: string;
  className?: string;
}

function loadSummary(row: PeriodGridRow): string {
  const parts = row.perCourse.map((c) => `${c.course} ${c.periods}`);
  return row.perCourse.length > 1 ? `${parts.join(" + ")} = ${row.total}` : String(row.total);
}

export function PeriodGrid({ grid, hide, rowHeader = "Section", className }: PeriodGridProps) {
  const colCount = grid.columns.length + 1 + (grid.showTotals ? 1 : 0);
  return (
    <div className={cn("period-grid overflow-x-auto", className)}>
      <table className="w-full border-collapse text-sm print:text-[9pt]">
        <caption className="mb-2 text-left text-base font-semibold print:text-[12pt]">{grid.title}</caption>
        <thead>
          <tr>
            <th scope="col" className="w-32 border bg-muted/50 p-2 text-left print:p-1">
              {rowHeader}
            </th>
            {grid.columns.map((c) => (
              <th key={c.key} scope="col" className={cn("border bg-muted/50 p-2 text-left print:p-1", c.isBreak && "w-12")}>
                <span className="block">{c.label}</span>
                <span className="block text-xs font-normal text-muted-foreground">{formatRange(c.startMinute, c.endMinute)}</span>
              </th>
            ))}
            {grid.showTotals && (
              <th scope="col" className="border bg-muted/50 p-2 text-left print:p-1">
                Periods/week
              </th>
            )}
          </tr>
        </thead>
        <tbody>
          {grid.rows.length === 0 ? (
            <tr>
              <td colSpan={colCount} className="border p-4 text-center text-muted-foreground">
                No classes scheduled.
              </td>
            </tr>
          ) : (
            grid.rows.map((row) => (
              <tr key={row.label}>
                <th scope="row" className="border p-2 text-left align-top font-medium print:p-1">
                  {row.label}
                </th>
                {grid.columns.map((c) =>
                  c.isBreak ? (
                    <td key={c.key} className="border bg-muted/40 p-2 text-center text-xs text-muted-foreground italic print:p-1">
                      Break
                    </td>
                  ) : (
                    <td key={c.key} className="border p-2 align-top print:p-1">
                      {row.cells[c.key].length === 0 ? (
                        <span className="sr-only">Free</span>
                      ) : (
                        <ul className="space-y-1.5">
                          {row.cells[c.key].map((i) => (
                            <li key={`${i.course}-${i.sections.join("+")}-${i.days ?? "all"}-${i.room ?? ""}`} className="leading-tight">
                              <span className="block font-medium">
                                {i.course}
                                {i.days && <span className="font-normal"> ({i.days})</span>}
                              </span>
                              {!hide?.sections && i.sections.length > 1 && (
                                <span className="block text-xs">{i.sections.join(" + ")}</span>
                              )}
                              {!hide?.teacher && <span className="block text-xs text-muted-foreground">{i.teacher ?? "No teacher"}</span>}
                              {i.room && <span className="block text-xs text-muted-foreground">{i.room}</span>}
                            </li>
                          ))}
                        </ul>
                      )}
                    </td>
                  )
                )}
                {grid.showTotals && <td className="border p-2 align-top whitespace-nowrap print:p-1">{loadSummary(row)}</td>}
              </tr>
            ))
          )}
        </tbody>
        {grid.showTotals && grid.rows.length > 1 && (
          <tfoot>
            <tr>
              <th scope="row" colSpan={grid.columns.length + 1} className="border p-2 text-right font-semibold print:p-1">
                Total periods per week
              </th>
              <td className="border p-2 font-semibold print:p-1">{grid.grandTotal}</td>
            </tr>
          </tfoot>
        )}
      </table>
    </div>
  );
}
