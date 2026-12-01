"use client";

// ============================================
// T071 (004-academic-setup P3): periods and shifts screen (US6; FR-050, FR-051)
// Period sets (list + editor), shifts, the per-session shift → period set schedule, program default shifts
// and section overrides. Results are announced through a polite live region.
// ============================================

import { useId, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DAY_SHORT } from "@/lib/timetable/clash-engine";
import { deletePeriodSet, saveShift, setProgramDefaultShift, setSectionShift, setShiftSchedule, type PeriodsData, type PeriodSetDto } from "./actions";
import { PeriodSetForm } from "./PeriodSetForm";

const NONE = "none";

export function PeriodsClient({ data }: { data: PeriodsData }) {
  const router = useRouter();
  const ids = useId();
  const [editing, setEditing] = useState<PeriodSetDto | "new" | null>(null);
  const [status, setStatus] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const active = data.sessions.find((s) => s.isActive) ?? data.sessions[0];
  const [sessionId, setSessionId] = useState(active ? String(active.id) : "");
  const [newShift, setNewShift] = useState("");

  function done(message: string) {
    setError(null);
    setStatus("");
    setStatus(message);
    router.refresh();
  }

  function run(action: () => Promise<{ success: boolean; error?: string }>, message: string) {
    startTransition(async () => {
      const res = await action();
      if (res.success) done(message);
      else setError(res.error ?? "Something went wrong");
    });
  }

  const activeShifts = data.shifts.filter((s) => s.isActive);
  const activeSets = data.periodSets.filter((s) => s.isActive);

  return (
    <div className="space-y-8">
      <p role="status" aria-live="polite" className="text-sm">
        {status}
      </p>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}

      {/* Period sets */}
      <section aria-labelledby={`${ids}-sets`} className="space-y-3">
        <div className="flex items-center justify-between gap-4">
          <h3 id={`${ids}-sets`} className="text-lg font-semibold">
            Period sets
          </h3>
          {editing === null && (
            <Button type="button" onClick={() => setEditing("new")}>
              New period set
            </Button>
          )}
        </div>
        {editing !== null && (
          <PeriodSetForm
            key={editing === "new" ? "new" : editing.id}
            initial={editing === "new" ? null : editing}
            onDone={(message) => {
              setEditing(null);
              if (message) done(message);
            }}
          />
        )}
        {data.periodSets.length === 0 ? (
          <p className="text-sm text-muted-foreground">No period sets yet.</p>
        ) : (
          <ul className="grid gap-3 md:grid-cols-2">
            {data.periodSets.map((set) => (
              <li key={set.id} className="space-y-2 rounded-md border p-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-medium">
                      {set.name} {!set.isActive && <Badge variant="secondary">Inactive</Badge>}
                    </p>
                    <p className="text-sm text-muted-foreground">{set.days.map((d) => DAY_SHORT[d]).join(", ")}</p>
                  </div>
                  <div className="flex gap-1">
                    <Button type="button" variant="outline" size="sm" onClick={() => setEditing(set)} aria-label={`Edit ${set.name}`}>
                      Edit
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={isPending}
                      aria-label={`Delete ${set.name}`}
                      onClick={() => run(() => deletePeriodSet({ id: set.id }), `Period set "${set.name}" deleted.`)}
                    >
                      Delete
                    </Button>
                  </div>
                </div>
                <ol className="text-sm">
                  {set.periods.map((p) => (
                    <li key={p.id} className={p.isBreak ? "text-muted-foreground italic" : undefined}>
                      {p.label}: {p.start}–{p.end}
                      {p.isBreak && " (break)"}
                    </li>
                  ))}
                </ol>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Shifts */}
      <section aria-labelledby={`${ids}-shifts`} className="space-y-3">
        <h3 id={`${ids}-shifts`} className="text-lg font-semibold">
          Shifts
        </h3>
        <form
          className="flex flex-wrap items-end gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            const name = newShift.trim();
            if (!name) {
              setError("Shift name is required");
              return;
            }
            run(async () => {
              const r = await saveShift({ name, isActive: true });
              if (r.success) setNewShift("");
              return r;
            }, `Shift "${name}" added.`);
          }}
        >
          <div className="space-y-1.5">
            <Label htmlFor={`${ids}-new-shift`}>New shift</Label>
            <Input id={`${ids}-new-shift`} className="w-48" value={newShift} onChange={(e) => setNewShift(e.target.value)} />
          </div>
          <Button type="submit" variant="outline" disabled={isPending}>
            Add shift
          </Button>
        </form>

        <div className="space-y-1.5">
          <Label htmlFor={`${ids}-session`}>Session</Label>
          <Select value={sessionId} onValueChange={setSessionId}>
            <SelectTrigger id={`${ids}-session`} className="w-48">
              <SelectValue placeholder="Session" />
            </SelectTrigger>
            <SelectContent>
              {data.sessions.map((s) => (
                <SelectItem key={s.id} value={String(s.id)}>
                  {s.name}
                  {s.isActive ? " (active)" : ""}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <table className="w-full max-w-2xl text-sm">
          <caption className="sr-only">Shifts and their period set for the chosen session</caption>
          <thead>
            <tr className="border-b text-left">
              <th scope="col" className="py-2 pr-4">Shift</th>
              <th scope="col" className="py-2 pr-4">Period set this session</th>
              <th scope="col" className="py-2">Status</th>
            </tr>
          </thead>
          <tbody>
            {data.shifts.map((shift) => {
              const current = data.schedules[`${shift.id}:${sessionId}`];
              return (
                <tr key={shift.id} className="border-b">
                  <th scope="row" className="py-2 pr-4 text-left font-medium">
                    {shift.name}
                  </th>
                  <td className="py-2 pr-4">
                    <Select
                      value={current ? String(current) : NONE}
                      disabled={!sessionId || isPending}
                      onValueChange={(v) =>
                        run(
                          () => setShiftSchedule({ shiftId: shift.id, sessionId: Number(sessionId), periodSetId: v === NONE ? null : Number(v) }),
                          `${shift.name} now uses ${v === NONE ? "no period set" : data.periodSets.find((s) => s.id === Number(v))?.name} this session.`
                        )
                      }
                    >
                      <SelectTrigger className="w-56" aria-label={`Period set for ${shift.name}`}>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value={NONE}>None</SelectItem>
                        {activeSets.map((s) => (
                          <SelectItem key={s.id} value={String(s.id)}>
                            {s.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </td>
                  <td className="py-2">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      disabled={isPending}
                      onClick={() =>
                        run(
                          () => saveShift({ id: shift.id, name: shift.name, isActive: !shift.isActive }),
                          `${shift.name} ${shift.isActive ? "deactivated" : "activated"}.`
                        )
                      }
                    >
                      {shift.isActive ? "Active · deactivate" : "Inactive · activate"}
                    </Button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>

      {/* Defaults and overrides */}
      <section aria-labelledby={`${ids}-defaults`} className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-3">
          <h3 id={`${ids}-defaults`} className="text-lg font-semibold">
            Program default shift
          </h3>
          {data.programs.map((p) => (
            <div key={p.id} className="flex items-center gap-3">
              <span className="w-20 text-sm font-medium">{p.code}</span>
              <ShiftSelect
                label={`Default shift for ${p.code}`}
                value={p.defaultShiftId}
                shifts={activeShifts}
                noneLabel="No default"
                disabled={isPending}
                onChange={(shiftId) =>
                  run(() => setProgramDefaultShift({ programId: p.id, shiftId }), `${p.code} default shift updated.`)
                }
              />
            </div>
          ))}
        </div>
        <div className="space-y-3">
          <h3 className="text-lg font-semibold">Section shift (override)</h3>
          {data.sections.length === 0 ? (
            <p className="text-sm text-muted-foreground">No active sections.</p>
          ) : (
            data.sections.map((s) => (
              <div key={s.id} className="flex items-center gap-3">
                <span className="w-32 text-sm font-medium">{s.name}</span>
                <ShiftSelect
                  label={`Shift for section ${s.name}`}
                  value={s.shiftId}
                  shifts={activeShifts}
                  noneLabel={`Program default (${s.program})`}
                  disabled={isPending}
                  onChange={(shiftId) => run(() => setSectionShift({ sectionId: s.id, shiftId }), `Section ${s.name} shift updated.`)}
                />
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
}

function ShiftSelect(props: {
  label: string;
  value: number | null;
  shifts: { id: number; name: string }[];
  noneLabel: string;
  disabled: boolean;
  onChange: (shiftId: number | null) => void;
}) {
  return (
    <Select
      value={props.value ? String(props.value) : NONE}
      disabled={props.disabled}
      onValueChange={(v) => props.onChange(v === NONE ? null : Number(v))}
    >
      <SelectTrigger className="w-56" aria-label={props.label}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={NONE}>{props.noneLabel}</SelectItem>
        {props.shifts.map((s) => (
          <SelectItem key={s.id} value={String(s.id)}>
            {s.name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
