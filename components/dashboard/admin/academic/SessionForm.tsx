// ============================================
// T036: SessionForm Component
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
  createSession,
  updateSession,
  type SessionItem,
} from "@/app/(dashboard)/dashboard/admin/academic/sessions/actions";
import { sessionFormSchema, type SessionFormInput } from "@/lib/validations/academic";

interface SessionFormProps {
  open: boolean;
  session: SessionItem | null;
  onClose: (success?: boolean) => void;
}

function formatDateForInput(date: Date | string): string {
  const d = new Date(date);
  return d.toISOString().split("T")[0];
}

export function SessionForm({ open, session, onClose }: SessionFormProps) {
  const isEditing = !!session;
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors },
    reset,
    setValue,
    watch,
  } = useForm<z.input<typeof sessionFormSchema>, unknown, SessionFormInput>({
    resolver: zodResolver(sessionFormSchema),
    defaultValues: {
      name: "",
      startDate: new Date(),
      endDate: new Date(),
      isActive: false,
    },
  });

  const isActive = watch("isActive");

  useEffect(() => {
    if (session) {
      reset({
        name: session.name,
        startDate: new Date(session.startDate),
        endDate: new Date(session.endDate),
        isActive: session.isActive,
      });
    } else {
      reset({
        name: "",
        startDate: new Date(),
        endDate: new Date(),
        isActive: false,
      });
    }
    setError(null);
  }, [session, reset]);

  const onSubmit = async (data: SessionFormInput) => {
    setError(null);

    startTransition(async () => {
      try {
        if (isEditing) {
          const result = await updateSession({
            id: session.id,
            name: data.name,
            startDate: data.startDate,
            endDate: data.endDate,
            isActive: data.isActive,
          });
          if (!result.success) {
            setError(result.error);
            return;
          }
        } else {
          const result = await createSession({
            name: data.name,
            startDate: data.startDate,
            endDate: data.endDate,
            isActive: data.isActive,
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
            {isEditing ? "Edit Session" : "Create New Session"}
          </DialogTitle>
          <DialogDescription>
            {isEditing
              ? "Update academic session details."
              : "Fill in the details for a new academic session."}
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
            <Label htmlFor="session-name">
              Name <span className="text-destructive">*</span>
            </Label>
            <Input
              id="session-name"
              placeholder="e.g., 2026-2027"
              disabled={isPending}
              {...register("name")}
            />
            {errors.name && (
              <p className="text-sm text-destructive">{errors.name.message}</p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="session-start">
                Start Date <span className="text-destructive">*</span>
              </Label>
              <Input
                id="session-start"
                type="date"
                disabled={isPending}
                defaultValue={session ? formatDateForInput(session.startDate) : ""}
                {...register("startDate")}
              />
              {errors.startDate && (
                <p className="text-sm text-destructive">{errors.startDate.message}</p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="session-end">
                End Date <span className="text-destructive">*</span>
              </Label>
              <Input
                id="session-end"
                type="date"
                disabled={isPending}
                defaultValue={session ? formatDateForInput(session.endDate) : ""}
                {...register("endDate")}
              />
              {errors.endDate && (
                <p className="text-sm text-destructive">{errors.endDate.message}</p>
              )}
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="session-active">Status</Label>
            <Select
              value={isActive ? "true" : "false"}
              onValueChange={(value) => setValue("isActive", value === "true")}
              disabled={isPending}
            >
              <SelectTrigger id="session-active">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="false">Inactive</SelectItem>
                <SelectItem value="true">Active</SelectItem>
              </SelectContent>
            </Select>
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
                "Create Session"
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
