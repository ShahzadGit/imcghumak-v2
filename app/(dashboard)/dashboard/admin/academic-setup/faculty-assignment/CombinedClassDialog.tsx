"use client";

// ============================================
// T056 (004-academic-setup P2): create or edit a combined class (US5; FR-043)
// Create: one course, two or more sections of the level that take it (disciplines may differ), one teacher.
// Edit: add or remove sections; one section left turns it back into a normal class.
// ============================================

import { useId, useMemo, useState, useTransition } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  createCombinedClassSchema,
  updateCombinedClassSchema,
  type CreateCombinedClassInput,
  type UpdateCombinedClassInput,
} from "@/lib/validations/assignment";
import { createCombinedClass, updateCombinedClass, type AssignmentGrid } from "./actions";
import { droppedNotice } from "@/lib/timetable/time";

export type CombinedDialogState =
  | { mode: "create" }
  | { mode: "edit"; classGroupId: number; courseId: number; sectionIds: number[] };

interface CombinedClassDialogProps {
  state: CombinedDialogState;
  grid: AssignmentGrid;
  sessionId: number;
  onClose: (message?: string) => void;
}

/** Sections of the level that take the course (a grid cell exists). */
function sectionsTaking(grid: AssignmentGrid, courseId: number) {
  return grid.sections.filter((s) => grid.cells[`${s.id}:${courseId}`]);
}

export function CombinedClassDialog({ state, grid, sessionId, onClose }: CombinedClassDialogProps) {
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-lg">
        {state.mode === "create" ? (
          <CreateForm grid={grid} sessionId={sessionId} onClose={onClose} />
        ) : (
          <EditForm state={state} grid={grid} onClose={onClose} />
        )}
      </DialogContent>
    </Dialog>
  );
}

function SectionChecklist({
  legend,
  sections,
  value,
  onChange,
  error,
}: {
  legend: string;
  sections: AssignmentGrid["sections"];
  value: number[];
  onChange: (next: number[]) => void;
  error?: string;
}) {
  const ids = useId();
  return (
    <fieldset className="space-y-2" aria-describedby={error ? `${ids}-error` : undefined}>
      <legend className="text-sm font-medium">{legend}</legend>
      {sections.length === 0 ? (
        <p className="text-sm text-muted-foreground">No section takes this course.</p>
      ) : (
        <ul className="grid gap-2 sm:grid-cols-2">
          {sections.map((s) => {
            const checked = value.includes(s.id);
            return (
              <li key={s.id} className="flex items-center gap-2">
                <Checkbox
                  id={`${ids}-${s.id}`}
                  checked={checked}
                  onCheckedChange={(c) => onChange(c === true ? [...value, s.id] : value.filter((v) => v !== s.id))}
                />
                <Label htmlFor={`${ids}-${s.id}`} className="font-normal">
                  {s.name} <span className="text-muted-foreground">({s.discipline})</span>
                </Label>
              </li>
            );
          })}
        </ul>
      )}
      {error && (
        <p id={`${ids}-error`} className="text-sm text-destructive">
          {error}
        </p>
      )}
    </fieldset>
  );
}

function CreateForm({ grid, sessionId, onClose }: { grid: AssignmentGrid; sessionId: number; onClose: (m?: string) => void }) {
  const ids = useId();
  const [serverError, setServerError] = useState<string | null>(null);
  const [isSaving, startSaving] = useTransition();
  const form = useForm<CreateCombinedClassInput>({
    resolver: zodResolver(createCombinedClassSchema),
    defaultValues: { sessionId, courseId: 0, sectionIds: [], facultyId: "", name: "" },
  });
  const courseId = Number(useWatch({ control: form.control, name: "courseId" }));
  const courses = useMemo(() => grid.courses.filter((c) => sectionsTaking(grid, c.id).length >= 2), [grid]);
  const sections = useMemo(() => (courseId ? sectionsTaking(grid, courseId) : []), [grid, courseId]);
  const errors = form.formState.errors;

  function onSubmit(data: CreateCombinedClassInput) {
    setServerError(null);
    startSaving(async () => {
      const res = await createCombinedClass({ ...data, name: data.name || undefined });
      if (!res.success) {
        setServerError(res.error);
        return;
      }
      const course = grid.courses.find((c) => c.id === Number(data.courseId));
      const warning = res.data.overWeeklyLimit ? " Warning: the teacher is now over the weekly limit." : "";
      onClose(
        `Combined ${course?.code ?? "class"} created for ${data.sectionIds.length} sections.${warning}${droppedNotice(res.data.droppedDraftEntries)}`
      );
    });
  }

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} noValidate className="space-y-4">
      <DialogHeader>
        <DialogTitle>New combined class</DialogTitle>
        <DialogDescription>
          One teacher teaches the course to the chosen sections together. Existing classes of those sections for this
          course are merged into it.
        </DialogDescription>
      </DialogHeader>

      <div className="space-y-1.5">
        <Label htmlFor={`${ids}-course`}>Course</Label>
        <Controller
          control={form.control}
          name="courseId"
          render={({ field }) => (
            <Select
              value={field.value ? String(field.value) : ""}
              onValueChange={(v) => {
                field.onChange(Number(v));
                form.setValue("sectionIds", []);
              }}
            >
              <SelectTrigger id={`${ids}-course`} aria-invalid={!!errors.courseId}>
                <SelectValue placeholder="Choose a course" />
              </SelectTrigger>
              <SelectContent>
                {courses.map((c) => (
                  <SelectItem key={c.id} value={String(c.id)}>
                    {c.code} — {c.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        />
        {errors.courseId && <p className="text-sm text-destructive">{errors.courseId.message}</p>}
      </div>

      {courseId > 0 && (
        <Controller
          control={form.control}
          name="sectionIds"
          render={({ field }) => (
            <SectionChecklist
              legend="Sections (at least 2)"
              sections={sections}
              value={(field.value ?? []).map(Number)}
              onChange={field.onChange}
              error={errors.sectionIds?.message ?? errors.sectionIds?.root?.message}
            />
          )}
        />
      )}

      <div className="space-y-1.5">
        <Label htmlFor={`${ids}-teacher`}>Teacher</Label>
        <Controller
          control={form.control}
          name="facultyId"
          render={({ field }) => (
            <Select value={field.value} onValueChange={field.onChange}>
              <SelectTrigger id={`${ids}-teacher`} aria-invalid={!!errors.facultyId}>
                <SelectValue placeholder="Choose a teacher" />
              </SelectTrigger>
              <SelectContent>
                {grid.faculty.map((f) => (
                  <SelectItem key={f.facultyId} value={f.facultyId}>
                    {f.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        />
        {errors.facultyId && <p className="text-sm text-destructive">{errors.facultyId.message}</p>}
      </div>

      <div className="space-y-1.5">
        <Label htmlFor={`${ids}-name`}>Name (optional)</Label>
        <Input id={`${ids}-name`} placeholder="e.g. Statistics (ICS-A + ICS-B)" {...form.register("name")} />
      </div>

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
          {isSaving ? "Saving…" : "Create combined class"}
        </Button>
      </DialogFooter>
    </form>
  );
}

function EditForm({
  state,
  grid,
  onClose,
}: {
  state: Extract<CombinedDialogState, { mode: "edit" }>;
  grid: AssignmentGrid;
  onClose: (m?: string) => void;
}) {
  const [serverError, setServerError] = useState<string | null>(null);
  const [isSaving, startSaving] = useTransition();
  const form = useForm<UpdateCombinedClassInput>({
    resolver: zodResolver(updateCombinedClassSchema),
    defaultValues: { classGroupId: state.classGroupId, sectionIds: state.sectionIds },
  });
  const course = grid.courses.find((c) => c.id === state.courseId);
  const sections = sectionsTaking(grid, state.courseId);
  const errors = form.formState.errors;

  function onSubmit(data: UpdateCombinedClassInput) {
    setServerError(null);
    startSaving(async () => {
      const res = await updateCombinedClass(data);
      if (!res.success) {
        setServerError(res.error);
        return;
      }
      onClose(
        (res.data.isCombined
          ? `Combined ${course?.code ?? "class"} now has ${data.sectionIds.length} sections.`
          : `${course?.code ?? "The class"} is a normal class again; removed sections keep their teacher.`) +
          droppedNotice(res.data.droppedDraftEntries)
      );
    });
  }

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} noValidate className="space-y-4">
      <DialogHeader>
        <DialogTitle>Edit combined {course?.code}</DialogTitle>
        <DialogDescription>
          Added sections get this class&apos;s teacher. Removed sections become normal classes and keep the teacher until
          you change it.
        </DialogDescription>
      </DialogHeader>
      <Controller
        control={form.control}
        name="sectionIds"
        render={({ field }) => (
          <SectionChecklist
            legend="Sections"
            sections={sections}
            value={(field.value ?? []).map(Number)}
            onChange={field.onChange}
            error={errors.sectionIds?.message ?? errors.sectionIds?.root?.message}
          />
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
          {isSaving ? "Saving…" : "Save sections"}
        </Button>
      </DialogFooter>
    </form>
  );
}
