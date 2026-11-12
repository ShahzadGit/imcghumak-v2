// ============================================
// T021: ProgramList Component
// US1: Admin Manages Lookup Data
// ============================================

"use client";

import { useState, useTransition, useCallback } from "react";
import { Plus, MoreHorizontal, AlertCircle } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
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
import { Alert, AlertDescription } from "@/components/ui/alert";

import {
  listPrograms,
  toggleProgramActive,
  type ProgramWithLevels,
} from "@/app/(dashboard)/dashboard/admin/academic/programs/actions";
import { ProgramForm } from "./ProgramForm";

interface ProgramListProps {
  initialData?: ProgramWithLevels[];
}

export function ProgramList({ initialData }: ProgramListProps) {
  const [programs, setPrograms] = useState<ProgramWithLevels[]>(initialData ?? []);
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingProgram, setEditingProgram] = useState<ProgramWithLevels | null>(null);

  const refreshData = useCallback(() => {
    startTransition(async () => {
      const result = await listPrograms();
      if (result.success) {
        setPrograms(result.data);
        setError(null);
      } else {
        setError(result.error);
      }
    });
  }, []);

  const handleToggleActive = useCallback(
    (id: number) => {
      startTransition(async () => {
        const result = await toggleProgramActive({ id });
        if (result.success) {
          refreshData();
        } else {
          setError(result.error);
        }
      });
    },
    [refreshData]
  );

  const handleEdit = useCallback((program: ProgramWithLevels) => {
    setEditingProgram(program);
    setDialogOpen(true);
  }, []);

  const handleCreate = useCallback(() => {
    setEditingProgram(null);
    setDialogOpen(true);
  }, []);

  const handleDialogClose = useCallback(
    (success?: boolean) => {
      setDialogOpen(false);
      setEditingProgram(null);
      if (success) {
        refreshData();
      }
    },
    [refreshData]
  );

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Programs</h2>
          <p className="text-muted-foreground">
            Manage academic programs. Levels are auto-generated on creation.
          </p>
        </div>
        <Button onClick={handleCreate} disabled={isPending}>
          <Plus className="mr-2 h-4 w-4" />
          Add Program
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
              <TableHead>Type</TableHead>
              <TableHead>Duration</TableHead>
              <TableHead>Levels</TableHead>
              <TableHead>Max Apps</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="w-[70px]">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {programs.length === 0 ? (
              <TableRow>
                <TableCell colSpan={8} className="text-center text-muted-foreground py-8">
                  No programs found. Create your first program to get started.
                </TableCell>
              </TableRow>
            ) : (
              programs.map((program) => (
                <TableRow key={program.id}>
                  <TableCell className="font-medium">{program.name}</TableCell>
                  <TableCell>{program.code}</TableCell>
                  <TableCell>{program.academicType}</TableCell>
                  <TableCell>{program.durationYears} yr</TableCell>
                  <TableCell>{program._count.levels}</TableCell>
                  <TableCell>{program.maxApplicationsPerStudent}</TableCell>
                  <TableCell>
                    <Badge variant={program.isActive ? "default" : "secondary"}>
                      {program.isActive ? "Active" : "Inactive"}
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
                        <DropdownMenuItem onClick={() => handleEdit(program)}>
                          Edit
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          onClick={() => handleToggleActive(program.id)}
                          disabled={isPending}
                        >
                          {program.isActive ? "Deactivate" : "Activate"}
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

      <ProgramForm
        open={dialogOpen}
        program={editingProgram}
        onClose={handleDialogClose}
      />
    </div>
  );
}
