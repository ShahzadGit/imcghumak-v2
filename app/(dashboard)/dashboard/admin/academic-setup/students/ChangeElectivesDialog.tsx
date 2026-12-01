"use client";

// ============================================
// T041 (004-academic-setup P1): change electives within the same discipline (FR-033)
// Section and roll number stay the same. Client validation uses the server's Zod schema.
// ============================================

import { useEffect, useId, useState, useTransition } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { changeElectivesSchema, type ChangeElectivesInput } from "@/lib/validations/sectioning";
import { changeElectives, getStudentChangeOptions, type StudentChangeOptions } from "./actions";
import { ElectiveChecklist } from "./ElectiveChecklist";

interface ChangeElectivesDialogProps {
  enrollmentId: string | null;
  /** null = cancelled; otherwise the clashes the change created (FR-059) */
  onClose: (result: { newClashCount: number } | null) => void;
}

export function ChangeElectivesDialog({ enrollmentId, onClose }: ChangeElectivesDialogProps) {
  const ids = useId();
  const [options, setOptions] = useState<StudentChangeOptions | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const [isSaving, startSaving] = useTransition();
  const form = useForm<ChangeElectivesInput>({
    resolver: zodResolver(changeElectivesSchema),
    defaultValues: { enrollmentId: "", electiveCourseIds: [], reason: "" },
  });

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
      form.reset({ enrollmentId, electiveCourseIds: res.data.current.electiveIds, reason: "" });
    });
    return () => {
      cancelled = true;
    };
  }, [enrollmentId, form]);

  const discipline = options?.disciplines.find((d) => d.id === options.current.disciplineId);

  function onSubmit(values: ChangeElectivesInput) {
    if (discipline) {
      const n = values.electiveCourseIds.length;
      if (n < discipline.minElectives || n > discipline.maxElectives) {
        form.setError("electiveCourseIds", { message: "The number of electives is outside the allowed range" });
        return;
      }
    }
    startSaving(async () => {
      const res = await changeElectives(values);
      if (!res.success) {
        setServerError(res.error);
        return;
      }
      onClose({ newClashCount: res.data.newClashCount });
    });
  }

  return (
    <Dialog open={enrollmentId !== null} onOpenChange={(open) => !open && onClose(null)}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Change electives</DialogTitle>
          <DialogDescription>
            {options
              ? `${options.fullName}${options.rollNumber ? ` (${options.rollNumber})` : ""} keeps their section and roll number.`
              : "Loading…"}
          </DialogDescription>
        </DialogHeader>

        {serverError && (
          <Alert variant="destructive">
            <AlertDescription>{serverError}</AlertDescription>
          </Alert>
        )}

        {options && discipline && (
          <form id={`${ids}-form`} onSubmit={form.handleSubmit(onSubmit)} className="space-y-4" noValidate>
            <Controller
              control={form.control}
              name="electiveCourseIds"
              render={({ field, fieldState }) => (
                <ElectiveChecklist
                  electives={discipline.electives}
                  minElectives={discipline.minElectives}
                  maxElectives={discipline.maxElectives}
                  value={(field.value ?? []).map(Number)}
                  onChange={field.onChange}
                  error={fieldState.error?.message}
                />
              )}
            />
            <div className="space-y-1.5">
              <Label htmlFor={`${ids}-reason`}>Reason</Label>
              <Textarea
                id={`${ids}-reason`}
                {...form.register("reason")}
                aria-invalid={!!form.formState.errors.reason}
                aria-describedby={form.formState.errors.reason ? `${ids}-reason-error` : undefined}
              />
              {form.formState.errors.reason && (
                <p id={`${ids}-reason-error`} role="alert" className="text-xs text-destructive">
                  {form.formState.errors.reason.message}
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
            {isSaving ? "Saving…" : "Save electives"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
