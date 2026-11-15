// ============================================
// T028: CourseForm Component
// US1: Admin Manages Lookup Data
// ============================================

"use client";

import { useState, useTransition, useEffect, useCallback } from "react";
import type { z } from "zod";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2, AlertCircle } from "lucide-react";

import { Button } from "@/components/ui/button";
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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";

import {
  createCourse,
  updateCourse,
  manageCourseDisciplines,
  listProgramLevels,
  type CourseWithRelations,
} from "@/app/(dashboard)/dashboard/admin/academic/courses/actions";
import { type ProgramWithLevels } from "@/app/(dashboard)/dashboard/admin/academic/programs/actions";
import { type DisciplineWithPrograms } from "@/app/(dashboard)/dashboard/admin/academic/disciplines/actions";
import { courseFormSchema, type CourseFormInput } from "@/lib/validations/academic";

interface CourseFormProps {
  open: boolean;
  course: CourseWithRelations | null;
  programs: ProgramWithLevels[];
  disciplines: DisciplineWithPrograms[];
  onClose: (success?: boolean) => void;
}

export function CourseForm({
  open,
  course,
  programs,
  disciplines,
  onClose,
}: CourseFormProps) {
  const isEditing = !!course;
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [programLevels, setProgramLevels] = useState<
    { id: number; levelNumber: number; label: string }[]
  >([]);
  const [selectedDisciplineIds, setSelectedDisciplineIds] = useState<number[]>([]);

  const {
    register,
    handleSubmit,
    formState: { errors },
    reset,
    setValue,
    watch,
  } = useForm<z.input<typeof courseFormSchema>, unknown, CourseFormInput>({
    resolver: zodResolver(courseFormSchema),
    defaultValues: {
      name: "",
      code: "",
      programId: 0,
      programLevelId: 0,
      creditHours: undefined,
      isCompulsory: true,
      disciplineIds: [],
    },
  });

  const selectedProgramId = watch("programId");
  const selectedProgramLevelId = watch("programLevelId");
  const isCompulsory = watch("isCompulsory");

  // Load program levels when program changes; clear disciplines if program changed
  useEffect(() => {
    if (selectedProgramId && selectedProgramId > 0) {
      startTransition(async () => {
        const result = await listProgramLevels(Number(selectedProgramId));
        if (result.success) {
          setProgramLevels(result.data);
        }
      });

      // When program changes (not during initial edit load), clear discipline selection
      if (!isEditing || !course) {
        setSelectedDisciplineIds([]);
        setValue("disciplineIds", []);
      }
    } else {
      setProgramLevels([]);
      setSelectedDisciplineIds([]);
      setValue("disciplineIds", []);
    }
  }, [selectedProgramId]); // eslint-disable-line react-hooks/exhaustive-deps

  // Disciplines filtered by selected program
  const filteredDisciplines = disciplines.filter(
    (d) =>
      d.isActive &&
      d.programs.some((pd) => pd.program.id === Number(selectedProgramId))
  );

  // Populate form when editing
  useEffect(() => {
    if (course) {
      reset({
        name: course.name,
        code: course.code,
        programId: course.programId,
        programLevelId: course.programLevelId,
        creditHours: course.creditHours ?? undefined,
        isCompulsory: course.isCompulsory,
        disciplineIds: course.courseDisciplines.map((cd) => cd.discipline.id),
      });
      setSelectedDisciplineIds(
        course.courseDisciplines.map((cd) => cd.discipline.id)
      );
    } else {
      reset({
        name: "",
        code: "",
        programId: 0,
        programLevelId: 0,
        creditHours: undefined,
        isCompulsory: true,
        disciplineIds: [],
      });
      setSelectedDisciplineIds([]);
    }
    setError(null);
  }, [course, reset]);

  const toggleDiscipline = useCallback(
    (discId: number) => {
      setSelectedDisciplineIds((prev) => {
        const next = prev.includes(discId)
          ? prev.filter((id) => id !== discId)
          : [...prev, discId];
        setValue("disciplineIds", next);
        return next;
      });
    },
    [setValue]
  );

  const onSubmit = async (data: CourseFormInput) => {
    setError(null);

    if (selectedDisciplineIds.length === 0) {
      setError("At least one discipline must be selected");
      return;
    }

    startTransition(async () => {
      try {
        if (isEditing) {
          // Update course details
          const updateResult = await updateCourse({
            id: course.id,
            name: data.name,
            code: data.code.toUpperCase(),
            creditHours: data.creditHours ?? null,
            isCompulsory: data.isCompulsory,
          });

          if (!updateResult.success) {
            setError(updateResult.error);
            return;
          }

          // Update discipline links
          const linkResult = await manageCourseDisciplines({
            courseId: course.id,
            disciplineIds: selectedDisciplineIds,
          });

          if (!linkResult.success) {
            setError(linkResult.error);
            return;
          }
        } else {
          const result = await createCourse({
            name: data.name,
            code: data.code.toUpperCase(),
            programId: Number(data.programId),
            programLevelId: Number(data.programLevelId),
            creditHours: data.creditHours ?? null,
            isCompulsory: data.isCompulsory,
            disciplineIds: selectedDisciplineIds,
          });

          if (!result.success) {
            setError(result.error);
            return;
          }
        }

        onClose(true);
      } catch {
        setError("An unexpected error occurred");
      }
    });
  };

  const handleClose = () => {
    if (!isPending) {
      reset();
      setError(null);
      setSelectedDisciplineIds([]);
      onClose(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(isOpen) => !isOpen && handleClose()}>
      <DialogContent className="sm:max-w-[550px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{isEditing ? "Edit Course" : "Create New Course"}</DialogTitle>
          <DialogDescription>
            {isEditing
              ? "Update course details and discipline links."
              : "Fill in course details and select disciplines."}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          {error && (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="course-name">
                Name <span className="text-destructive">*</span>
              </Label>
              <Input
                id="course-name"
                placeholder="e.g., English-I"
                disabled={isPending}
                {...register("name")}
              />
              {errors.name && (
                <p className="text-sm text-destructive">{errors.name.message}</p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="course-code">
                Code <span className="text-destructive">*</span>
              </Label>
              <Input
                id="course-code"
                placeholder="e.g., ENG101"
                disabled={isPending}
                {...register("code")}
              />
              {errors.code && (
                <p className="text-sm text-destructive">{errors.code.message}</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="course-program">
                Program <span className="text-destructive">*</span>
              </Label>
              <Select
                value={String(selectedProgramId || "")}
                onValueChange={(value) => {
                  setValue("programId", Number(value));
                  setValue("programLevelId", 0);
                }}
                disabled={isPending || isEditing}
              >
                <SelectTrigger id="course-program">
                  <SelectValue placeholder="Select program" />
                </SelectTrigger>
                <SelectContent>
                  {programs
                    .filter((p) => p.isActive)
                    .map((p) => (
                      <SelectItem key={p.id} value={String(p.id)}>
                        {p.name} ({p.code})
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
              {errors.programId && (
                <p className="text-sm text-destructive">{errors.programId.message}</p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="course-level">
                Level <span className="text-destructive">*</span>
              </Label>
              <Select
                value={String(selectedProgramLevelId || "")}
                onValueChange={(value) => setValue("programLevelId", Number(value))}
                disabled={isPending || isEditing || programLevels.length === 0}
              >
                <SelectTrigger id="course-level">
                  <SelectValue placeholder="Select level" />
                </SelectTrigger>
                <SelectContent>
                  {programLevels.map((level) => (
                    <SelectItem key={level.id} value={String(level.id)}>
                      Level {level.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {errors.programLevelId && (
                <p className="text-sm text-destructive">{errors.programLevelId.message}</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="course-credits">Credit Hours</Label>
              <Input
                id="course-credits"
                type="number"
                min={1}
                max={12}
                disabled={isPending}
                {...register("creditHours")}
              />
              {errors.creditHours && (
                <p className="text-sm text-destructive">{errors.creditHours.message}</p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="course-compulsory">Compulsory</Label>
              <Select
                value={isCompulsory ? "true" : "false"}
                onValueChange={(value) => setValue("isCompulsory", value === "true")}
                disabled={isPending}
              >
                <SelectTrigger id="course-compulsory">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="true">Compulsory</SelectItem>
                  <SelectItem value="false">Elective</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-2">
            <Label>
              Disciplines <span className="text-destructive">*</span>
            </Label>
            <div className="flex flex-wrap gap-2 p-3 border rounded-md min-h-[44px]">
              {(!selectedProgramId || selectedProgramId === 0) ? (
                <p className="text-sm text-muted-foreground">
                  Select a program first to see available disciplines
                </p>
              ) : filteredDisciplines.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  No disciplines linked to the selected program
                </p>
              ) : (
                filteredDisciplines.map((disc) => (
                  <Badge
                    key={disc.id}
                    variant={selectedDisciplineIds.includes(disc.id) ? "default" : "outline"}
                    className="cursor-pointer"
                    onClick={() => toggleDiscipline(disc.id)}
                  >
                    {disc.code}
                  </Badge>
                ))
              )}
            </div>
            {selectedProgramId > 0 && filteredDisciplines.length > 0 && selectedDisciplineIds.length === 0 && (
              <p className="text-sm text-muted-foreground">
                Click to select at least one discipline
              </p>
            )}
            {errors.disciplineIds && (
              <p className="text-sm text-destructive">{errors.disciplineIds.message}</p>
            )}
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={handleClose} disabled={isPending}>
              Cancel
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  {isEditing ? "Saving..." : "Creating..."}
                </>
              ) : isEditing ? (
                "Save Changes"
              ) : (
                "Create Course"
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
