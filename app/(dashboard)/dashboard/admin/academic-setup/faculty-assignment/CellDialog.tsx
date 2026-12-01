"use client";

// ============================================
// T056 (004-academic-setup P2): one course-section — teacher picker (ADMIN), remove, history (FR-040–FR-042)
// For a combined class the teacher applies to every member section.
// ============================================

import { useEffect, useId, useState, useTransition } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AlertTriangle } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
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
import { assignTeacherSchema, type AssignTeacherInput } from "@/lib/validations/assignment";
import {
  assignTeacher,
  getAssignmentHistory,
  unassignTeacher,
  type AssignmentGrid,
  type AssignmentHistoryRow,
  type GridCell,
} from "./actions";
import { clashNotice } from "@/lib/timetable/time";
import type { AssignmentPermissions } from "./FacultyAssignmentClient";

export type CellTarget = {
  section: AssignmentGrid["sections"][number];
  course: AssignmentGrid["courses"][number];
  cell: GridCell;
};

interface CellDialogProps {
  target: CellTarget;
  sessionId: number;
  faculty: AssignmentGrid["faculty"];
  permissions: AssignmentPermissions;
  onClose: (message?: string) => void;
  onEditCombined: (classGroupId: number, sectionIds: number[]) => void;
}

const STATUS_LABEL = { ACTIVE: "Active", TRANSFERRED: "Transferred", INACTIVE: "Removed" } as const;
const dateFormat = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric" });

export function CellDialog({ target, sessionId, faculty, permissions, onClose, onEditCombined }: CellDialogProps) {
  const ids = useId();
  const { section, course, cell } = target;
  const [history, setHistory] = useState<AssignmentHistoryRow[] | null>(null);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const [isSaving, startSaving] = useTransition();

  const form = useForm<AssignTeacherInput>({
    resolver: zodResolver(assignTeacherSchema),
    defaultValues: {
      sessionId,
      courseId: course.id,
      sectionId: section.id,
      facultyId: cell.teacher && !cell.teacher.flagged ? cell.teacher.facultyId : "",
    },
  });

  useEffect(() => {
    let cancelled = false;
    getAssignmentHistory({ sessionId, courseId: course.id, sectionId: section.id }).then((res) => {
      if (cancelled) return;
      if (res.success) setHistory(res.data);
      else setHistoryError(res.error);
    });
    return () => {
      cancelled = true;
    };
  }, [sessionId, course.id, section.id]);

  const where = cell.isCombined ? `${course.code} for ${[section.name, ...cell.combinedWith].join(", ")}` : `${course.code} in ${section.name}`;

  function onSubmit(data: AssignTeacherInput) {
    setServerError(null);
    startSaving(async () => {
      const res = await assignTeacher(data);
      if (!res.success) {
        setServerError(res.error);
        return;
      }
      const name = faculty.find((f) => f.facultyId === data.facultyId)?.name ?? "The teacher";
      const warning = res.data.overWeeklyLimit ? ` Warning: ${name} is now over the weekly limit.` : "";
      onClose(`${name} now teaches ${where}.${warning}${clashNotice(res.data.newClashCount)}`);
    });
  }

  function remove() {
    if (!cell.classGroupId) return;
    setServerError(null);
    startSaving(async () => {
      const res = await unassignTeacher({ classGroupId: cell.classGroupId as number });
      if (!res.success) {
        setServerError(res.error);
        return;
      }
      onClose(`Teacher removed from ${where}.${clashNotice(res.data.newClashCount)}`);
    });
  }

  const facultyError = form.formState.errors.facultyId?.message;

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {course.code} · {section.name}
          </DialogTitle>
          <DialogDescription>
            {course.name}. {cell.studentCount} students.
            {cell.isCombined && ` Combined class with ${cell.combinedWith.join(", ")}; the teacher applies to all of them.`}
          </DialogDescription>
        </DialogHeader>

        {cell.teacher?.flagged && (
          <Alert variant="destructive">
            <AlertTriangle className="size-4" aria-hidden="true" />
            <AlertDescription>
              {cell.teacher.name}&apos;s account is deactivated. Choose a new teacher for this class.
            </AlertDescription>
          </Alert>
        )}

        {permissions.canEdit ? (
          <form id={`${ids}-form`} onSubmit={form.handleSubmit(onSubmit)} noValidate className="space-y-2">
            <Label htmlFor={`${ids}-teacher`}>Teacher</Label>
            <Controller
              control={form.control}
              name="facultyId"
              render={({ field }) => (
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger
                    id={`${ids}-teacher`}
                    aria-invalid={!!facultyError}
                    aria-describedby={facultyError ? `${ids}-teacher-error` : undefined}
                  >
                    <SelectValue placeholder="Choose a teacher" />
                  </SelectTrigger>
                  <SelectContent>
                    {faculty.map((f) => (
                      <SelectItem key={f.facultyId} value={f.facultyId}>
                        {f.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
            {facultyError && (
              <p id={`${ids}-teacher-error`} className="text-sm text-destructive">
                {facultyError}
              </p>
            )}
            {faculty.length === 0 && <p className="text-sm text-muted-foreground">There are no active teachers.</p>}
          </form>
        ) : (
          <p className="text-sm">
            Teacher: <span className="font-medium">{cell.teacher?.name ?? "none"}</span>
          </p>
        )}

        {serverError && (
          <Alert variant="destructive">
            <AlertDescription>{serverError}</AlertDescription>
          </Alert>
        )}

        <section aria-labelledby={`${ids}-history`} className="space-y-1">
          <h3 id={`${ids}-history`} className="text-sm font-medium">
            History
          </h3>
          {historyError ? (
            <p className="text-sm text-destructive">{historyError}</p>
          ) : history === null ? (
            <p className="text-sm text-muted-foreground">Loading…</p>
          ) : history.length === 0 ? (
            <p className="text-sm text-muted-foreground">No teacher has been assigned yet.</p>
          ) : (
            <ul className="max-h-40 space-y-1 overflow-y-auto text-sm">
              {history.map((h) => (
                <li key={h.id}>
                  <span className="font-medium">{h.teacher}</span> — {STATUS_LABEL[h.status]}, from{" "}
                  {dateFormat.format(new Date(h.assignedAt))}
                  {h.unassignedAt && ` to ${dateFormat.format(new Date(h.unassignedAt))}`}
                </li>
              ))}
            </ul>
          )}
        </section>

        <DialogFooter className="flex-wrap gap-2 sm:justify-between">
          <div className="flex gap-2">
            {permissions.canManageCombined && cell.isCombined && cell.classGroupId && (
              <Button
                type="button"
                variant="outline"
                onClick={() => onEditCombined(cell.classGroupId as number, cell.combinedSectionIds)}
              >
                Edit sections
              </Button>
            )}
            {permissions.canEdit && cell.teacher && (
              <Button type="button" variant="outline" onClick={remove} disabled={isSaving}>
                Remove teacher
              </Button>
            )}
          </div>
          <div className="flex gap-2">
            <Button type="button" variant="ghost" onClick={() => onClose()}>
              {permissions.canEdit ? "Cancel" : "Close"}
            </Button>
            {permissions.canEdit && (
              <Button type="submit" form={`${ids}-form`} disabled={isSaving || faculty.length === 0}>
                {isSaving ? "Saving…" : "Assign"}
              </Button>
            )}
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
