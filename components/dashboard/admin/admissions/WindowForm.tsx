// ============================================
// T048: WindowForm Component
// US2: Admin Opens Admission Window
// Multi-discipline support for batch creation
// Dynamic discipline loading per program
// ============================================

"use client";

import { useState, useTransition, useEffect, useCallback } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2, AlertCircle } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Alert, AlertDescription } from "@/components/ui/alert";

import {
  createWindow,
  updateWindowDetails,
  getDisciplinesForProgram,
  type WindowListItem,
  type DisciplineOption,
} from "@/app/(dashboard)/dashboard/admin/admissions/windows/actions";
import {
  windowFormSchema,
  type WindowFormInput,
} from "@/lib/validations/admission-window";

// Types for dropdown data
type ProgramOption = { id: number; name: string; code: string };
type SessionOption = { id: number; name: string };

interface WindowFormProps {
  open: boolean;
  window: WindowListItem | null;
  programs: ProgramOption[];
  sessions: SessionOption[];
  onClose: (success?: boolean) => void;
}

function formatDateForInput(date: Date): string {
  const d = new Date(date);
  return d.toISOString().split("T")[0];
}

export function WindowForm({
  open,
  window: editWindow,
  programs,
  sessions,
  onClose,
}: WindowFormProps) {
  const isEditing = !!editWindow;
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  // Dynamic discipline loading
  const [disciplines, setDisciplines] = useState<DisciplineOption[]>([]);
  const [loadingDisciplines, setLoadingDisciplines] = useState(false);

  // Multi-discipline selection for create mode
  const [selectedDisciplineIds, setSelectedDisciplineIds] = useState<number[]>([]);
  const [disciplineError, setDisciplineError] = useState<string | null>(null);

  // Batch creation progress
  const [batchProgress, setBatchProgress] = useState<{
    total: number;
    completed: number;
    failed: string[];
  } | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors },
    reset,
    setValue,
    watch,
  } = useForm<WindowFormInput>({
    resolver: zodResolver(windowFormSchema),
    defaultValues: {
      programId: 0,
      disciplineId: 0,
      sessionId: 0,
      maxSeats: undefined,
      startDate: new Date(),
      endDate: new Date(),
    },
  });

  const selectedProgramId = watch("programId");

  // Fetch disciplines when program changes
  const fetchDisciplines = useCallback(async (programId: number) => {
    if (!programId || programId <= 0) {
      setDisciplines([]);
      return;
    }

    setLoadingDisciplines(true);
    const result = await getDisciplinesForProgram(programId);
    if (result.success) {
      setDisciplines(result.data);
    } else {
      setDisciplines([]);
    }
    setLoadingDisciplines(false);
  }, []);

  // When program selection changes (create mode), load disciplines and reset selection
  useEffect(() => {
    if (!isEditing && open && selectedProgramId > 0) {
      setSelectedDisciplineIds([]);
      setValue("disciplineId", 0);
      setDisciplineError(null);
      fetchDisciplines(selectedProgramId);
    }
  }, [selectedProgramId, isEditing, open, fetchDisciplines, setValue]);

  // Reset form when dialog opens/closes or editing target changes
  useEffect(() => {
    if (open) {
      setError(null);
      setDisciplineError(null);
      setBatchProgress(null);
      if (editWindow) {
        setValue("programId", editWindow.program.id);
        setValue("disciplineId", editWindow.discipline.id);
        setValue("sessionId", editWindow.session.id);
        setValue("maxSeats", editWindow.maxSeats ?? undefined);
        setValue("startDate", new Date(editWindow.startDate));
        setValue("endDate", new Date(editWindow.endDate));
        setSelectedDisciplineIds([]);
        // Load the discipline for display in edit mode
        setDisciplines([editWindow.discipline]);
      } else {
        reset({
          programId: 0,
          disciplineId: 0,
          sessionId: 0,
          maxSeats: undefined,
          startDate: new Date(),
          endDate: new Date(),
        });
        setSelectedDisciplineIds([]);
        setDisciplines([]);
      }
    }
  }, [open, editWindow, reset, setValue]);

  const toggleDiscipline = (id: number) => {
    setDisciplineError(null);
    setSelectedDisciplineIds((prev) => {
      const next = prev.includes(id) ? prev.filter((d) => d !== id) : [...prev, id];
      // Set a placeholder disciplineId so Zod validation passes in create mode
      setValue("disciplineId", next.length > 0 ? next[0] : 0, { shouldValidate: true });
      return next;
    });
  };

  const selectAllDisciplines = () => {
    const allIds = disciplines.map((d) => d.id);
    setSelectedDisciplineIds(allIds);
    setValue("disciplineId", allIds.length > 0 ? allIds[0] : 0, { shouldValidate: true });
    setDisciplineError(null);
  };

  const clearAllDisciplines = () => {
    setSelectedDisciplineIds([]);
    setValue("disciplineId", 0, { shouldValidate: true });
  };

  const onSubmit = (data: WindowFormInput) => {
    setError(null);
    setDisciplineError(null);

    if (isEditing) {
      startTransition(async () => {
        const result = await updateWindowDetails({
          id: editWindow!.id,
          maxSeats: data.maxSeats,
          startDate: data.startDate,
          endDate: data.endDate,
        });

        if (result.success) {
          onClose(true);
        } else {
          setError(result.error);
        }
      });
    } else {
      if (selectedDisciplineIds.length === 0) {
        setDisciplineError("Select at least one discipline");
        return;
      }

      startTransition(async () => {
        const total = selectedDisciplineIds.length;
        const failed: string[] = [];
        let completed = 0;

        setBatchProgress({ total, completed: 0, failed: [] });

        for (const discId of selectedDisciplineIds) {
          const result = await createWindow({
            ...data,
            disciplineId: discId,
          });

          completed++;
          if (!result.success) {
            const disc = disciplines.find((d) => d.id === discId);
            failed.push(`${disc?.name ?? `ID ${discId}`}: ${result.error}`);
          }
          setBatchProgress({ total, completed, failed: [...failed] });
        }

        if (failed.length === 0) {
          onClose(true);
        } else if (failed.length < total) {
          setError(
            `${total - failed.length} window(s) created. ${failed.length} failed:\n${failed.join("\n")}`
          );
          setBatchProgress(null);
        } else {
          setError(`All ${total} window(s) failed:\n${failed.join("\n")}`);
          setBatchProgress(null);
        }
      });
    }
  };

  return (
    <Dialog open={open} onOpenChange={() => onClose()}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>
            {isEditing ? "Edit Admission Window" : "Create Admission Window(s)"}
          </DialogTitle>
          <DialogDescription>
            {isEditing
              ? "Update window dates and seats. Only DRAFT windows can be edited."
              : "Select a program to see available disciplines. Pick one or more to batch-create windows."}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          {error && (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription className="whitespace-pre-line">{error}</AlertDescription>
            </Alert>
          )}

          {batchProgress && (
            <Alert>
              <Loader2 className="h-4 w-4 animate-spin" />
              <AlertDescription>
                Creating windows… {batchProgress.completed}/{batchProgress.total}
              </AlertDescription>
            </Alert>
          )}

          {/* Program Select */}
          <div className="space-y-2">
            <Label htmlFor="programId">Program</Label>
            <Select
              value={watch("programId")?.toString() || ""}
              onValueChange={(val) => setValue("programId", Number(val), { shouldValidate: true })}
              disabled={isEditing || isPending}
            >
              <SelectTrigger id="programId">
                <SelectValue placeholder="Select program" />
              </SelectTrigger>
              <SelectContent>
                {programs.map((p) => (
                  <SelectItem key={p.id} value={p.id.toString()}>
                    {p.name} ({p.code})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {errors.programId && (
              <p className="text-sm text-destructive">{errors.programId.message}</p>
            )}
          </div>

          {/* Discipline: Checkbox list (create) or Select (edit) */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label>{isEditing ? "Discipline" : "Discipline(s)"}</Label>
              {!isEditing && disciplines.length > 1 && (
                <div className="flex gap-2">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-auto px-2 py-0.5 text-xs"
                    onClick={selectAllDisciplines}
                    disabled={isPending || selectedDisciplineIds.length === disciplines.length}
                  >
                    Select All
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-auto px-2 py-0.5 text-xs"
                    onClick={clearAllDisciplines}
                    disabled={isPending || selectedDisciplineIds.length === 0}
                  >
                    Clear
                  </Button>
                </div>
              )}
            </div>
            {isEditing ? (
              <Select
                value={watch("disciplineId")?.toString() || ""}
                onValueChange={(val) =>
                  setValue("disciplineId", Number(val), { shouldValidate: true })
                }
                disabled
              >
                <SelectTrigger id="disciplineId">
                  <SelectValue placeholder="Select discipline" />
                </SelectTrigger>
                <SelectContent>
                  {disciplines.map((d) => (
                    <SelectItem key={d.id} value={d.id.toString()}>
                      {d.name} ({d.code})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            ) : (
              <div className="rounded-md border p-3 max-h-40 overflow-y-auto space-y-2">
                {selectedProgramId <= 0 ? (
                  <p className="text-sm text-muted-foreground">
                    Select a program first to see available disciplines.
                  </p>
                ) : loadingDisciplines ? (
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Loader2 className="h-3 w-3 animate-spin" />
                    Loading disciplines…
                  </div>
                ) : disciplines.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    No disciplines are linked to this program. Add them in Academic Management first.
                  </p>
                ) : (
                  disciplines.map((d) => (
                    <label
                      key={d.id}
                      className="flex items-center gap-2 cursor-pointer text-sm"
                    >
                      <Checkbox
                        checked={selectedDisciplineIds.includes(d.id)}
                        onCheckedChange={() => toggleDiscipline(d.id)}
                        disabled={isPending}
                      />
                      {d.name} ({d.code})
                    </label>
                  ))
                )}
              </div>
            )}
            {disciplineError && (
              <p className="text-sm text-destructive">{disciplineError}</p>
            )}
            {!isEditing && selectedDisciplineIds.length > 0 && (
              <p className="text-xs text-muted-foreground">
                {selectedDisciplineIds.length} discipline(s) selected —{" "}
                {selectedDisciplineIds.length} window(s) will be created
              </p>
            )}
          </div>

          {/* Session Select */}
          <div className="space-y-2">
            <Label htmlFor="sessionId">Academic Session</Label>
            <Select
              value={watch("sessionId")?.toString() || ""}
              onValueChange={(val) => setValue("sessionId", Number(val), { shouldValidate: true })}
              disabled={isEditing || isPending}
            >
              <SelectTrigger id="sessionId">
                <SelectValue placeholder="Select session" />
              </SelectTrigger>
              <SelectContent>
                {sessions.map((s) => (
                  <SelectItem key={s.id} value={s.id.toString()}>
                    {s.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {errors.sessionId && (
              <p className="text-sm text-destructive">{errors.sessionId.message}</p>
            )}
          </div>

          {/* Max Seats */}
          <div className="space-y-2">
            <Label htmlFor="maxSeats">Max Seats (optional)</Label>
            <Input
              id="maxSeats"
              type="number"
              min={1}
              placeholder="Leave empty for unlimited"
              {...register("maxSeats", { setValueAs: (v) => (v === "" ? undefined : Number(v)) })}
              disabled={isPending}
            />
            {errors.maxSeats && (
              <p className="text-sm text-destructive">{errors.maxSeats.message}</p>
            )}
          </div>

          {/* Start Date */}
          <div className="space-y-2">
            <Label htmlFor="startDate">Start Date</Label>
            <Input
              id="startDate"
              type="date"
              defaultValue={editWindow ? formatDateForInput(editWindow.startDate) : ""}
              {...register("startDate", { setValueAs: (v) => (v ? new Date(v) : undefined) })}
              disabled={isPending}
            />
            {errors.startDate && (
              <p className="text-sm text-destructive">{errors.startDate.message}</p>
            )}
          </div>

          {/* End Date */}
          <div className="space-y-2">
            <Label htmlFor="endDate">End Date</Label>
            <Input
              id="endDate"
              type="date"
              defaultValue={editWindow ? formatDateForInput(editWindow.endDate) : ""}
              {...register("endDate", { setValueAs: (v) => (v ? new Date(v) : undefined) })}
              disabled={isPending}
            />
            {errors.endDate && (
              <p className="text-sm text-destructive">{errors.endDate.message}</p>
            )}
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onClose()}
              disabled={isPending}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {isEditing
                ? "Update Window"
                : selectedDisciplineIds.length > 1
                  ? `Create ${selectedDisciplineIds.length} Windows`
                  : "Create Window"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
