"use client";

// ============================================
// T078 (004-academic-setup P3): section timetable editor (US7; FR-053, FR-055, FR-056, SC-006, SC-007, Art. VII)
// - Grid: days × periods (role="grid", roving focus). Break rows take nothing.
// - Placing: native drag and drop, or the keyboard: "Pick" a class (or Enter on a placed slot → Move), arrows to
//   a cell, Enter to place, Esc to cancel.
// - The shared clash engine runs in the browser on every change (inside a transition); clash cells show colour,
//   an icon and text, and results are announced through a polite live region.
// - Every entry needs a room; Save stays disabled while any entry has none or any hard clash exists.
// - Publish (with the combined-class confirmation) and Discard act on the saved state.
// ============================================

import { memo, useCallback, useEffect, useId, useMemo, useRef, useState, useTransition } from "react";
import { AlertTriangle, GripVertical, MoveRight, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { checkClashes, DAY_LONG, DAY_SHORT, type Clash, type ClashReport, type DayName } from "@/lib/timetable/clash-engine";
import { slotKey, toSlot } from "@/lib/timetable/slots";
import { formatRange } from "@/lib/timetable/time";
import { cn } from "@/lib/utils";
import {
  discardSectionChanges,
  previewPublish,
  publishSection,
  saveSectionTimetable,
  type PlaceableGroup,
  type PublishPreview,
  type SectionTimetable,
} from "./actions";

type Draft = {
  classGroupId: number;
  day: DayName;
  periodId: number;
  startMinute: number;
  endMinute: number;
  roomId: number | null;
};
type Period = NonNullable<SectionTimetable["periodSet"]>["periods"][number];
type Held = { groupId: number; from: Draft | null };

const keyOf = (e: Pick<Draft, "classGroupId" | "day" | "startMinute">) => slotKey(e.classGroupId, e.day, e.startMinute);
const cellId = (day: DayName, periodId: number) => `${day}:${periodId}`;
const DRAG_TYPE = "application/x-timetable";
const EMPTY_REPORT: ClashReport = { clashes: [], warnings: [] };

interface TimetableEditorProps {
  data: SectionTimetable;
  canEdit: boolean;
  canPublish: boolean;
  /** Reload the server state (after save, publish, discard, STALE or CLASH) and show the message */
  onReload: (message: string, isError?: boolean) => void;
}

export default function TimetableEditor({ data, canEdit, canPublish, onReload }: TimetableEditorProps) {
  const ids = useId();
  const periodSet = data.periodSet!;
  const days = periodSet.days;
  const periods = periodSet.periods;
  const groups = useMemo(() => new Map(data.placeable.map((g) => [g.id, g])), [data.placeable]);
  const rooms = useMemo(() => new Map(data.rooms.map((r) => [r.id, r])), [data.rooms]);

  const initial = useMemo<Draft[]>(
    () =>
      data.draft.map((e) => ({
        classGroupId: e.classGroupId,
        day: e.day,
        periodId: e.periodId,
        startMinute: e.startMinute,
        endMinute: e.endMinute,
        roomId: e.roomId,
      })),
    [data.draft]
  );
  const [entries, setEntries] = useState<Draft[]>(initial);
  const [held, setHeld] = useState<Held | null>(null);
  const [focus, setFocus] = useState<{ row: number; col: number }>({ row: 0, col: 0 });
  const [selected, setSelected] = useState<string | null>(null); // cellId
  const [announce, setAnnounce] = useState("");
  const [report, setReport] = useState<ClashReport>(EMPTY_REPORT);
  const [isChecking, startChecking] = useTransition();
  const [isBusy, startBusy] = useTransition();
  const [preview, setPreview] = useState<PublishPreview | null>(null);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const gridRef = useRef<HTMLTableElement>(null);

  // ---------- Clash engine (client side, same module as the server) ----------
  const engineOpts = useMemo(
    () => ({
      groups: Object.fromEntries(
        data.placeable.map((g) => [
          g.id,
          { course: g.course, weeklyPeriods: g.weeklyPeriods, needsConsecutivePeriods: g.needsConsecutivePeriods, size: g.size },
        ])
      ),
      rooms: Object.fromEntries(data.rooms.map((r) => [r.id, { label: r.label, capacity: r.capacity, isActive: r.isActive }])),
      maxTeacherPeriodsPerDay: data.limits.maxTeacherPeriodsPerDay,
    }),
    [data.placeable, data.rooms, data.limits.maxTeacherPeriodsPerDay]
  );

  useEffect(() => {
    startChecking(() => {
      const candidates = entries.flatMap((e) => {
        const g = groups.get(e.classGroupId);
        return g ? [toSlot(e, g)] : [];
      });
      setReport(checkClashes(candidates, data.context, engineOpts));
    });
  }, [entries, groups, data.context, engineOpts]);

  const clashesByKey = useMemo(() => {
    const map = new Map<string, Clash[]>();
    for (const c of report.clashes) {
      for (const k of c.entryKeys) map.set(k, [...(map.get(k) ?? []), c]);
    }
    return map;
  }, [report.clashes]);

  // ---------- Derived ----------
  const byCell = useMemo(() => {
    const map = new Map<string, Draft[]>();
    for (const e of entries) {
      const id = cellId(e.day, e.periodId);
      map.set(id, [...(map.get(id) ?? []), e]);
    }
    return map;
  }, [entries]);
  const counts = useMemo(() => {
    const map = new Map<number, number>();
    for (const e of entries) map.set(e.classGroupId, (map.get(e.classGroupId) ?? 0) + 1);
    return map;
  }, [entries]);
  const dirty = useMemo(() => {
    const a = new Set(initial.map((e) => `${keyOf(e)}|${e.roomId}`));
    return entries.length !== initial.length || entries.some((e) => !a.has(`${keyOf(e)}|${e.roomId}`));
  }, [entries, initial]);
  const missingRooms = entries.filter((e) => e.roomId === null).length;
  const canSave = canEdit && dirty && report.clashes.length === 0 && missingRooms === 0 && !isChecking && !isBusy;

  // ---------- Editing ----------
  const describe = useCallback(
    (groupId: number, day: DayName, period: Period) =>
      `${groups.get(groupId)?.course ?? "Class"} ${DAY_SHORT[day]} ${period.label} (${formatRange(period.startMinute, period.endMinute)})`,
    [groups]
  );

  const place = useCallback(
    (groupId: number, day: DayName, period: Period, from: Draft | null) => {
      if (period.isBreak) {
        setAnnounce(`${period.label} is a break; classes cannot be placed there.`);
        return;
      }
      setEntries((current) => {
        const without = from ? current.filter((e) => keyOf(e) !== keyOf(from)) : current;
        if (without.some((e) => e.classGroupId === groupId && e.day === day && e.startMinute === period.startMinute)) return current;
        const lastRoom = from?.roomId ?? [...current].reverse().find((e) => e.classGroupId === groupId)?.roomId ?? null;
        return [
          ...without,
          { classGroupId: groupId, day, periodId: period.id, startMinute: period.startMinute, endMinute: period.endMinute, roomId: lastRoom },
        ];
      });
      setHeld(null);
      setSelected(cellId(day, period.id));
      setAnnounce(`${describe(groupId, day, period)} ${from ? "moved" : "placed"}. Checking clashes…`);
    },
    [describe]
  );

  const remove = useCallback((entry: Draft) => {
    setEntries((current) => current.filter((e) => keyOf(e) !== keyOf(entry)));
    setAnnounce(`${groups.get(entry.classGroupId)?.course ?? "Class"} removed from ${DAY_SHORT[entry.day]}.`);
  }, [groups]);

  const setRoom = useCallback((entry: Draft, roomId: number) => {
    setEntries((current) => current.map((e) => (keyOf(e) === keyOf(entry) ? { ...e, roomId } : e)));
  }, []);

  // Announce the outcome once the engine has run after a change
  const lastAnnounced = useRef("");
  useEffect(() => {
    if (isChecking || !announce.endsWith("Checking clashes…")) return;
    const base = announce.replace(" Checking clashes…", "");
    const n = report.clashes.length;
    const text = n === 0 ? `${base} No clashes.` : `${base} ${n} ${n === 1 ? "clash" : "clashes"}: ${report.clashes[0].message}.`;
    if (text !== lastAnnounced.current) {
      lastAnnounced.current = text;
      setAnnounce(text);
    }
  }, [report, isChecking, announce]);

  // ---------- Keyboard grid (roving focus) ----------
  const focusCell = useCallback((row: number, col: number) => {
    setFocus({ row, col });
    const el = gridRef.current?.querySelector<HTMLElement>(`[data-cell="${row}:${col}"]`);
    el?.focus();
  }, []);

  function onGridKey(event: React.KeyboardEvent, row: number, col: number) {
    const lastRow = periods.length - 1;
    const lastCol = days.length - 1;
    const move = (r: number, c: number) => {
      event.preventDefault();
      focusCell(Math.max(0, Math.min(lastRow, r)), Math.max(0, Math.min(lastCol, c)));
    };
    switch (event.key) {
      case "ArrowUp":
        return move(row - 1, col);
      case "ArrowDown":
        return move(row + 1, col);
      case "ArrowLeft":
        return move(row, col - 1);
      case "ArrowRight":
        return move(row, col + 1);
      case "Home":
        return move(event.ctrlKey ? 0 : row, 0);
      case "End":
        return move(event.ctrlKey ? lastRow : row, lastCol);
      case "Escape":
        if (held) {
          event.preventDefault();
          setHeld(null);
          setAnnounce("Cancelled.");
        }
        return;
      case "Enter":
      case " ": {
        event.preventDefault();
        const period = periods[row];
        const day = days[col];
        if (held && canEdit) {
          place(held.groupId, day, period, held.from);
          return;
        }
        setSelected(cellId(day, period.id));
        const here = byCell.get(cellId(day, period.id)) ?? [];
        setAnnounce(
          here.length === 0
            ? `${DAY_LONG[day]} ${period.label} is free.`
            : `${DAY_LONG[day]} ${period.label}: ${here.map((e) => groups.get(e.classGroupId)?.course).join(", ")}. Details below.`
        );
        return;
      }
    }
  }

  function pick(groupId: number) {
    setHeld({ groupId, from: null });
    setAnnounce(`${groups.get(groupId)?.course} picked. Use the arrow keys in the timetable, Enter to place, Escape to cancel.`);
    focusCell(focus.row, focus.col);
  }

  function pickToMove(entry: Draft) {
    setHeld({ groupId: entry.classGroupId, from: entry });
    setAnnounce(`Moving ${groups.get(entry.classGroupId)?.course}. Use the arrow keys, Enter to place, Escape to cancel.`);
    const row = periods.findIndex((p) => p.id === entry.periodId);
    focusCell(Math.max(0, row), Math.max(0, days.indexOf(entry.day)));
  }

  // ---------- Drag and drop ----------
  function onDrop(event: React.DragEvent, day: DayName, period: Period) {
    event.preventDefault();
    const raw = event.dataTransfer.getData(DRAG_TYPE);
    if (!raw || !canEdit) return;
    const payload = JSON.parse(raw) as { groupId: number; fromKey?: string };
    const from = payload.fromKey ? entries.find((e) => keyOf(e) === payload.fromKey) ?? null : null;
    place(payload.groupId, day, period, from);
  }

  // ---------- Server actions ----------
  function save() {
    startBusy(async () => {
      const res = await saveSectionTimetable({
        sessionId: data.sessionId,
        sectionId: data.section.id,
        version: data.version,
        entries: entries.map((e) => ({ classGroupId: e.classGroupId, day: e.day, periodId: e.periodId, roomId: e.roomId as number })),
      });
      if (res.success) {
        const w = res.data.report.warnings.length;
        onReload(`Timetable saved for ${data.section.name}.${w ? ` ${w} ${w === 1 ? "warning" : "warnings"} remain.` : ""} Publish when ready.`);
      } else if (res.code === "STALE" || res.code === "CLASH") {
        onReload(res.error, true);
      } else {
        setAnnounce(res.error);
      }
    });
  }

  function openPublish() {
    startBusy(async () => {
      const res = await previewPublish({ sessionId: data.sessionId, sectionId: data.section.id });
      if (res.success) setPreview(res.data);
      else setAnnounce(res.error);
    });
  }

  function publish() {
    startBusy(async () => {
      const res = await publishSection({ sessionId: data.sessionId, sectionId: data.section.id, acknowledgeCombined: true });
      setPreview(null);
      if (res.success) {
        const also = res.data.alsoPublishedSections;
        onReload(`Published ${data.section.name}${also.length ? ` (and its combined classes for ${also.join(", ")})` : ""}.`);
      } else {
        onReload(res.error, true);
      }
    });
  }

  function discard() {
    startBusy(async () => {
      const res = await discardSectionChanges({ sessionId: data.sessionId, sectionId: data.section.id });
      setConfirmDiscard(false);
      if (res.success) onReload(`Unpublished changes discarded; ${data.section.name} is back to its published timetable.`);
      else setAnnounce(res.error);
    });
  }

  const selectedEntries = selected ? byCell.get(selected) ?? [] : [];
  const [selDay, selPeriodId] = selected ? (selected.split(":") as [DayName, string]) : [null, null];
  const selPeriod = periods.find((p) => String(p.id) === selPeriodId);

  return (
    <div className="space-y-4">
      <p role="status" aria-live="polite" className="min-h-5 text-sm">
        {announce}
      </p>

      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-2">
        {data.hasUnpublishedChanges && <Badge variant="secondary">Unpublished changes</Badge>}
        {dirty && <Badge variant="outline">Not saved</Badge>}
        {report.clashes.length > 0 && (
          <Badge variant="destructive">
            {report.clashes.length} {report.clashes.length === 1 ? "clash" : "clashes"}
          </Badge>
        )}
        <div className="ml-auto flex flex-wrap gap-2">
          {canEdit && (
            <Button type="button" onClick={save} disabled={!canSave} aria-describedby={`${ids}-save-hint`}>
              {isBusy ? "Working…" : "Save"}
            </Button>
          )}
          {canPublish && (
            <Button type="button" variant="outline" onClick={openPublish} disabled={dirty || isBusy || !data.hasUnpublishedChanges}>
              Publish
            </Button>
          )}
          {canEdit && (
            <Button
              type="button"
              variant="outline"
              onClick={() => setConfirmDiscard(true)}
              disabled={isBusy || !data.hasUnpublishedChanges}
            >
              Discard unpublished changes
            </Button>
          )}
        </div>
      </div>
      <p id={`${ids}-save-hint`} className="text-xs text-muted-foreground">
        {report.clashes.length > 0
          ? "Fix the clashes to save."
          : missingRooms > 0
            ? `Choose a room for ${missingRooms} ${missingRooms === 1 ? "class" : "classes"} to save.`
            : dirty
              ? "Changes are not saved yet. Publish after saving."
              : "Saved."}
      </p>

      <div className="grid gap-4 xl:grid-cols-[16rem_1fr]">
        {/* Placeable classes */}
        <section aria-labelledby={`${ids}-placeable`} className="space-y-2">
          <h3 id={`${ids}-placeable`} className="font-semibold">
            Classes
          </h3>
          {data.placeable.length === 0 && (
            <p className="text-sm text-muted-foreground">No classes yet: assign teachers first (Teacher assignment).</p>
          )}
          <ul className="space-y-2">
            {data.placeable.map((g) => (
              <PlaceableItem
                key={g.id}
                group={g}
                count={counts.get(g.id) ?? 0}
                isHeld={held?.groupId === g.id && held.from === null}
                canEdit={canEdit}
                onPick={pick}
              />
            ))}
          </ul>
          {data.unassignedCourses.length > 0 && (
            <p className="text-xs text-muted-foreground">Without a teacher (not placeable): {data.unassignedCourses.join(", ")}</p>
          )}
        </section>

        {/* Grid */}
        <div className="overflow-x-auto">
          <table
            ref={gridRef}
            role="grid"
            aria-label={`Timetable for ${data.section.name}${held ? `, placing ${groups.get(held.groupId)?.course}` : ""}`}
            aria-describedby={`${ids}-grid-help`}
            className="w-full border-collapse text-sm"
          >
            <thead>
              <tr role="row">
                <th role="columnheader" scope="col" className="w-24 border bg-muted/50 p-2 text-left">
                  Period
                </th>
                {days.map((d) => (
                  <th key={d} role="columnheader" scope="col" className="border bg-muted/50 p-2 text-left">
                    {DAY_LONG[d]}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {periods.map((p, row) => (
                <tr key={p.id} role="row" className={p.isBreak ? "bg-muted/40" : undefined}>
                  <th role="rowheader" scope="row" className="border p-2 text-left align-top font-medium">
                    {p.label}
                    <span className="block text-xs font-normal text-muted-foreground">{formatRange(p.startMinute, p.endMinute)}</span>
                  </th>
                  {days.map((d, col) => (
                    <GridCell
                      key={d}
                      day={d}
                      period={p}
                      row={row}
                      col={col}
                      entries={byCell.get(cellId(d, p.id))}
                      groups={groups}
                      rooms={rooms}
                      clashesByKey={clashesByKey}
                      isFocus={focus.row === row && focus.col === col}
                      isSelected={selected === cellId(d, p.id)}
                      canDrop={canEdit && !p.isBreak}
                      onKeyDown={onGridKey}
                      onFocusCell={setFocus}
                      onSelect={setSelected}
                      onDrop={onDrop}
                    />
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          <p id={`${ids}-grid-help`} className="pt-1 text-xs text-muted-foreground">
            Arrow keys move between cells. Enter shows a cell&apos;s classes, or places the picked class. Escape cancels.
          </p>
        </div>
      </div>

      {/* Selected slot */}
      {selected && selPeriod && selDay && (
        <section aria-labelledby={`${ids}-slot`} className="space-y-2 rounded-md border p-3">
          <h3 id={`${ids}-slot`} className="font-semibold">
            {DAY_LONG[selDay]} {selPeriod.label} ({formatRange(selPeriod.startMinute, selPeriod.endMinute)})
          </h3>
          {selectedEntries.length === 0 ? (
            <p className="text-sm text-muted-foreground">Free.</p>
          ) : (
            <ul className="space-y-3">
              {selectedEntries.map((e) => {
                const g = groups.get(e.classGroupId);
                const clashes = clashesByKey.get(keyOf(e)) ?? [];
                return (
                  <li key={keyOf(e)} className="flex flex-wrap items-center gap-3">
                    <span className="min-w-40 font-medium">
                      {g?.course}
                      <span className="block text-xs font-normal text-muted-foreground">
                        {g?.teacher ?? "No teacher"}
                        {g?.isCombined ? ` · combined: ${g.sections.join(" + ")}` : ""}
                      </span>
                    </span>
                    <Select
                      value={e.roomId ? String(e.roomId) : ""}
                      disabled={!canEdit}
                      onValueChange={(v) => setRoom(e, Number(v))}
                    >
                      <SelectTrigger className="w-52" aria-label={`Room for ${g?.course}`} aria-invalid={e.roomId === null}>
                        <SelectValue placeholder="Choose a room (required)" />
                      </SelectTrigger>
                      <SelectContent>
                        {data.rooms
                          .filter((r) => r.isActive || r.id === e.roomId)
                          .map((r) => (
                            <SelectItem key={r.id} value={String(r.id)}>
                              {r.label}
                              {r.capacity ? ` · ${r.capacity} seats` : ""}
                            </SelectItem>
                          ))}
                      </SelectContent>
                    </Select>
                    {canEdit && (
                      <>
                        <Button type="button" variant="outline" size="sm" onClick={() => pickToMove(e)}>
                          <MoveRight className="mr-1 size-4" aria-hidden="true" />
                          Move<span className="sr-only"> {g?.course}</span>
                        </Button>
                        <Button type="button" variant="outline" size="sm" onClick={() => remove(e)}>
                          <Trash2 className="mr-1 size-4" aria-hidden="true" />
                          Remove<span className="sr-only"> {g?.course}</span>
                        </Button>
                      </>
                    )}
                    {clashes.length > 0 && (
                      <ul className="w-full text-sm text-destructive">
                        {clashes.map((c) => (
                          <li key={`${c.kind}-${c.entryKeys.join()}`} className="flex items-center gap-1">
                            <AlertTriangle className="size-4 shrink-0" aria-hidden="true" />
                            {c.kind.toLowerCase()} clash: {c.message}
                          </li>
                        ))}
                      </ul>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}

      {/* Clashes and warnings */}
      <div className="grid gap-4 lg:grid-cols-2">
        <section aria-labelledby={`${ids}-clashes`} className="space-y-2">
          <h3 id={`${ids}-clashes`} className="font-semibold">
            Clashes ({report.clashes.length})
          </h3>
          {report.clashes.length === 0 ? (
            <p className="text-sm text-muted-foreground">None.</p>
          ) : (
            <ul className="space-y-1 text-sm text-destructive">
              {report.clashes.map((c) => (
                <li key={`${c.kind}-${c.entryKeys.join()}`} className="flex items-start gap-1">
                  <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                  <span>
                    <span className="font-medium">{c.kind.charAt(0) + c.kind.slice(1).toLowerCase()}:</span> {c.message}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
        <section aria-labelledby={`${ids}-warnings`} className="space-y-2">
          <h3 id={`${ids}-warnings`} className="font-semibold">
            Warnings ({report.warnings.length})
          </h3>
          {report.warnings.length === 0 ? (
            <p className="text-sm text-muted-foreground">None.</p>
          ) : (
            <ul className="space-y-1 text-sm">
              {report.warnings.map((w) => (
                <li key={`${w.kind}-${w.message}`}>
                  <span className="font-medium">{w.kind.replace(/_/g, " ").toLowerCase()}:</span> {w.message}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <AlertDialog open={preview !== null} onOpenChange={(open) => !open && setPreview(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Publish {data.section.name}?</AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-2">
                <p>
                  {preview?.changedEntries ?? 0} changed {preview?.changedEntries === 1 ? "entry" : "entries"} become visible to students and
                  teachers.
                </p>
                {preview && preview.alsoPublishedSections.length > 0 && (
                  <p>
                    Combined classes are shared, so this also publishes them for: <strong>{preview.alsoPublishedSections.join(", ")}</strong>.
                  </p>
                )}
                {preview && preview.report.clashes.length > 0 && (
                  <div role="alert" className="text-destructive">
                    <p>Publishing would clash with the published timetable:</p>
                    <ul className="list-disc pl-5">
                      {preview.report.clashes.slice(0, 5).map((c) => (
                        <li key={`${c.kind}-${c.entryKeys.join()}`}>{c.message}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={publish} disabled={isBusy || (preview?.report.clashes.length ?? 0) > 0}>
              Publish
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={confirmDiscard} onOpenChange={setConfirmDiscard}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Discard unpublished changes?</AlertDialogTitle>
            <AlertDialogDescription>
              {data.section.name}&apos;s saved draft (and its combined classes) goes back to the published timetable.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep changes</AlertDialogCancel>
            <AlertDialogAction onClick={discard}>Discard</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

// ============================================
// Memoised pieces
// ============================================

const PlaceableItem = memo(function PlaceableItem({
  group,
  count,
  isHeld,
  canEdit,
  onPick,
}: {
  group: PlaceableGroup;
  count: number;
  isHeld: boolean;
  canEdit: boolean;
  onPick: (groupId: number) => void;
}) {
  const target = group.weeklyPeriods;
  return (
    <li
      draggable={canEdit}
      onDragStart={(e) => {
        e.dataTransfer.setData(DRAG_TYPE, JSON.stringify({ groupId: group.id }));
        e.dataTransfer.effectAllowed = "copyMove";
      }}
      className={cn("flex items-start gap-2 rounded-md border p-2 text-sm", isHeld && "ring-2 ring-primary")}
    >
      {canEdit && <GripVertical className="mt-0.5 size-4 shrink-0 cursor-grab text-muted-foreground" aria-hidden="true" />}
      <div className="min-w-0 flex-1">
        <p className="font-medium">
          {group.course}
          {!group.isCompulsory && <span className="font-normal text-muted-foreground"> (elective)</span>}
        </p>
        <p className="text-xs text-muted-foreground">
          {group.teacher ?? "No teacher"} · {group.size} students
        </p>
        {group.isCombined && <p className="text-xs">Combined: {group.sections.join(" + ")}</p>}
        <p className={cn("text-xs", target !== null && count !== target && "text-amber-700 dark:text-amber-400")}>
          {count}
          {target !== null ? ` of ${target}` : ""} periods{group.needsConsecutivePeriods ? " · consecutive" : ""}
        </p>
      </div>
      {canEdit && (
        <Button type="button" size="sm" variant={isHeld ? "default" : "outline"} onClick={() => onPick(group.id)} aria-pressed={isHeld}>
          Pick<span className="sr-only"> {group.course}</span>
        </Button>
      )}
    </li>
  );
});

const GridCell = memo(function GridCell(props: {
  day: DayName;
  period: Period;
  row: number;
  col: number;
  entries: Draft[] | undefined;
  groups: Map<number, PlaceableGroup>;
  rooms: Map<number, SectionTimetable["rooms"][number]>;
  clashesByKey: Map<string, Clash[]>;
  isFocus: boolean;
  isSelected: boolean;
  canDrop: boolean;
  onKeyDown: (event: React.KeyboardEvent, row: number, col: number) => void;
  onFocusCell: (pos: { row: number; col: number }) => void;
  onSelect: (cellId: string) => void;
  onDrop: (event: React.DragEvent, day: DayName, period: Period) => void;
}) {
  const { day, period, row, col, entries = [] } = props;
  const clashing = entries.some((e) => props.clashesByKey.has(keyOf(e)));
  const noRoom = entries.some((e) => e.roomId === null);
  const label = period.isBreak
    ? "Break"
    : entries.length === 0
      ? "Free"
      : entries
          .map((e) => {
            const g = props.groups.get(e.classGroupId);
            const room = e.roomId ? props.rooms.get(e.roomId)?.label : "no room";
            return `${g?.course ?? "Class"}, ${room}${props.clashesByKey.has(keyOf(e)) ? ", clash" : ""}`;
          })
          .join("; ");

  return (
    <td
      role="gridcell"
      data-cell={`${row}:${col}`}
      tabIndex={props.isFocus ? 0 : -1}
      aria-selected={props.isSelected}
      aria-label={`${DAY_LONG[day]} ${period.label}: ${label}`}
      onKeyDown={(e) => props.onKeyDown(e, row, col)}
      onFocus={() => props.onFocusCell({ row, col })}
      onClick={() => props.onSelect(cellId(day, period.id))}
      onDragOver={(e) => {
        if (props.canDrop) e.preventDefault();
      }}
      onDrop={(e) => props.onDrop(e, day, period)}
      className={cn(
        "h-16 min-w-32 border p-1 align-top outline-none focus-visible:ring-2 focus-visible:ring-primary",
        period.isBreak && "bg-muted/60",
        props.isSelected && "bg-accent",
        clashing && "border-2 border-destructive bg-destructive/10"
      )}
    >
      {period.isBreak ? (
        <span className="text-xs text-muted-foreground italic" aria-hidden="true">
          Break
        </span>
      ) : (
        <ul className="space-y-1" aria-hidden="true">
          {entries.map((e) => {
            const g = props.groups.get(e.classGroupId);
            const isClash = props.clashesByKey.has(keyOf(e));
            return (
              <li
                key={keyOf(e)}
                draggable={props.canDrop}
                onDragStart={(ev) => {
                  ev.dataTransfer.setData(DRAG_TYPE, JSON.stringify({ groupId: e.classGroupId, fromKey: keyOf(e) }));
                  ev.dataTransfer.effectAllowed = "move";
                }}
                className={cn("rounded bg-background px-1.5 py-1 text-xs shadow-sm", isClash && "text-destructive")}
              >
                <span className="flex items-center gap-1 font-medium">
                  {isClash && <AlertTriangle className="size-3 shrink-0" />}
                  {g?.course ?? "Class"}
                </span>
                <span className="block text-muted-foreground">
                  {e.roomId ? props.rooms.get(e.roomId)?.label : <span className="text-destructive">Room needed</span>}
                </span>
                {isClash && <span className="block font-medium">Clash</span>}
              </li>
            );
          })}
        </ul>
      )}
      {noRoom && !clashing && <span className="sr-only">A room is needed</span>}
    </td>
  );
});
