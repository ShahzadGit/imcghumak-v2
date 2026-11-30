"use client";

// ============================================
// T056 (004-academic-setup P2): teacher load limits (ADMIN; FR-044)
// ============================================

import { useId, useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { academicSettingsSchema, type AcademicSettingsInput } from "@/lib/validations/assignment";
import { updateAcademicSettings } from "./actions";

interface SettingsFormProps {
  settings: { maxTeacherPeriodsPerWeek: number; maxTeacherPeriodsPerDay: number };
  onSaved: (message: string) => void;
}

export function SettingsForm({ settings, onSaved }: SettingsFormProps) {
  const ids = useId();
  const [serverError, setServerError] = useState<string | null>(null);
  const [isSaving, startSaving] = useTransition();
  const form = useForm<AcademicSettingsInput>({
    resolver: zodResolver(academicSettingsSchema),
    defaultValues: settings,
  });
  const errors = form.formState.errors;

  function onSubmit(data: AcademicSettingsInput) {
    setServerError(null);
    startSaving(async () => {
      const res = await updateAcademicSettings(data);
      if (!res.success) {
        setServerError(res.error);
        return;
      }
      onSaved(
        `Limits saved: ${res.data.maxTeacherPeriodsPerWeek} periods per week, ${res.data.maxTeacherPeriodsPerDay} per day.`
      );
    });
  }

  return (
    <form
      onSubmit={form.handleSubmit(onSubmit)}
      noValidate
      aria-labelledby={`${ids}-heading`}
      className="space-y-3 rounded-md border p-4"
    >
      <h3 id={`${ids}-heading`} className="font-semibold">
        Load limits
      </h3>
      <p className="text-sm text-muted-foreground">Going over a limit shows a warning; it never blocks saving.</p>
      <div className="flex flex-wrap gap-4">
        <div className="space-y-1.5">
          <Label htmlFor={`${ids}-week`}>Periods per week</Label>
          <Input
            id={`${ids}-week`}
            type="number"
            min={1}
            max={60}
            className="w-28"
            aria-invalid={!!errors.maxTeacherPeriodsPerWeek}
            aria-describedby={errors.maxTeacherPeriodsPerWeek ? `${ids}-week-error` : undefined}
            {...form.register("maxTeacherPeriodsPerWeek")}
          />
          {errors.maxTeacherPeriodsPerWeek && (
            <p id={`${ids}-week-error`} className="text-sm text-destructive">
              {errors.maxTeacherPeriodsPerWeek.message}
            </p>
          )}
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={`${ids}-day`}>Periods per day</Label>
          <Input
            id={`${ids}-day`}
            type="number"
            min={1}
            max={12}
            className="w-28"
            aria-invalid={!!errors.maxTeacherPeriodsPerDay}
            aria-describedby={errors.maxTeacherPeriodsPerDay ? `${ids}-day-error` : undefined}
            {...form.register("maxTeacherPeriodsPerDay")}
          />
          {errors.maxTeacherPeriodsPerDay && (
            <p id={`${ids}-day-error`} className="text-sm text-destructive">
              {errors.maxTeacherPeriodsPerDay.message}
            </p>
          )}
        </div>
      </div>
      {serverError && (
        <Alert variant="destructive">
          <AlertDescription>{serverError}</AlertDescription>
        </Alert>
      )}
      <Button type="submit" disabled={isSaving}>
        {isSaving ? "Saving…" : "Save limits"}
      </Button>
    </form>
  );
}
