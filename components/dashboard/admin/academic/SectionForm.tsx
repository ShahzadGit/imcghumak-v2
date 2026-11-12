// ============================================
// T033: SectionForm Component
// US1: Admin Manages Lookup Data
// ============================================

"use client";

import { useState, useTransition, useEffect } from "react";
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

import {
  createSection,
  updateSection,
  type SectionWithRelations,
} from "@/app/(dashboard)/dashboard/admin/academic/sections/actions";
import { listProgramLevels } from "@/app/(dashboard)/dashboard/admin/academic/courses/actions";
import { type ProgramWithLevels } from "@/app/(dashboard)/dashboard/admin/academic/programs/actions";
import { type DisciplineWithPrograms } from "@/app/(dashboard)/dashboard/admin/academic/disciplines/actions";
import { sectionFormSchema, type SectionFormInput } from "@/lib/validations/academic";

interface SectionFormProps {
  open: boolean;
  section: SectionWithRelations | null;
  programs: ProgramWithLevels[];
  disciplines: DisciplineWithPrograms[];
  onClose: (success?: boolean) => void;
}

export function SectionForm({
  open,
  section,
  programs,
  disciplines,
  onClose,
}: SectionFormProps) {
  const isEditing = !!section;
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [selectedProgramId, setSelectedProgramId] = useState<string>("");
  const [programLevels, setProgramLevels] = useState<
    { id: number; levelNumber: number; label: string }[]
  >([]);

  const {
    register,
    handleSubmit,
    formState: { errors },
    reset,
    setValue,
    watch,
  } = useForm<SectionFormInput>({
    resolver: zodResolver(sectionFormSchema),
    defaultValues: { programLevelId: 0, disciplineId: 0, name: "" },
  });

  const selectedLevelId = watch("programLevelId");
  const selectedDisciplineId = watch("disciplineId");

  // Load levels when program changes
  useEffect(() => {
    if (selectedProgramId) {
      startTransition(async () => {
        const result = await listProgramLevels(Number(selectedProgramId));
        if (result.success) {
          setProgramLevels(result.data);
        }
      });
    } else {
      setProgramLevels([]);
    }
  }, [selectedProgramId]);

  // Populate form for editing
  useEffect(() => {
    if (section) {
      setSelectedProgramId(String(section.programLevel.program.id));
      reset({
        programLevelId: section.programLevel.id,
        disciplineId: section.discipline.id,
        name: section.name,
      });
    } else {
      setSelectedProgramId("");
      reset({ programLevelId: 0, disciplineId: 0, name: "" });
    }
    setError(null);
  }, [section, reset]);

  const onSubmit = async (data: SectionFormInput) => {
    setError(null);

    startTransition(async () => {
      try {
        if (isEditing) {
          const result = await updateSection({
            id: section.id,
            name: data.name,
          });
          if (!result.success) {
            setError(result.error);
            return;
          }
        } else {
          const result = await createSection({
            programLevelId: Number(data.programLevelId),
            disciplineId: Number(data.disciplineId),
            name: data.name,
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
      setSelectedProgramId("");
      onClose(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(isOpen) => !isOpen && handleClose()}>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>{isEditing ? "Edit Section" : "Create New Section"}</DialogTitle>
          <DialogDescription>
            {isEditing
              ? "Update section name. Program level and discipline cannot be changed."
              : "Select a program level, discipline, and section name."}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          {error && (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          <div className="space-y-2">
            <Label htmlFor="sec-program">Program</Label>
            <Select
              value={selectedProgramId}
              onValueChange={(value) => {
                setSelectedProgramId(value);
                setValue("programLevelId", 0);
              }}
              disabled={isPending || isEditing}
            >
              <SelectTrigger id="sec-program">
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
          </div>

          <div className="space-y-2">
            <Label htmlFor="sec-level">
              Level <span className="text-destructive">*</span>
            </Label>
            <Select
              value={String(selectedLevelId || "")}
              onValueChange={(value) => setValue("programLevelId", Number(value))}
              disabled={isPending || isEditing || programLevels.length === 0}
            >
              <SelectTrigger id="sec-level">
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

          <div className="space-y-2">
            <Label htmlFor="sec-discipline">
              Discipline <span className="text-destructive">*</span>
            </Label>
            <Select
              value={String(selectedDisciplineId || "")}
              onValueChange={(value) => setValue("disciplineId", Number(value))}
              disabled={isPending || isEditing}
            >
              <SelectTrigger id="sec-discipline">
                <SelectValue placeholder="Select discipline" />
              </SelectTrigger>
              <SelectContent>
                {disciplines
                  .filter((d) => d.isActive)
                  .map((d) => (
                    <SelectItem key={d.id} value={String(d.id)}>
                      {d.name} ({d.code})
                    </SelectItem>
                  ))}
              </SelectContent>
            </Select>
            {errors.disciplineId && (
              <p className="text-sm text-destructive">{errors.disciplineId.message}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="sec-name">
              Section Name <span className="text-destructive">*</span>
            </Label>
            <Input
              id="sec-name"
              placeholder="e.g., A"
              disabled={isPending}
              {...register("name")}
            />
            {errors.name && (
              <p className="text-sm text-destructive">{errors.name.message}</p>
            )}
          </div>

          {isEditing && (
            <p className="text-sm text-muted-foreground">
              Program level and discipline cannot be changed after creation.
            </p>
          )}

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
                "Create Section"
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
