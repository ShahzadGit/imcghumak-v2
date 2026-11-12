// ============================================
// T025: DisciplineList Component (with ProgramDiscipline linking)
// US1: Admin Manages Lookup Data
// ============================================

"use client";

import { useState, useTransition, useCallback, useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Plus, MoreHorizontal, AlertCircle, Link2, Loader2, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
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
  listDisciplines,
  toggleDisciplineActive,
  linkDiscipline,
  unlinkDiscipline,
  updateElectiveLimits,
  type DisciplineWithPrograms,
} from "@/app/(dashboard)/dashboard/admin/academic/disciplines/actions";
import { listPrograms, type ProgramWithLevels } from "@/app/(dashboard)/dashboard/admin/academic/programs/actions";
import { DisciplineForm } from "./DisciplineForm";
import { linkDisciplineSchema, type LinkDisciplineInput } from "@/lib/validations/academic";

interface DisciplineListProps {
  initialData?: DisciplineWithPrograms[];
}

export function DisciplineList({ initialData }: DisciplineListProps) {
  const [disciplines, setDisciplines] = useState<DisciplineWithPrograms[]>(initialData ?? []);
  const [programs, setPrograms] = useState<ProgramWithLevels[]>([]);
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [linkDialogOpen, setLinkDialogOpen] = useState(false);
  const [editingDiscipline, setEditingDiscipline] = useState<DisciplineWithPrograms | null>(null);
  const [linkingDisciplineId, setLinkingDisciplineId] = useState<number | null>(null);

  // Load programs for linking dialog
  useEffect(() => {
    startTransition(async () => {
      const result = await listPrograms();
      if (result.success) {
        setPrograms(result.data);
      }
    });
  }, []);

  const refreshData = useCallback(() => {
    startTransition(async () => {
      const result = await listDisciplines();
      if (result.success) {
        setDisciplines(result.data);
        setError(null);
      } else {
        setError(result.error);
      }
    });
  }, []);

  const handleToggleActive = useCallback(
    (id: number) => {
      startTransition(async () => {
        const result = await toggleDisciplineActive({ id });
        if (result.success) {
          refreshData();
        } else {
          setError(result.error);
        }
      });
    },
    [refreshData]
  );

  const handleUnlink = useCallback(
    (pdId: number) => {
      startTransition(async () => {
        const result = await unlinkDiscipline({ id: pdId });
        if (result.success) {
          refreshData();
        } else {
          setError(result.error);
        }
      });
    },
    [refreshData]
  );

  const handleEdit = useCallback((discipline: DisciplineWithPrograms) => {
    setEditingDiscipline(discipline);
    setDialogOpen(true);
  }, []);

  const handleCreate = useCallback(() => {
    setEditingDiscipline(null);
    setDialogOpen(true);
  }, []);

  const handleDialogClose = useCallback(
    (success?: boolean) => {
      setDialogOpen(false);
      setEditingDiscipline(null);
      if (success) refreshData();
    },
    [refreshData]
  );

  const handleOpenLink = useCallback((disciplineId: number) => {
    setLinkingDisciplineId(disciplineId);
    setLinkDialogOpen(true);
  }, []);

  const handleLinkClose = useCallback(
    (success?: boolean) => {
      setLinkDialogOpen(false);
      setLinkingDisciplineId(null);
      if (success) refreshData();
    },
    [refreshData]
  );

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Disciplines</h2>
          <p className="text-muted-foreground">
            Manage disciplines and link them to programs with elective limits.
          </p>
        </div>
        <Button onClick={handleCreate} disabled={isPending}>
          <Plus className="mr-2 h-4 w-4" />
          Add Discipline
        </Button>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Code</TableHead>
              <TableHead>Programs</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="w-[70px]">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {disciplines.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} className="text-center text-muted-foreground py-8">
                  No disciplines found. Create your first discipline to get started.
                </TableCell>
              </TableRow>
            ) : (
              disciplines.map((disc) => (
                <TableRow key={disc.id}>
                  <TableCell className="font-medium">{disc.name}</TableCell>
                  <TableCell>{disc.code}</TableCell>
                  <TableCell>
                    <div className="flex flex-wrap gap-1">
                      {disc.programs.map((pd) => (
                        <Badge key={pd.id} variant="outline" className="text-xs">
                          {pd.program.code}
                          {(pd.minElectives > 0 || pd.maxElectives > 0) && (
                            <span className="ml-1 text-muted-foreground">
                              ({pd.minElectives}-{pd.maxElectives})
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={() => handleUnlink(pd.id)}
                            className="ml-1 hover:text-destructive"
                            aria-label={`Unlink ${pd.program.code}`}
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </Badge>
                      ))}
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge variant={disc.isActive ? "default" : "secondary"}>
                      {disc.isActive ? "Active" : "Inactive"}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="sm" className="h-8 w-8 p-0">
                          <MoreHorizontal className="h-4 w-4" />
                          <span className="sr-only">Open menu</span>
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onClick={() => handleEdit(disc)}>
                          Edit
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => handleOpenLink(disc.id)}>
                          <Link2 className="mr-2 h-4 w-4" />
                          Link to Program
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          onClick={() => handleToggleActive(disc.id)}
                          disabled={isPending}
                        >
                          {disc.isActive ? "Deactivate" : "Activate"}
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      <DisciplineForm
        open={dialogOpen}
        discipline={editingDiscipline}
        onClose={handleDialogClose}
      />

      {linkingDisciplineId !== null && (
        <LinkDisciplineDialog
          open={linkDialogOpen}
          disciplineId={linkingDisciplineId}
          programs={programs}
          onClose={handleLinkClose}
        />
      )}
    </div>
  );
}

// ============================================
// Link Discipline to Program Dialog
// ============================================

function LinkDisciplineDialog({
  open,
  disciplineId,
  programs,
  onClose,
}: {
  open: boolean;
  disciplineId: number;
  programs: ProgramWithLevels[];
  onClose: (success?: boolean) => void;
}) {
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors },
    reset,
    setValue,
    watch,
  } = useForm<{ programId: string; minElectives: number; maxElectives: number }>({
    defaultValues: { programId: "", minElectives: 0, maxElectives: 0 },
  });

  const selectedProgramId = watch("programId");

  useEffect(() => {
    reset({ programId: "", minElectives: 0, maxElectives: 0 });
    setError(null);
  }, [open, reset]);

  const onSubmit = async (data: { programId: string; minElectives: number; maxElectives: number }) => {
    setError(null);

    if (!data.programId) {
      setError("Please select a program");
      return;
    }

    startTransition(async () => {
      try {
        const result = await linkDiscipline({
          programId: parseInt(data.programId),
          disciplineId,
          minElectives: Number(data.minElectives),
          maxElectives: Number(data.maxElectives),
        });

        if (!result.success) {
          setError(result.error);
          return;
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
          <DialogTitle>Link to Program</DialogTitle>
          <DialogDescription>
            Select a program and set elective limits for this discipline.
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
            <Label htmlFor="link-program">
              Program <span className="text-destructive">*</span>
            </Label>
            <Select
              value={selectedProgramId}
              onValueChange={(value) => setValue("programId", value)}
              disabled={isPending}
            >
              <SelectTrigger id="link-program">
                <SelectValue placeholder="Select a program" />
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

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="link-min">Min Electives</Label>
              <Input
                id="link-min"
                type="number"
                min={0}
                disabled={isPending}
                {...register("minElectives", { valueAsNumber: true })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="link-max">Max Electives</Label>
              <Input
                id="link-max"
                type="number"
                min={0}
                disabled={isPending}
                {...register("maxElectives", { valueAsNumber: true })}
              />
            </div>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={handleClose} disabled={isPending}>
              Cancel
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Linking...
                </>
              ) : (
                "Link"
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
