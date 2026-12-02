"use client";

// ============================================
// T107 (004-academic-setup P3b): place or edit one class in a section's period (FR-053, FR-053a; research D9)
// Course (the section's classes), room (required) and days. Days default to every day of the period set; when
// the course's weekly target is below that (e.g. a practical with 2), no day is preselected and the hint asks
// for that many days. react-hook-form + the shared gridPlacementSchema.
// ============================================

import { useEffect, useId, useMemo } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DAY_LONG, DAY_SHORT, type DayName } from "@/lib/timetable/clash-engine";
import { formatRange } from "@/lib/timetable/time";
import { gridPlacementSchema, type GridPlacementFormInput } from "@/lib/validations/timetable";
import type { GridPlacementInput, MasterGrid, PlaceableGroup } from "./actions";

type Values = z.output<typeof gridPlacementSchema>;
type Period = NonNullable<MasterGrid["periodSet"]>["periods"][number];

export type PlacementDialogState = {
  mode: "place" | "edit";
  section: { id: number; name: string };
  period: Period;
  /** The placement being edited */
  initial?: GridPlacementInput;
};

interface PlacementDialogProps {
  state: PlacementDialogState | null;
  setDays: DayName[];
  placeable: PlaceableGroup[];
  rooms: MasterGrid["rooms"];
  /** Periods a week already placed per class (for "x of target") */
  scheduled: Map<number, number>;
  /** A room the class already uses, to preselect */
  lastRoomOf: (groupId: number) => number | null;
  onSubmit: (placement: GridPlacementInput, replacing?: GridPlacementInput) => void;
  onRemove: (placement: GridPlacementInput) => void;
  onClose: () => void;
  /** Where focus goes when the dialog closes (default: back to where it was opened) */
  onCloseAutoFocus?: (event: Event) => void;
}

function defaultDays(group: PlaceableGroup | undefined, setDays: DayName[]): DayName[] {
  if (group?.weeklyPeriods != null && group.weeklyPeriods < setDays.length) return [];
  return [...setDays];
}

export function PlacementDialog(props: PlacementDialogProps) {
  const { state } = props;
  return (
    <Dialog open={state !== null} onOpenChange={(open) => !open && props.onClose()}>
      <DialogContent className="sm:max-w-lg" onCloseAutoFocus={props.onCloseAutoFocus}>
        {state && <PlacementForm key={`${state.section.id}:${state.period.id}:${state.initial?.classGroupId ?? "new"}`} {...props} state={state} />}
      </DialogContent>
    </Dialog>
  );
}

function PlacementForm({ state, setDays, placeable, rooms, scheduled, lastRoomOf, onSubmit, onRemove, onClose }: PlacementDialogProps & { state: PlacementDialogState }) {
  const ids = useId();
  const groups = useMemo(() => new Map(placeable.map((g) => [g.id, g])), [placeable]);
  const first = state.initial ? groups.get(state.initial.classGroupId) : undefined;
  const form = useForm<GridPlacementFormInput, unknown, Values>({
    resolver: zodResolver(gridPlacementSchema),
    defaultValues: state.initial
      ? { ...state.initial }
      : { classGroupId: undefined as unknown as number, periodId: state.period.id, roomId: undefined, days: [] },
  });
  const errors = form.formState.errors;
  const groupId = Number(useWatch({ control: form.control, name: "classGroupId" })) || null;
  const days = (useWatch({ control: form.control, name: "days" }) ?? []) as DayName[];
  const group = groupId ? groups.get(groupId) : first;

  // Placing: picking a course sets its usual room and the default days
  useEffect(() => {
    if (state.mode !== "place" || !groupId) return;
    const g = groups.get(groupId);
    form.setValue("days", defaultDays(g, setDays), { shouldValidate: form.formState.isSubmitted });
    const room = lastRoomOf(groupId);
    if (room !== null && !form.getValues("roomId")) form.setValue("roomId", room);
  }, [groupId, state.mode, groups, setDays, lastRoomOf, form]);

  const target = group?.weeklyPeriods ?? null;
  const needDays = target !== null && target < setDays.length ? target : null;
  const toggleDay = (d: DayName) =>
    form.setValue("days", days.includes(d) ? days.filter((x) => x !== d) : [...days, d], { shouldValidate: form.formState.isSubmitted });

  function submit(values: Values) {
    onSubmit(
      { classGroupId: values.classGroupId, periodId: state.period.id, roomId: values.roomId as number, days: values.days },
      state.initial
    );
  }

  const when = `${state.period.label} (${formatRange(state.period.startMinute, state.period.endMinute)})`;
  return (
    <form onSubmit={form.handleSubmit(submit)} noValidate className="space-y-4">
      <DialogHeader>
        <DialogTitle>
          {state.mode === "place" ? "Place a class" : "Edit class"}: {state.section.name}, {when}
        </DialogTitle>
        <DialogDescription>
          A class runs in this period every day by default, in one room. Pick days only for a class that does not run every day, such as a
          practical.
        </DialogDescription>
      </DialogHeader>

      <div className="space-y-1.5">
        <Label htmlFor={`${ids}-course`}>Class</Label>
        <Controller
          control={form.control}
          name="classGroupId"
          render={({ field }) => (
            <Select value={field.value ? String(field.value) : ""} onValueChange={(v) => field.onChange(Number(v))} disabled={state.mode === "edit"}>
              <SelectTrigger ref={field.ref} id={`${ids}-course`} aria-invalid={!!errors.classGroupId} aria-describedby={errors.classGroupId ? `${ids}-course-error` : undefined}>
                <SelectValue placeholder="Choose a class" />
              </SelectTrigger>
              <SelectContent>
                {placeable.map((g) => (
                  <SelectItem key={g.id} value={String(g.id)}>
                    {g.course}
                    {!g.isCompulsory ? " (elective)" : ""} · {g.teacher ?? "no teacher"} · {scheduled.get(g.id) ?? 0}
                    {g.weeklyPeriods !== null ? ` of ${g.weeklyPeriods}` : ""}
                    {g.isCombined ? ` · combined ${g.sections.join(" + ")}` : ""}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        />
        {errors.classGroupId && (
          <p id={`${ids}-course-error`} className="text-sm text-destructive">
            Choose a class
          </p>
        )}
        {placeable.length === 0 && <p className="text-sm text-muted-foreground">No classes yet: assign teachers first (Teacher assignment).</p>}
      </div>

      <div className="space-y-1.5">
        <Label htmlFor={`${ids}-room`}>Room</Label>
        <Controller
          control={form.control}
          name="roomId"
          render={({ field }) => (
            <Select value={field.value ? String(field.value) : ""} onValueChange={(v) => field.onChange(Number(v))}>
              <SelectTrigger ref={field.ref} id={`${ids}-room`} aria-invalid={!!errors.roomId} aria-describedby={errors.roomId ? `${ids}-room-error` : undefined}>
                <SelectValue placeholder="Choose a room (required)" />
              </SelectTrigger>
              <SelectContent>
                {rooms
                  .filter((r) => r.isActive || r.id === field.value)
                  .map((r) => (
                    <SelectItem key={r.id} value={String(r.id)}>
                      {r.label}
                      {r.capacity ? ` · ${r.capacity} seats` : ""}
                    </SelectItem>
                  ))}
              </SelectContent>
            </Select>
          )}
        />
        {errors.roomId && (
          <p id={`${ids}-room-error`} className="text-sm text-destructive">
            {errors.roomId.message ?? "Choose a room"}
          </p>
        )}
        {group && group.size > 0 && <p className="text-xs text-muted-foreground">{group.size} students</p>}
      </div>

      <fieldset className="space-y-1.5" aria-describedby={`${ids}-days-hint`}>
        <legend className="text-sm font-medium">Days</legend>
        <div className="flex flex-wrap gap-2">
          {setDays.map((d) => {
            const on = days.includes(d);
            return (
              <Button
                key={d}
                type="button"
                size="sm"
                variant={on ? "default" : "outline"}
                aria-pressed={on}
                aria-label={DAY_LONG[d]}
                onClick={() => toggleDay(d)}
                className="min-w-14"
              >
                {DAY_SHORT[d]}
              </Button>
            );
          })}
          <Button type="button" size="sm" variant="ghost" onClick={() => form.setValue("days", [...setDays], { shouldValidate: form.formState.isSubmitted })}>
            Every day
          </Button>
        </div>
        {errors.days && (
          <p role="alert" className="text-xs text-destructive">
            {errors.days.message ?? "Choose at least one day"}
          </p>
        )}
        <p id={`${ids}-days-hint`} className="text-xs text-muted-foreground">
          {needDays !== null
              ? `Pick ${needDays} ${needDays === 1 ? "day" : "days"} (weekly target ${needDays}). ${days.length} chosen.`
              : days.length === setDays.length
                ? "Every day."
                : `${days.length} ${days.length === 1 ? "day" : "days"} chosen.`}
        </p>
      </fieldset>

      <DialogFooter className="gap-2 sm:justify-between">
        {state.mode === "edit" && state.initial ? (
          <Button type="button" variant="outline" onClick={() => onRemove(state.initial!)}>
            Remove
          </Button>
        ) : (
          <span />
        )}
        <div className="flex gap-2">
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit">{state.mode === "place" ? "Place" : "Update"}</Button>
        </div>
      </DialogFooter>
    </form>
  );
}
