"use client";

// ============================================
// T071 (004-academic-setup P3): period set editor (US6; FR-050)
// Rows of label / start / end / break with add, remove and move buttons; weekday checkboxes; inline
// overlap errors from the shared Zod schema. Time changes that move saved entries ask for confirmation
// (US6-AS3) and are then re-sent with confirmAffected.
// ============================================

import { useId, useState, useTransition } from "react";
import { useFieldArray, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
import { DAY_LONG, DAY_NAMES } from "@/lib/timetable/clash-engine";
import { clashNotice } from "@/lib/timetable/time";
import { periodSetSchema, type PeriodSetInput, type PeriodSetValues } from "@/lib/validations/timetable";
import { savePeriodSet, type PeriodSetDto } from "./actions";

interface PeriodSetFormProps {
  initial: PeriodSetDto | null;
  onDone: (message: string | null) => void;
}

const EMPTY: PeriodSetInput = {
  name: "",
  days: ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY"],
  periods: [
    { label: "P1", start: "08:00", end: "08:45", isBreak: false },
    { label: "P2", start: "08:45", end: "09:30", isBreak: false },
  ],
  isActive: true,
};

export function PeriodSetForm({ initial, onDone }: PeriodSetFormProps) {
  const ids = useId();
  const [serverError, setServerError] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<{ message: string; values: PeriodSetValues } | null>(null);
  const [isSaving, startSaving] = useTransition();

  const form = useForm<PeriodSetInput, unknown, PeriodSetValues>({
    resolver: zodResolver(periodSetSchema),
    defaultValues: initial
      ? { id: initial.id, name: initial.name, days: initial.days, periods: initial.periods, isActive: initial.isActive }
      : EMPTY,
  });
  const { fields, append, remove, move } = useFieldArray({ control: form.control, name: "periods" });
  const errors = form.formState.errors;
  const days = form.watch("days") ?? [];

  function send(values: PeriodSetValues, confirmAffected: boolean) {
    setServerError(null);
    startSaving(async () => {
      const res = await savePeriodSet({ ...values, confirmAffected });
      if (res.success) {
        const moved = res.data.affectedEntries > 0 ? ` ${res.data.affectedEntries} timetable entries moved with it.` : "";
        onDone(`Period set "${values.name}" saved.${moved}${clashNotice(res.data.newClashCount)}`);
        return;
      }
      if (res.code === "PRECONDITION" && res.error.includes("Confirm to continue")) {
        setConfirm({ message: res.error, values });
        return;
      }
      setServerError(res.error);
    });
  }

  function addPeriod() {
    const last = form.getValues("periods").at(-1);
    append({ label: `P${fields.length + 1}`, start: last?.end ?? "08:00", end: last?.end ?? "08:45", isBreak: false });
  }

  const periodsError = errors.periods?.message ?? errors.periods?.root?.message;

  return (
    <form onSubmit={form.handleSubmit((v) => send(v, false))} className="space-y-5 rounded-md border p-4" noValidate>
      <div className="flex flex-wrap items-end gap-4">
        <div className="space-y-1.5">
          <Label htmlFor={`${ids}-name`}>Name</Label>
          <Input
            id={`${ids}-name`}
            className="w-64"
            aria-invalid={!!errors.name}
            aria-describedby={errors.name ? `${ids}-name-error` : undefined}
            {...form.register("name")}
          />
          {errors.name && (
            <p id={`${ids}-name-error`} className="text-sm text-destructive">
              {errors.name.message}
            </p>
          )}
        </div>
        <div className="flex items-center gap-2 pb-2">
          <Checkbox
            id={`${ids}-active`}
            checked={form.watch("isActive") ?? true}
            onCheckedChange={(v) => form.setValue("isActive", v === true)}
          />
          <Label htmlFor={`${ids}-active`}>Active</Label>
        </div>
      </div>

      <fieldset className="space-y-2" aria-describedby={errors.days ? `${ids}-days-error` : undefined}>
        <legend className="text-sm font-medium">Days</legend>
        <div className="flex flex-wrap gap-4">
          {DAY_NAMES.map((d) => (
            <div key={d} className="flex items-center gap-2">
              <Checkbox
                id={`${ids}-${d}`}
                checked={days.includes(d)}
                onCheckedChange={(v) =>
                  form.setValue(
                    "days",
                    v === true ? DAY_NAMES.filter((x) => x === d || days.includes(x)) : days.filter((x) => x !== d),
                    { shouldValidate: form.formState.isSubmitted }
                  )
                }
              />
              <Label htmlFor={`${ids}-${d}`}>{DAY_LONG[d]}</Label>
            </div>
          ))}
        </div>
        {errors.days && (
          <p id={`${ids}-days-error`} className="text-sm text-destructive">
            {errors.days.message}
          </p>
        )}
      </fieldset>

      <fieldset className="space-y-2">
        <legend className="text-sm font-medium">Periods</legend>
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-muted-foreground">
              <th scope="col" className="py-1 pr-2 font-medium">Label</th>
              <th scope="col" className="py-1 pr-2 font-medium">Start</th>
              <th scope="col" className="py-1 pr-2 font-medium">End</th>
              <th scope="col" className="py-1 pr-2 font-medium">Break</th>
              <th scope="col" className="py-1 font-medium"><span className="sr-only">Actions</span></th>
            </tr>
          </thead>
          <tbody>
            {fields.map((field, i) => {
              const rowErrors = errors.periods?.[i];
              const message = rowErrors?.label?.message ?? rowErrors?.start?.message ?? rowErrors?.end?.message;
              const label = form.watch(`periods.${i}.label`) || `row ${i + 1}`;
              return (
                <tr key={field.id} className="align-top">
                  <td className="py-1 pr-2">
                    <Input aria-label={`Label, row ${i + 1}`} className="w-24" {...form.register(`periods.${i}.label`)} />
                  </td>
                  <td className="py-1 pr-2">
                    <Input
                      type="time"
                      aria-label={`${label} start`}
                      aria-invalid={!!rowErrors?.start}
                      className="w-32"
                      {...form.register(`periods.${i}.start`)}
                    />
                  </td>
                  <td className="py-1 pr-2">
                    <Input
                      type="time"
                      aria-label={`${label} end`}
                      aria-invalid={!!rowErrors?.end}
                      className="w-32"
                      {...form.register(`periods.${i}.end`)}
                    />
                    {message && <p className="pt-1 text-sm text-destructive">{message}</p>}
                  </td>
                  <td className="py-2 pr-2">
                    <Checkbox
                      aria-label={`${label} is a break`}
                      checked={form.watch(`periods.${i}.isBreak`) ?? false}
                      onCheckedChange={(v) => form.setValue(`periods.${i}.isBreak`, v === true)}
                    />
                  </td>
                  <td className="py-1">
                    <div className="flex gap-1">
                      <Button type="button" variant="ghost" size="icon" aria-label={`Move ${label} up`} disabled={i === 0} onClick={() => move(i, i - 1)}>
                        <ArrowUp className="size-4" aria-hidden="true" />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label={`Move ${label} down`}
                        disabled={i === fields.length - 1}
                        onClick={() => move(i, i + 1)}
                      >
                        <ArrowDown className="size-4" aria-hidden="true" />
                      </Button>
                      <Button type="button" variant="ghost" size="icon" aria-label={`Remove ${label}`} disabled={fields.length === 1} onClick={() => remove(i)}>
                        <Trash2 className="size-4" aria-hidden="true" />
                      </Button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {periodsError && <p className="text-sm text-destructive">{periodsError}</p>}
        <Button type="button" variant="outline" size="sm" onClick={addPeriod}>
          <Plus className="mr-1 size-4" aria-hidden="true" />
          Add period
        </Button>
      </fieldset>

      {serverError && (
        <p role="alert" className="text-sm text-destructive">
          {serverError}
        </p>
      )}
      <div className="flex gap-2">
        <Button type="submit" disabled={isSaving}>
          {isSaving ? "Saving…" : "Save period set"}
        </Button>
        <Button type="button" variant="outline" onClick={() => onDone(null)}>
          Cancel
        </Button>
      </div>

      <AlertDialog open={confirm !== null} onOpenChange={(open) => !open && setConfirm(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Move timetable entries?</AlertDialogTitle>
            <AlertDialogDescription>{confirm?.message}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (confirm) send(confirm.values, true);
                setConfirm(null);
              }}
            >
              Change times
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </form>
  );
}
