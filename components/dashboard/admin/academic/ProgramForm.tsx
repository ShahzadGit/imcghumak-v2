// ============================================
// T020: ProgramForm Component
// US1: Admin Manages Lookup Data
// ============================================

"use client";

import { useState, useTransition, useEffect } from "react";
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

import {
  createProgram,
  updateProgram,
  type ProgramWithLevels,
} from "@/app/(dashboard)/dashboard/admin/academic/programs/actions";
import {
  programFormSchema,
  type ProgramFormInput,
  academicTypes,
} from "@/lib/validations/academic";

const academicTypeLabels: Record<string, string> = {
  ANNUAL: "Annual",
  SEMESTER: "Semester",
};

interface ProgramFormProps {
  open: boolean;
  program: ProgramWithLevels | null;
  onClose: (success?: boolean) => void;
}

export function ProgramForm({ open, program, onClose }: ProgramFormProps) {
  const isEditing = !!program;
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors },
    reset,
    setValue,
    watch,
  } = useForm<z.input<typeof programFormSchema>, unknown, ProgramFormInput>({
    resolver: zodResolver(programFormSchema),
    defaultValues: {
      name: "",
      code: "",
      academicType: "ANNUAL",
      durationYears: 2,
      totalLevels: 2,
      maxApplicationsPerStudent: 3,
    },
  });

  const selectedType = watch("academicType");

  useEffect(() => {
    if (program) {
      reset({
        name: program.name,
        code: program.code,
        academicType: program.academicType as "ANNUAL" | "SEMESTER",
        durationYears: program.durationYears,
        totalLevels: program.totalLevels,
        maxApplicationsPerStudent: program.maxApplicationsPerStudent,
      });
    } else {
      reset({
        name: "",
        code: "",
        academicType: "ANNUAL",
        durationYears: 2,
        totalLevels: 2,
        maxApplicationsPerStudent: 3,
      });
    }
    setError(null);
  }, [program, reset]);

  const onSubmit = async (data: ProgramFormInput) => {
    setError(null);

    startTransition(async () => {
      try {
        if (isEditing) {
          const result = await updateProgram({
            id: program.id,
            name: data.name,
            code: data.code.toUpperCase(),
            maxApplicationsPerStudent: data.maxApplicationsPerStudent,
          });

          if (!result.success) {
            setError(result.error);
            return;
          }
        } else {
          const result = await createProgram({
            name: data.name,
            code: data.code.toUpperCase(),
            academicType: data.academicType,
            durationYears: data.durationYears,
            totalLevels: data.totalLevels,
            maxApplicationsPerStudent: data.maxApplicationsPerStudent,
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
      onClose(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(isOpen) => !isOpen && handleClose()}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>{isEditing ? "Edit Program" : "Create New Program"}</DialogTitle>
          <DialogDescription>
            {isEditing
              ? "Update program details. Academic type, duration, and levels cannot be changed after creation."
              : "Fill in the details to create a new program. Program levels will be auto-generated."}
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
              <Label htmlFor="name">
                Name <span className="text-destructive">*</span>
              </Label>
              <Input
                id="name"
                placeholder="e.g., HSSC"
                disabled={isPending}
                aria-invalid={errors.name ? "true" : "false"}
                aria-describedby={errors.name ? "name-error" : undefined}
                {...register("name")}
              />
              {errors.name && (
                <p id="name-error" className="text-sm text-destructive">
                  {errors.name.message}
                </p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="code">
                Code <span className="text-destructive">*</span>
              </Label>
              <Input
                id="code"
                placeholder="e.g., HSSC"
                disabled={isPending}
                aria-invalid={errors.code ? "true" : "false"}
                aria-describedby={errors.code ? "code-error" : undefined}
                {...register("code")}
              />
              {errors.code && (
                <p id="code-error" className="text-sm text-destructive">
                  {errors.code.message}
                </p>
              )}
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="academicType">
              Academic Type <span className="text-destructive">*</span>
            </Label>
            <Select
              value={selectedType}
              onValueChange={(value) =>
                setValue("academicType", value as "ANNUAL" | "SEMESTER")
              }
              disabled={isPending || isEditing}
            >
              <SelectTrigger id="academicType">
                <SelectValue placeholder="Select type" />
              </SelectTrigger>
              <SelectContent>
                {academicTypes.map((type) => (
                  <SelectItem key={type} value={type}>
                    {academicTypeLabels[type]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {errors.academicType && (
              <p className="text-sm text-destructive">{errors.academicType.message}</p>
            )}
          </div>

          <div className="grid grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label htmlFor="durationYears">
                Duration (years) <span className="text-destructive">*</span>
              </Label>
              <Input
                id="durationYears"
                type="number"
                min={1}
                max={10}
                disabled={isPending || isEditing}
                aria-invalid={errors.durationYears ? "true" : "false"}
                {...register("durationYears")}
              />
              {errors.durationYears && (
                <p className="text-sm text-destructive">{errors.durationYears.message}</p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="totalLevels">
                Total Levels <span className="text-destructive">*</span>
              </Label>
              <Input
                id="totalLevels"
                type="number"
                min={1}
                max={20}
                disabled={isPending || isEditing}
                aria-invalid={errors.totalLevels ? "true" : "false"}
                {...register("totalLevels")}
              />
              {errors.totalLevels && (
                <p className="text-sm text-destructive">{errors.totalLevels.message}</p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="maxApplicationsPerStudent">Max Apps</Label>
              <Input
                id="maxApplicationsPerStudent"
                type="number"
                min={1}
                disabled={isPending}
                aria-invalid={errors.maxApplicationsPerStudent ? "true" : "false"}
                {...register("maxApplicationsPerStudent")}
              />
              {errors.maxApplicationsPerStudent && (
                <p className="text-sm text-destructive">
                  {errors.maxApplicationsPerStudent.message}
                </p>
              )}
            </div>
          </div>

          {isEditing && (
            <p className="text-sm text-muted-foreground">
              Academic type, duration, and total levels cannot be changed after creation.
            </p>
          )}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={handleClose}
              disabled={isPending}
            >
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
                "Create Program"
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
