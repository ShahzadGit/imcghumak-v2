// ============================================
// T025: DisciplineForm Component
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
import { Alert, AlertDescription } from "@/components/ui/alert";

import {
  createDiscipline,
  updateDiscipline,
  type DisciplineWithPrograms,
} from "@/app/(dashboard)/dashboard/admin/academic/disciplines/actions";
import {
  disciplineFormSchema,
  type DisciplineFormInput,
} from "@/lib/validations/academic";

interface DisciplineFormProps {
  open: boolean;
  discipline: DisciplineWithPrograms | null;
  onClose: (success?: boolean) => void;
}

export function DisciplineForm({ open, discipline, onClose }: DisciplineFormProps) {
  const isEditing = !!discipline;
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors },
    reset,
  } = useForm<DisciplineFormInput>({
    resolver: zodResolver(disciplineFormSchema),
    defaultValues: { name: "", code: "" },
  });

  useEffect(() => {
    if (discipline) {
      reset({ name: discipline.name, code: discipline.code });
    } else {
      reset({ name: "", code: "" });
    }
    setError(null);
  }, [discipline, reset]);

  const onSubmit = async (data: DisciplineFormInput) => {
    setError(null);

    startTransition(async () => {
      try {
        if (isEditing) {
          const result = await updateDiscipline({
            id: discipline.id,
            name: data.name,
            code: data.code.toUpperCase(),
          });
          if (!result.success) {
            setError(result.error);
            return;
          }
        } else {
          const result = await createDiscipline({
            name: data.name,
            code: data.code.toUpperCase(),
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
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>
            {isEditing ? "Edit Discipline" : "Create New Discipline"}
          </DialogTitle>
          <DialogDescription>
            {isEditing
              ? "Update discipline details."
              : "Fill in the details to create a new discipline."}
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
            <Label htmlFor="disc-name">
              Name <span className="text-destructive">*</span>
            </Label>
            <Input
              id="disc-name"
              placeholder="e.g., Computer Science"
              disabled={isPending}
              aria-invalid={errors.name ? "true" : "false"}
              {...register("name")}
            />
            {errors.name && (
              <p className="text-sm text-destructive">{errors.name.message}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="disc-code">
              Code <span className="text-destructive">*</span>
            </Label>
            <Input
              id="disc-code"
              placeholder="e.g., CS"
              disabled={isPending}
              aria-invalid={errors.code ? "true" : "false"}
              {...register("code")}
            />
            {errors.code && (
              <p className="text-sm text-destructive">{errors.code.message}</p>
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
                "Create Discipline"
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
