// ============================================
// T056 (004-academic-setup P2): teacher load panel (FR-044)
// Planned = Σ weekly targets of ACTIVE classes (a combined class counts once). Scheduled comes from the
// timetable (P3). Over the limit is a warning only and is shown with an icon and text, not colour alone.
// ============================================

import { AlertTriangle } from "lucide-react";
import type { TeacherLoad } from "./actions";

interface LoadPanelProps {
  load: TeacherLoad[];
  maxPerWeek: number;
}

export function LoadPanel({ load, maxPerWeek }: LoadPanelProps) {
  const rows = load.filter((l) => l.plannedPeriods > 0 || l.isActive);
  return (
    <section aria-labelledby="load-heading" className="space-y-2 rounded-md border p-4">
      <h3 id="load-heading" className="font-semibold">
        Teacher load
      </h3>
      <p className="text-sm text-muted-foreground">
        Periods per week across all levels in this session. Limit: {maxPerWeek}.
      </p>
      {rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">No teachers yet.</p>
      ) : (
        <table className="w-full text-sm">
          <caption className="sr-only">Planned and scheduled periods per teacher</caption>
          <thead>
            <tr className="text-left">
              <th scope="col" className="py-1 font-medium">
                Teacher
              </th>
              <th scope="col" className="py-1 text-right font-medium">
                Planned
              </th>
              <th scope="col" className="py-1 text-right font-medium">
                Scheduled
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((l) => (
              <tr key={l.facultyId} className="border-t">
                <th scope="row" className="py-1 text-left font-normal">
                  {l.name}
                  {!l.isActive && <span className="text-muted-foreground"> (deactivated)</span>}
                </th>
                <td className={`py-1 text-right ${l.overWeeklyLimit ? "font-semibold text-destructive" : ""}`}>
                  {l.overWeeklyLimit && (
                    <span className="mr-1 inline-flex items-center gap-1">
                      <AlertTriangle className="size-3.5" aria-hidden="true" />
                      Over limit:
                    </span>
                  )}
                  {l.plannedPeriods}
                </td>
                <td className="py-1 text-right text-muted-foreground">{l.scheduledPeriods}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}
