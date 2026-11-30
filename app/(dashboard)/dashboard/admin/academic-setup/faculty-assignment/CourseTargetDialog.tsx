"use client";

// ============================================
// T056 (004-academic-setup P2): weekly target and lab flag for a course (FR-057; ADMIN and STAFF)
// The target drives the planned teacher load now and the timetable warnings in P3.
// ============================================

import { useId, useState, useTransition } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  WEEKLY_PERIODS_MAX,
  courseScheduleTargetSchema,
  type CourseScheduleTargetInput,
} from "@/lib/validations/assignment";
import { setCourseScheduleTarget, type AssignmentGrid } from "./actions";

interface CourseTargetDialogProps {
  course: AssignmentGrid["courses"][number];
  onClose: (message?: string) => void;
}

export function CourseTargetDialog({ course, onClose }: CourseTargetDialogProps) {
  const ids = useId();
  const [serverError, setServerError] = useState<string | null>(null);
  const [isSaving, startSaving] = useTransition();
  const form = useForm<CourseScheduleTargetInput>({
    resolver: zodResolver(courseScheduleTargetSchema),
    defaultValues: {
      courseId: course.id,
      weeklyPeriods: course.weeklyPeriods ?? "",
      needsConsecutivePeriods: course.needsConsecutivePeriods,
    },
  });
  const error = form.formState.errors.weeklyPeriods?.message;

  function onSubmit(data: CourseScheduleTargetInput) {
    setServerError(null);
    startSaving(async () => {
      const res = await setCourseScheduleTarget(data);
      if (!res.success) {
        setServerError(res.error);
        return;
      }
      onClose(
        res.data.weeklyPeriods
          ? `${course.code}: ${res.data.weeklyPeriods} periods per week.`
          : `${course.code}: weekly target cleared.`
      );
    });
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-md">
        <form onSubmit={form.handleSubmit(onSubmit)} noValidate className="space-y-4">
          <DialogHeader>
            <DialogTitle>Weekly target for {course.code}</DialogTitle>
            <DialogDescription>{course.name}. Leave the periods empty for no target.</DialogDescription>
          </DialogHeader>
          <div className="space-y-1.5">
            <Label htmlFor={`${ids}-periods`}>Periods per week</Label>
            <Input
              id={`${ids}-periods`}
              type="number"
              min={1}
              max={WEEKLY_PERIODS_MAX}
              className="w-28"
              aria-invalid={!!error}
              aria-describedby={error ? `${ids}-periods-error` : undefined}
              {...form.register("weeklyPeriods")}
            />
            {error && (
              <p id={`${ids}-periods-error`} className="text-sm text-destructive">
                {error}
              </p>
            )}
          </div>
          <Controller
            control={form.control}
            name="needsConsecutivePeriods"
            render={({ field }) => (
              <div className="flex items-center gap-2">
                <Checkbox
                  id={`${ids}-lab`}
                  checked={field.value === true}
                  onCheckedChange={(c) => field.onChange(c === true)}
                />
                <Label htmlFor={`${ids}-lab`} className="font-normal">
                  Needs consecutive periods (lab)
                </Label>
              </div>
            )}
          />
          {serverError && (
            <Alert variant="destructive">
              <AlertDescription>{serverError}</AlertDescription>
            </Alert>
          )}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onClose()}>
              Cancel
            </Button>
            <Button type="submit" disabled={isSaving}>
              {isSaving ? "Saving…" : "Save target"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
