"use client";

// ============================================
// T045 (004-academic-setup P1): change discipline with KEEP / REISSUE (FR-031, FR-032)
// The student leaves their section and joins the new discipline's unsectioned list.
// ============================================

import { useEffect, useId, useState, useTransition } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { changeDisciplineSchema, type ChangeDisciplineInput } from "@/lib/validations/roll-number";
import { changeDiscipline, getStudentChangeOptions, type StudentChangeOptions } from "./actions";
import { ElectiveChecklist } from "./ElectiveChecklist";

interface ChangeDisciplineDialogProps {
  enrollmentId: string | null;
  onClose: (result: { rollNumber: string | null } | null) => void;
}

export function ChangeDisciplineDialog({ enrollmentId, onClose }: ChangeDisciplineDialogProps) {
  const ids = useId();
  const [options, setOptions] = useState<StudentChangeOptions | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const [isSaving, startSaving] = useTransition();
  const form = useForm<ChangeDisciplineInput>({
    resolver: zodResolver(changeDisciplineSchema),
    defaultValues: { enrollmentId: "", newDisciplineId: 0, electiveCourseIds: [], rollNumberAction: "KEEP", reason: "" },
  });
  const newDisciplineId = Number(useWatch({ control: form.control, name: "newDisciplineId" }));

  useEffect(() => {
    setOptions(null);
    setServerError(null);
    if (!enrollmentId) return;
    let cancelled = false;
    getStudentChangeOptions({ enrollmentId }).then((res) => {
      if (cancelled) return;
      if (!res.success) {
        setServerError(res.error);
        return;
      }
      setOptions(res.data);
      form.reset({ enrollmentId, newDisciplineId: 0, electiveCourseIds: [], rollNumberAction: "KEEP", reason: "" });
    });
    return () => {
      cancelled = true;
    };
  }, [enrollmentId, form]);

  const choices = options?.disciplines.filter((d) => d.id !== options.current.disciplineId) ?? [];
  const target = choices.find((d) => d.id === newDisciplineId);
  const errors = form.formState.errors;

  function onSubmit(values: ChangeDisciplineInput) {
    if (target) {
      const n = values.electiveCourseIds.length;
      if (n < target.minElectives || n > target.maxElectives) {
        form.setError("electiveCourseIds", { message: "The number of electives is outside the allowed range" });
        return;
      }
    }
    startSaving(async () => {
      const res = await changeDiscipline(values);
      if (!res.success) {
        setServerError(res.error);
        return;
      }
      onClose({ rollNumber: res.data.rollNumber });
    });
  }

  return (
    <Dialog open={enrollmentId !== null} onOpenChange={(open) => !open && onClose(null)}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Change discipline</DialogTitle>
          <DialogDescription>
            {options
              ? `${options.fullName} (${options.current.disciplineCode}${options.rollNumber ? `, ${options.rollNumber}` : ""}) will leave their section and join the new discipline's unsectioned list.`
              : "Loading…"}
          </DialogDescription>
        </DialogHeader>

        {serverError && (
          <Alert variant="destructive">
            <AlertDescription>{serverError}</AlertDescription>
          </Alert>
        )}

        {options && (
          <form id={`${ids}-form`} onSubmit={form.handleSubmit(onSubmit)} className="space-y-4" noValidate>
            <div className="space-y-1.5">
              <Label htmlFor={`${ids}-discipline`}>New discipline</Label>
              <Controller
                control={form.control}
                name="newDisciplineId"
                render={({ field }) => (
                  <Select
                    value={field.value ? String(field.value) : ""}
                    onValueChange={(v) => {
                      field.onChange(Number(v));
                      form.setValue("electiveCourseIds", []);
                    }}
                  >
                    <SelectTrigger id={`${ids}-discipline`} aria-invalid={!!errors.newDisciplineId}>
                      <SelectValue placeholder="Choose a discipline" />
                    </SelectTrigger>
                    <SelectContent>
                      {choices.map((d) => (
                        <SelectItem key={d.id} value={String(d.id)}>
                          {d.code} — {d.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
              {errors.newDisciplineId && (
                <p role="alert" className="text-xs text-destructive">
                  {errors.newDisciplineId.message}
                </p>
              )}
            </div>

            {target && (
              <Controller
                control={form.control}
                name="electiveCourseIds"
                render={({ field, fieldState }) => (
                  <ElectiveChecklist
                    electives={target.electives}
                    minElectives={target.minElectives}
                    maxElectives={target.maxElectives}
                    value={(field.value ?? []).map(Number)}
                    onChange={field.onChange}
                    error={fieldState.error?.message}
                  />
                )}
              />
            )}

            <fieldset className="space-y-2">
              <legend className="text-sm font-medium">Roll number</legend>
              <label className="flex items-start gap-2 text-sm">
                <input type="radio" value="KEEP" {...form.register("rollNumberAction")} className="mt-1" />
                <span>
                  <strong>Keep</strong> the current number{options.rollNumber ? ` (${options.rollNumber})` : ""}.
                </span>
              </label>
              <label className="flex items-start gap-2 text-sm">
                <input
                  type="radio"
                  value="REISSUE"
                  {...form.register("rollNumberAction")}
                  className="mt-1"
                  disabled={!options.rollNumber}
                />
                <span>
                  <strong>Issue a new number</strong> at the end of the new discipline&apos;s series, keeping the original
                  admission year. The old number is retired and never reused.
                </span>
              </label>
            </fieldset>

            <div className="space-y-1.5">
              <Label htmlFor={`${ids}-reason`}>Reason</Label>
              <Textarea
                id={`${ids}-reason`}
                {...form.register("reason")}
                aria-invalid={!!errors.reason}
                aria-describedby={errors.reason ? `${ids}-reason-error` : undefined}
              />
              {errors.reason && (
                <p id={`${ids}-reason-error`} role="alert" className="text-xs text-destructive">
                  {errors.reason.message}
                </p>
              )}
            </div>
          </form>
        )}

        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onClose(null)}>
            Cancel
          </Button>
          <Button type="submit" form={`${ids}-form`} disabled={!options || isSaving}>
            {isSaving ? "Saving…" : "Change discipline"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
