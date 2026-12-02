"use client";

// ============================================
// T108 (004-academic-setup P3b): period-wise master grid editor (US7; FR-053, FR-053a, FR-055, FR-056, FR-062,
// SC-006, SC-007, Art. VII; research D9). Replaces the P3 day-wise section editor.
// - Rows: the sections of one level on one shift. Columns: the shift's periods. No day columns.
// - A placement is a class in a period with a room, on every day by default (a practical on chosen days).
//   A combined class shows in every member section's row; a teacher twice in one column is a clash.
// - Keyboard (role="grid", roving focus): arrows move, Enter on a free cell places a class, Enter on a used cell
//   shows its classes below (Edit, Move, Remove). Move: ←/→ choose the period, Enter drops, Escape cancels.
//   Classes can also be dragged to another period in the same row.
// - The shared clash engine runs in the browser on every change, over a deferred copy of the placements
//   (useDeferredValue), so typing and moving stay responsive; clashes show colour, an icon and text with the
//   days involved, and the result is announced in a polite live region once the check has finished.
// - Save stores the whole grid. Publish: "Publish all" (sections with unpublished changes) or one section.
// ============================================

import { memo, useCallback, useDeferredValue, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, useTransition } from "react";
import { AlertTriangle, MoveRight, Pencil, Plus, Split, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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
import { checkClashes, type ClashReport, type DayName } from "@/lib/timetable/clash-engine";
import {
  expandPlacement,
  formatDays,
  groupClashesByPlacement,
  parallelElectiveKeys,
  placementKey,
  sortDays,
  type Placement,
  type PlacementClash,
} from "@/lib/timetable/placements";
import { toSlot } from "@/lib/timetable/slots";
import { formatRange } from "@/lib/timetable/time";
import { cn } from "@/lib/utils";
import {
  discardSectionChanges,
  previewPublishSections,
  publishSections,
  saveMasterGrid,
  type GridPlacementInput,
  type MasterGrid,
  type PlaceableGroup,
  type PublishPreview,
} from "./actions";
import { PlacementDialog, type PlacementDialogState } from "./PlacementDialog";

type Period = NonNullable<MasterGrid["periodSet"]>["periods"][number];
type Section = MasterGrid["sections"][number];

const DRAG_TYPE = "application/x-timetable-placement";
const cellId = (sectionId: number, periodId: number) => `${sectionId}:${periodId}`;
const withKey = (p: GridPlacementInput): Placement => ({ ...p, key: placementKey(p.classGroupId, p.periodId, p.roomId), days: sortDays(p.days) });
const signature = (list: readonly Placement[]) =>
  list
    .map((p) => `${p.key}:${p.days.join(",")}`)
    .sort()
    .join("|");

/** Adds a placement (merging days with the same class, period and room); the new days win over other rooms. */
function upsert(list: readonly Placement[], next: Placement, replacing?: string): Placement[] {
  const out: Placement[] = [];
  for (const p of list) {
    if (p.key === replacing) continue;
    if (p.classGroupId === next.classGroupId && p.periodId === next.periodId && p.key !== next.key) {
      const days = p.days.filter((d) => !next.days.includes(d));
      if (days.length > 0) out.push({ ...p, days });
      continue;
    }
    out.push(p);
  }
  const same = out.findIndex((p) => p.key === next.key);
  if (same >= 0) out[same] = { ...out[same], days: sortDays([...out[same].days, ...next.days]) };
  else out.push(next);
  return out;
}

interface MasterGridEditorProps {
  data: MasterGrid;
  canEdit: boolean;
  canPublish: boolean;
  /** Reload the server state (after save, publish, discard, STALE or CLASH) and show the message */
  onReload: (message: string, isError?: boolean) => void;
}

export default function MasterGridEditor({ data, canEdit, canPublish, onReload }: MasterGridEditorProps) {
  const ids = useId();
  const set = data.periodSet!;
  const periods = set.periods;
  const sections = data.sections;

  const groups = useMemo(() => {
    const map = new Map<number, PlaceableGroup>();
    for (const s of sections) for (const g of s.placeable) map.set(g.id, g);
    return map;
  }, [sections]);
  const isElective = useCallback((groupId: number) => groups.get(groupId)?.isCompulsory === false, [groups]);
  const sectionGroups = useMemo(() => new Map(sections.map((s) => [s.id, new Set(s.placeable.map((g) => g.id))])), [sections]);
  const rooms = useMemo(() => new Map(data.rooms.map((r) => [r.id, r])), [data.rooms]);

  const initial = data.draft;
  const [placements, setPlacements] = useState<Placement[]>(initial);
  const [held, setHeld] = useState<{ key: string; sectionId: number } | null>(null);
  const [focus, setFocus] = useState<{ row: number; col: number }>({ row: 0, col: 0 });
  const [selected, setSelected] = useState<{ sectionId: number; periodId: number } | null>(null);
  const [dialog, setDialog] = useState<PlacementDialogState | null>(null);
  const [announce, setAnnounce] = useState("");
  /** The change waiting for the clash check, announced with its result */
  const [pendingNote, setPendingNote] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [isBusy, startBusy] = useTransition();
  const [preview, setPreview] = useState<{ sectionIds: number[]; label: string; data: PublishPreview } | null>(null);
  const [discardFor, setDiscardFor] = useState<Section | null>(null);
  const gridRef = useRef<HTMLTableElement>(null);
  /** The cell to focus when the placement dialog closes after a change (the item's buttons may be gone) */
  const refocus = useRef<{ row: number; col: number } | null>(null);

  // ---------- Clash engine (client side, same module as the server) ----------
  const engineOpts = useMemo(
    () => ({
      groups: Object.fromEntries(
        [...groups.values()].map((g) => [g.id, { course: g.course, weeklyPeriods: g.weeklyPeriods, needsConsecutivePeriods: g.needsConsecutivePeriods, size: g.size }])
      ),
      rooms: Object.fromEntries(data.rooms.map((r) => [r.id, { label: r.label, capacity: r.capacity, isActive: r.isActive }])),
      maxTeacherPeriodsPerDay: data.limits.maxTeacherPeriodsPerDay,
    }),
    [groups, data.rooms, data.limits.maxTeacherPeriodsPerDay]
  );

  // The engine runs in a deferred, interruptible render: the grid updates at once, the report follows
  const checked = useDeferredValue(placements);
  const isChecking = checked !== placements;
  const report = useMemo<ClashReport>(() => {
    const candidates = checked.flatMap((p) => {
      const g = groups.get(p.classGroupId);
      if (!g) return [];
      try {
        return expandPlacement(p, set).map((row) => toSlot(row, g));
      } catch {
        return [];
      }
    });
    return checkClashes(candidates, data.context, engineOpts);
  }, [checked, groups, set, data.context, engineOpts]);

  const byPlacement = useMemo(() => groupClashesByPlacement(report, checked, set), [report, checked, set]);

  // ---------- Derived ----------
  const byCell = useMemo(() => {
    const map = new Map<string, Placement[]>();
    for (const p of placements) {
      for (const s of sections) {
        if (!sectionGroups.get(s.id)?.has(p.classGroupId)) continue;
        const id = cellId(s.id, p.periodId);
        map.set(id, [...(map.get(id) ?? []), p]);
      }
    }
    return map;
  }, [placements, sections, sectionGroups]);
  const scheduled = useMemo(() => {
    const map = new Map<number, number>();
    for (const p of placements) map.set(p.classGroupId, (map.get(p.classGroupId) ?? 0) + p.days.length);
    return map;
  }, [placements]);
  const dirty = useMemo(() => signature(placements) !== signature(initial), [placements, initial]);
  const toPublish = sections.filter((s) => s.hasUnpublishedChanges);
  const canSave = canEdit && dirty && report.clashes.length === 0 && !isChecking && !isBusy;

  const describe = useCallback(
    (p: Placement) => {
      const days = formatDays(p.days, set.days);
      const period = periods.find((x) => x.id === p.periodId);
      return `${groups.get(p.classGroupId)?.course ?? "Class"} ${period?.label ?? ""}${days ? ` (${days})` : ""}`;
    },
    [groups, periods, set.days]
  );

  // ---------- Editing ----------
  /** Announces a change now and its clash result once the check has run */
  const note = useCallback((message: string) => {
    setError("");
    setPendingNote(message);
    setAnnounce(`${message} Checking clashes…`);
  }, []);

  const apply = useCallback(
    (next: Placement, replacing: string | undefined, message: string) => {
      setPlacements((current) => upsert(current, next, replacing));
      note(message);
    },
    [note]
  );

  const cellPos = (sectionId: number, periodId: number) => ({
    row: Math.max(0, sections.findIndex((s) => s.id === sectionId)),
    col: Math.max(0, periods.findIndex((x) => x.id === periodId)),
  });

  function submitDialog(input: GridPlacementInput, replacing?: GridPlacementInput) {
    const next = withKey(input);
    apply(next, replacing ? placementKey(replacing.classGroupId, replacing.periodId, replacing.roomId) : undefined, `${describe(next)} ${replacing ? "updated" : "placed"}.`);
    if (dialog) {
      setSelected({ sectionId: dialog.section.id, periodId: input.periodId });
      refocus.current = cellPos(dialog.section.id, input.periodId);
    }
    setDialog(null);
  }

  function remove(input: GridPlacementInput) {
    const key = placementKey(input.classGroupId, input.periodId, input.roomId);
    const p = placements.find((x) => x.key === key);
    setPlacements((current) => current.filter((x) => x.key !== key));
    if (p) note(`${describe(p)} removed.`);
    // The Remove button disappears with the class: keep focus on the cell instead of losing it to the page
    const cell = dialog ? { sectionId: dialog.section.id, periodId: input.periodId } : selected;
    if (cell) {
      const pos = cellPos(cell.sectionId, cell.periodId);
      if (dialog) refocus.current = pos;
      else focusCell(pos.row, pos.col);
    }
    setDialog(null);
  }

  const moveTo = useCallback(
    (key: string, sectionId: number, period: Period) => {
      const p = placements.find((x) => x.key === key);
      setHeld(null);
      if (!p) return;
      if (period.isBreak) {
        setAnnounce(`${period.label} is a break; classes cannot be placed there.`);
        return;
      }
      if (!sectionGroups.get(sectionId)?.has(p.classGroupId)) {
        setAnnounce(`${groups.get(p.classGroupId)?.course} is not a class of this section; move it within its own row.`);
        return;
      }
      const next = withKey({ classGroupId: p.classGroupId, periodId: period.id, roomId: p.roomId, days: p.days });
      apply(next, p.key, `${groups.get(p.classGroupId)?.course} moved to ${period.label}.`);
      setSelected({ sectionId, periodId: period.id });
    },
    [placements, sectionGroups, groups, apply]
  );

  // Announce the outcome once the deferred check has caught up with the change (never a stale report)
  useEffect(() => {
    if (pendingNote === null || isChecking) return;
    const n = report.clashes.length;
    const first = Object.values(byPlacement)[0]?.[0];
    setAnnounce(
      n === 0
        ? `${pendingNote} No clashes.`
        : `${pendingNote} ${n} ${n === 1 ? "clash" : "clashes"}${first ? `: ${first.message} (${formatDays(first.days, set.days) ?? "every day"})` : ""}.`
    );
    setPendingNote(null);
  }, [pendingNote, isChecking, report, byPlacement, set.days]);

  // ---------- Keyboard grid (roving focus) ----------
  const focusCell = useCallback((row: number, col: number) => {
    setFocus({ row, col });
    gridRef.current?.querySelector<HTMLElement>(`[data-cell="${row}:${col}"]`)?.focus();
  }, []);

  const onDialogCloseFocus = useCallback(
    (event: Event) => {
      const to = refocus.current;
      if (!to) return; // Cancel: Radix returns focus to where the dialog was opened from
      refocus.current = null;
      event.preventDefault();
      focusCell(to.row, to.col);
    },
    [focusCell]
  );

  const openPlace = useCallback(
    (section: Section, period: Period) => {
      if (!canEdit || period.isBreak) return;
      setDialog({ mode: "place", section: { id: section.id, name: section.name }, period });
    },
    [canEdit]
  );

  const onGridKey = useCallback(
    (event: React.KeyboardEvent, row: number, col: number) => {
      const lastRow = sections.length - 1;
      const lastCol = periods.length - 1;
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
            setAnnounce("Move cancelled.");
          }
          return;
        case "Enter":
        case " ": {
          event.preventDefault();
          const section = sections[row];
          const period = periods[col];
          if (held) {
            moveTo(held.key, section.id, period);
            return;
          }
          const here = byCell.get(cellId(section.id, period.id)) ?? [];
          if (here.length === 0) {
            if (period.isBreak) setAnnounce(`${period.label} is a break.`);
            else openPlace(section, period);
            return;
          }
          setSelected({ sectionId: section.id, periodId: period.id });
          setAnnounce(`${section.name} ${period.label}: ${here.map(describe).join("; ")}. Details below the grid.`);
          return;
        }
      }
    },
    [sections, periods, held, byCell, focusCell, moveTo, openPlace, describe]
  );

  function pickToMove(p: Placement, sectionId: number) {
    setHeld({ key: p.key, sectionId });
    setAnnounce(`Moving ${describe(p)}. Use the left and right arrow keys, Enter to place, Escape to cancel.`);
    focusCell(
      Math.max(0, sections.findIndex((s) => s.id === sectionId)),
      Math.max(0, periods.findIndex((x) => x.id === p.periodId))
    );
  }

  const onDrop = useCallback(
    (event: React.DragEvent, sectionId: number, period: Period) => {
      event.preventDefault();
      const key = event.dataTransfer.getData(DRAG_TYPE);
      if (key && canEdit) moveTo(key, sectionId, period);
    },
    [canEdit, moveTo]
  );

  // Cells get handlers that never change identity (they read the latest ones from a ref), so a change in one
  // cell does not re-render every memoised cell of the grid
  const handlers = useRef({ onGridKey, onDrop });
  useLayoutEffect(() => {
    handlers.current = { onGridKey, onDrop };
  });
  const cellKeyDown = useCallback((e: React.KeyboardEvent, row: number, col: number) => handlers.current.onGridKey(e, row, col), []);
  const cellDrop = useCallback((e: React.DragEvent, sectionId: number, period: Period) => handlers.current.onDrop(e, sectionId, period), []);

  // ---------- Server actions ----------
  function save() {
    startBusy(async () => {
      const res = await saveMasterGrid({
        sessionId: data.sessionId,
        programLevelId: data.programLevelId,
        shiftId: data.shiftId,
        version: data.version,
        placements: placements.map(({ classGroupId, periodId, roomId, days }) => ({ classGroupId, periodId, roomId, days })),
      });
      if (res.success) {
        const w = res.data.report.warnings.length;
        onReload(`Timetable saved.${w ? ` ${w} ${w === 1 ? "warning" : "warnings"} remain.` : ""} Publish when ready.`);
      } else if (res.code === "STALE" || res.code === "CLASH") {
        onReload(res.error, true);
      } else {
        setError(res.error);
      }
    });
  }

  function openPublish(targets: Section[]) {
    if (targets.length === 0) return;
    startBusy(async () => {
      const sectionIds = targets.map((s) => s.id);
      const res = await previewPublishSections({ sessionId: data.sessionId, sectionIds });
      if (res.success) setPreview({ sectionIds, label: targets.map((s) => s.name).join(", "), data: res.data });
      else setError(res.error);
    });
  }

  function publish() {
    if (!preview) return;
    startBusy(async () => {
      const res = await publishSections({ sessionId: data.sessionId, sectionIds: preview.sectionIds, acknowledgeCombined: true });
      setPreview(null);
      if (!res.success) {
        onReload(res.error, true);
        return;
      }
      const { published, alsoPublishedSections, refused } = res.data;
      const parts = [
        published.length ? `Published ${published.join(", ")}` : "Nothing was published",
        alsoPublishedSections.length ? ` (and the shared combined classes for ${alsoPublishedSections.join(", ")})` : "",
        ".",
        refused.length ? ` Not published: ${refused.map((r) => `${r.section} (${r.reason})`).join("; ")}.` : "",
      ];
      onReload(parts.join(""), refused.length > 0);
    });
  }

  function discard() {
    const section = discardFor;
    if (!section) return;
    startBusy(async () => {
      const res = await discardSectionChanges({ sessionId: data.sessionId, sectionId: section.id });
      setDiscardFor(null);
      if (res.success) onReload(`Unpublished changes discarded; ${section.name} is back to its published timetable.`);
      else setError(res.error);
    });
  }

  const selectedSection = selected ? sections.find((s) => s.id === selected.sectionId) : undefined;
  const selectedPeriod = selected ? periods.find((p) => p.id === selected.periodId) : undefined;
  const selectedItems = selected ? byCell.get(cellId(selected.sectionId, selected.periodId)) ?? [] : [];
  const selectedParallel = parallelElectiveKeys(selectedItems, isElective, new Set(selectedItems.filter((p) => byPlacement[p.key]).map((p) => p.key)));
  const dialogPlaceable = dialog ? sections.find((s) => s.id === dialog.section.id)?.placeable ?? [] : [];
  const lastRoomOf = useCallback((groupId: number) => placements.find((p) => p.classGroupId === groupId)?.roomId ?? null, [placements]);

  return (
    <div className="space-y-4">
      <p role="status" aria-live="polite" className="min-h-5 text-sm">
        {announce}
      </p>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}

      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-2">
        {toPublish.length > 0 && <Badge variant="secondary">Unpublished changes: {toPublish.map((s) => s.name).join(", ")}</Badge>}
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
            <Button type="button" variant="outline" onClick={() => openPublish(toPublish)} disabled={dirty || isBusy || toPublish.length === 0}>
              Publish all{toPublish.length > 0 ? ` (${toPublish.length})` : ""}
            </Button>
          )}
        </div>
      </div>
      <p id={`${ids}-save-hint`} className="text-xs text-muted-foreground">
        {report.clashes.length > 0 ? "Fix the clashes to save." : dirty ? "Changes are not saved yet. Publish after saving." : "Saved."}
      </p>

      {/* Grid */}
      <div className="overflow-x-auto">
        <table
          ref={gridRef}
          role="grid"
          aria-label={`Timetable by period, ${set.name}${held ? ", moving a class" : ""}`}
          aria-describedby={`${ids}-grid-help`}
          className="w-full border-collapse text-sm"
        >
          <thead>
            <tr role="row">
              <th role="columnheader" scope="col" className="sticky left-0 z-10 w-32 border bg-muted p-2 text-left">
                Section
              </th>
              {periods.map((p) => (
                <th key={p.id} role="columnheader" scope="col" className={cn("border bg-muted/50 p-2 text-left", p.isBreak && "w-12")}>
                  <span className="block">{p.label}</span>
                  <span className="block text-xs font-normal text-muted-foreground">{formatRange(p.startMinute, p.endMinute)}</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {sections.map((s, row) => (
              <tr key={s.id} role="row">
                <th role="rowheader" scope="row" className="sticky left-0 z-10 border bg-background p-2 text-left align-top font-medium">
                  {s.name}
                  {s.hasUnpublishedChanges && <span className="block text-xs font-normal text-amber-700 dark:text-amber-400">Unpublished changes</span>}
                </th>
                {periods.map((p, col) => {
                  const items = byCell.get(cellId(s.id, p.id));
                  return (
                    <GridCell
                      key={p.id}
                      section={s}
                      period={p}
                      row={row}
                      col={col}
                      items={items}
                      groups={groups}
                      rooms={rooms}
                      setDays={set.days}
                      clashKeys={items?.filter((x) => byPlacement[x.key]).map((x) => x.key).join(",") ?? ""}
                      isFocus={focus.row === row && focus.col === col}
                      isSelected={selected?.sectionId === s.id && selected.periodId === p.id}
                      isHeldRow={held?.sectionId === s.id}
                      canDrop={canEdit && !p.isBreak}
                      onKeyDown={cellKeyDown}
                      onFocusCell={setFocus}
                      onSelect={setSelected}
                      onPlace={openPlace}
                      onDrop={cellDrop}
                    />
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
        <p id={`${ids}-grid-help`} className="pt-1 text-xs text-muted-foreground">
          Arrow keys move between cells. Enter on a free cell places a class (every day by default); Enter on a used cell lists its classes
          below. While moving a class, the arrow keys choose the period, Enter drops it and Escape cancels.
        </p>
      </div>

      {/* Selected cell */}
      {selectedSection && selectedPeriod && (
        <section aria-labelledby={`${ids}-cell`} className="space-y-3 rounded-md border p-3">
          <div className="flex flex-wrap items-center gap-2">
            <h3 id={`${ids}-cell`} className="font-semibold">
              {selectedSection.name}, {selectedPeriod.label} ({formatRange(selectedPeriod.startMinute, selectedPeriod.endMinute)})
            </h3>
            <div className="ml-auto flex flex-wrap gap-2">
              {canEdit && !selectedPeriod.isBreak && (
                <Button type="button" size="sm" variant="outline" onClick={() => openPlace(selectedSection, selectedPeriod)}>
                  <Plus className="mr-1 size-4" aria-hidden="true" />
                  Add a class here
                </Button>
              )}
              {canPublish && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => openPublish([selectedSection])}
                  disabled={dirty || isBusy || !selectedSection.hasUnpublishedChanges}
                >
                  Publish {selectedSection.name}
                </Button>
              )}
              {canEdit && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setDiscardFor(selectedSection)}
                  disabled={isBusy || !selectedSection.hasUnpublishedChanges}
                >
                  Discard {selectedSection.name} changes
                </Button>
              )}
            </div>
          </div>
          {selectedParallel.length > 0 && (
            <p className="text-sm text-muted-foreground">
              Parallel electives: {selectedParallel.map((k) => groups.get(selectedItems.find((p) => p.key === k)!.classGroupId)?.course).join(", ")}. Each
              student attends the one they are registered for.
            </p>
          )}
          {selectedItems.length === 0 ? (
            <p className="text-sm text-muted-foreground">{selectedPeriod.isBreak ? "Break." : "Free."}</p>
          ) : (
            <ul className="space-y-3">
              {selectedItems.map((p) => {
                const g = groups.get(p.classGroupId);
                const clashes = byPlacement[p.key] ?? [];
                const days = formatDays(p.days, set.days);
                return (
                  <li key={p.key} className="flex flex-wrap items-center gap-3">
                    <span className="min-w-48">
                      <span className="block font-medium">
                        {g?.course}
                        {days && <span className="font-normal"> ({days})</span>}
                      </span>
                      <span className="block text-xs text-muted-foreground">
                        {g?.teacher ?? "No teacher"} · {rooms.get(p.roomId)?.label ?? "Room needed"}
                        {g?.isCombined ? ` · combined: ${g.sections.join(" + ")}` : ""}
                      </span>
                    </span>
                    {canEdit && (
                      <span className="flex flex-wrap gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() =>
                            setDialog({
                              mode: "edit",
                              section: { id: selectedSection.id, name: selectedSection.name },
                              period: selectedPeriod,
                              initial: { classGroupId: p.classGroupId, periodId: p.periodId, roomId: p.roomId, days: p.days },
                            })
                          }
                        >
                          <Pencil className="mr-1 size-4" aria-hidden="true" />
                          Edit<span className="sr-only"> {g?.course}: room and days</span>
                        </Button>
                        <Button type="button" variant="outline" size="sm" onClick={() => pickToMove(p, selectedSection.id)}>
                          <MoveRight className="mr-1 size-4" aria-hidden="true" />
                          Move<span className="sr-only"> {g?.course}</span>
                        </Button>
                        <Button type="button" variant="outline" size="sm" onClick={() => remove(p)}>
                          <Trash2 className="mr-1 size-4" aria-hidden="true" />
                          Remove<span className="sr-only"> {g?.course}</span>
                        </Button>
                      </span>
                    )}
                    {clashes.length > 0 && <ClashList clashes={clashes} setDays={set.days} />}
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
              {placements
                .filter((p) => byPlacement[p.key])
                .flatMap((p) =>
                  byPlacement[p.key].map((c) => (
                    <li key={`${p.key}-${c.kind}-${c.message}`} className="flex items-start gap-1">
                      <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                      <span>
                        <span className="font-medium">{groups.get(p.classGroupId)?.course}:</span> {c.kind.toLowerCase()} clash, {c.message} (
                        {formatDays(c.days, set.days) ?? "every day"})
                      </span>
                    </li>
                  ))
                )}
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
              {report.warnings.map((w, i) => {
                // Warnings are per class group, so the same course in two sections gives the same message:
                // name the sections (entry keys start with the group id) and key by the entries, not the text
                const groupId = Number(w.entryKeys[0]?.split("|")[0]);
                const where = groups.get(groupId)?.sections.join(" + ");
                return (
                  <li key={`${w.kind}-${w.entryKeys.join(",")}-${i}`}>
                    <span className="font-medium">{w.kind.replace(/_/g, " ").toLowerCase()}:</span> {w.message}
                    {where ? ` (${where})` : ""}
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
      {sections.some((s) => s.unassignedCourses.length > 0) && (
        <p className="text-xs text-muted-foreground">
          Without a teacher (not placeable):{" "}
          {sections
            .filter((s) => s.unassignedCourses.length > 0)
            .map((s) => `${s.name}: ${s.unassignedCourses.join(", ")}`)
            .join("; ")}
        </p>
      )}

      <PlacementDialog
        state={dialog}
        setDays={set.days}
        placeable={dialogPlaceable}
        rooms={data.rooms}
        scheduled={scheduled}
        lastRoomOf={lastRoomOf}
        onSubmit={submitDialog}
        onRemove={remove}
        onClose={() => setDialog(null)}
        onCloseAutoFocus={onDialogCloseFocus}
      />

      <AlertDialog open={preview !== null} onOpenChange={(open) => !open && setPreview(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Publish {preview?.label}?</AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-2">
                <p>
                  {preview?.data.changedEntries ?? 0} changed {preview?.data.changedEntries === 1 ? "entry" : "entries"} become visible to students and
                  teachers.
                </p>
                {preview && preview.data.alsoPublishedSections.length > 0 && (
                  <p>
                    Combined classes are shared, so this also publishes them for: <strong>{preview.data.alsoPublishedSections.join(", ")}</strong>.
                  </p>
                )}
                {preview && preview.data.report.clashes.length > 0 && (
                  <div role="alert" className="text-destructive">
                    <p>Some sections would clash with the published timetable and will be left unpublished:</p>
                    <ul className="list-disc pl-5">
                      {preview.data.report.clashes.slice(0, 5).map((c) => (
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
            <AlertDialogAction onClick={publish} disabled={isBusy}>
              Publish
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={discardFor !== null} onOpenChange={(open) => !open && setDiscardFor(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Discard {discardFor?.name}&apos;s unpublished changes?</AlertDialogTitle>
            <AlertDialogDescription>
              {discardFor?.name}&apos;s saved draft (and its combined classes) goes back to the published timetable. Unsaved changes in the grid
              are lost too.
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

function ClashList({ clashes, setDays }: { clashes: PlacementClash[]; setDays: DayName[] }) {
  return (
    <ul className="w-full text-sm text-destructive">
      {clashes.map((c) => (
        <li key={`${c.kind}-${c.message}`} className="flex items-center gap-1">
          <AlertTriangle className="size-4 shrink-0" aria-hidden="true" />
          {c.kind.toLowerCase()} clash: {c.message} ({formatDays(c.days, setDays) ?? "every day"})
        </li>
      ))}
    </ul>
  );
}

interface GridCellProps {
  section: Section;
  period: Period;
  row: number;
  col: number;
  items: Placement[] | undefined;
  groups: Map<number, PlaceableGroup>;
  rooms: Map<number, MasterGrid["rooms"][number]>;
  setDays: DayName[];
  /** Keys of this cell's placements that clash, comma-joined (a primitive, so memo can compare it) */
  clashKeys: string;
  isFocus: boolean;
  isSelected: boolean;
  isHeldRow: boolean;
  canDrop: boolean;
  onKeyDown: (event: React.KeyboardEvent, row: number, col: number) => void;
  onFocusCell: (pos: { row: number; col: number }) => void;
  onSelect: (cell: { sectionId: number; periodId: number }) => void;
  onPlace: (section: Section, period: Period) => void;
  onDrop: (event: React.DragEvent, sectionId: number, period: Period) => void;
}

/** Placements keep their identity unless changed (upsert), so a cell's list is equal when its items are. */
function sameCellProps(a: GridCellProps, b: GridCellProps): boolean {
  for (const k of Object.keys(b) as (keyof GridCellProps)[]) {
    if (k === "items") {
      const x = a.items ?? [];
      const y = b.items ?? [];
      if (x.length !== y.length || x.some((p, i) => p !== y[i])) return false;
    } else if (a[k] !== b[k]) {
      return false;
    }
  }
  return true;
}

const GridCell = memo(function GridCell(props: GridCellProps) {
  const { section, period, row, col, items = [] } = props;
  const clashSet = new Set(props.clashKeys ? props.clashKeys.split(",") : []);
  const clashing = clashSet.size > 0;
  const parallel = new Set(parallelElectiveKeys(items, (id) => props.groups.get(id)?.isCompulsory === false, clashSet));
  const label = period.isBreak
    ? "Break"
    : items.length === 0
      ? "Free"
      : items
          .map((p) => {
            const g = props.groups.get(p.classGroupId);
            const days = formatDays(p.days, props.setDays);
            const room = props.rooms.get(p.roomId)?.label ?? "no room";
            return `${g?.course ?? "Class"}${days ? ` (${days})` : ""}, ${g?.teacher ?? "no teacher"}, ${room}${clashSet.has(p.key) ? ", clash" : ""}`;
          })
          .join("; ");
  const parallelNote = parallel.size > 0 ? `Parallel electives (${parallel.size}). ` : "";

  return (
    <td
      role="gridcell"
      data-cell={`${row}:${col}`}
      tabIndex={props.isFocus ? 0 : -1}
      aria-selected={props.isSelected}
      aria-label={`${section.name}, ${period.label}: ${parallelNote}${label}`}
      onKeyDown={(e) => props.onKeyDown(e, row, col)}
      onFocus={() => props.onFocusCell({ row, col })}
      onClick={() => (items.length === 0 ? props.onPlace(section, period) : props.onSelect({ sectionId: section.id, periodId: period.id }))}
      onDragOver={(e) => {
        if (props.canDrop) e.preventDefault();
      }}
      onDrop={(e) => props.onDrop(e, section.id, period)}
      className={cn(
        "h-16 min-w-32 border p-1 align-top outline-none focus-visible:ring-2 focus-visible:ring-primary",
        period.isBreak ? "min-w-10 bg-muted/60" : "cursor-pointer",
        props.isHeldRow && !period.isBreak && "bg-primary/5",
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
          {parallel.size > 0 && (
            <li className="flex items-center gap-1 text-[11px] font-medium text-sky-800 dark:text-sky-300">
              <Split className="size-3 shrink-0" />
              Parallel electives
            </li>
          )}
          {items.map((p) => {
            const g = props.groups.get(p.classGroupId);
            const isClash = clashSet.has(p.key);
            const days = formatDays(p.days, props.setDays);
            const room = props.rooms.get(p.roomId)?.label.replace(/ \(.*\)$/, "");
            return (
              <li
                key={p.key}
                draggable={props.canDrop}
                onDragStart={(ev) => {
                  ev.dataTransfer.setData(DRAG_TYPE, p.key);
                  ev.dataTransfer.effectAllowed = "move";
                }}
                className={cn(
                  "rounded bg-background px-1.5 py-1 text-xs shadow-sm",
                  parallel.has(p.key) && "border-l-2 border-sky-600 dark:border-sky-400",
                  isClash && "text-destructive"
                )}
              >
                <span className="flex items-center gap-1 font-medium">
                  {isClash && <AlertTriangle className="size-3 shrink-0" />}
                  {g?.course ?? "Class"}
                </span>
                <span className="block text-muted-foreground">
                  {g?.teacher ?? "No teacher"} · {room ?? "Room needed"}
                </span>
                {days && <span className="block font-medium">{days}</span>}
                {isClash && <span className="block font-medium">Clash</span>}
              </li>
            );
          })}
        </ul>
      )}
    </td>
  );
}, sameCellProps);
