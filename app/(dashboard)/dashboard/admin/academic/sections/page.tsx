// ============================================
// T034: Sections Management Page
// US1: Admin Manages Lookup Data
// ============================================

"use client";

import { useState, useTransition, useCallback, useEffect } from "react";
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
  listSections,
  toggleSectionActive,
  type SectionWithRelations,
} from "./actions";
import {
  listPrograms,
  type ProgramWithLevels,
} from "../programs/actions";
import {
  listDisciplines,
  type DisciplineWithPrograms,
} from "../disciplines/actions";
import { SectionForm } from "@/components/dashboard/admin/academic/SectionForm";

export default function SectionsPage() {
  const [sections, setSections] = useState<SectionWithRelations[]>([]);
  const [programs, setPrograms] = useState<ProgramWithLevels[]>([]);
  const [disciplines, setDisciplines] = useState<DisciplineWithPrograms[]>([]);
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingSection, setEditingSection] = useState<SectionWithRelations | null>(null);

  const loadData = useCallback(() => {
    startTransition(async () => {
      const [sectionsResult, programsResult, disciplinesResult] = await Promise.all([
        listSections(),
        listPrograms(),
        listDisciplines(),
      ]);

      if (sectionsResult.success) setSections(sectionsResult.data);
      if (programsResult.success) setPrograms(programsResult.data);
      if (disciplinesResult.success) setDisciplines(disciplinesResult.data);

      if (!sectionsResult.success) setError(sectionsResult.error);
    });
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleToggleActive = useCallback(
    (id: number) => {
      startTransition(async () => {
        const result = await toggleSectionActive({ id });
        if (result.success) {
          loadData();
        } else {
          setError(result.error);
        }
      });
    },
    [loadData]
  );

  const handleEdit = useCallback((section: SectionWithRelations) => {
    setEditingSection(section);
    setDialogOpen(true);
  }, []);

  const handleCreate = useCallback(() => {
    setEditingSection(null);
    setDialogOpen(true);
  }, []);

  const handleDialogClose = useCallback(
    (success?: boolean) => {
      setDialogOpen(false);
      setEditingSection(null);
      if (success) loadData();
    },
    [loadData]
  );

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Sections</h2>
          <p className="text-muted-foreground">
            Manage sections within program levels and disciplines.
          </p>
        </div>
        <Button onClick={handleCreate} disabled={isPending}>
          <Plus className="mr-2 h-4 w-4" />
          Add Section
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
              <TableHead>Program</TableHead>
              <TableHead>Level</TableHead>
              <TableHead>Discipline</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="w-[70px]">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {sections.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="text-center text-muted-foreground py-8">
                  No sections found. Create your first section to get started.
                </TableCell>
              </TableRow>
            ) : (
              sections.map((section) => (
                <TableRow key={section.id}>
                  <TableCell className="font-medium">{section.name}</TableCell>
                  <TableCell>{section.programLevel.program.code}</TableCell>
                  <TableCell>{section.programLevel.label}</TableCell>
                  <TableCell>{section.discipline.code}</TableCell>
                  <TableCell>
                    <Badge variant={section.isActive ? "default" : "secondary"}>
                      {section.isActive ? "Active" : "Inactive"}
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
                        <DropdownMenuItem onClick={() => handleEdit(section)}>
                          Edit
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          onClick={() => handleToggleActive(section.id)}
                          disabled={isPending}
                        >
                          {section.isActive ? "Deactivate" : "Activate"}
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

      <SectionForm
        open={dialogOpen}
        section={editingSection}
        programs={programs}
        disciplines={disciplines}
        onClose={handleDialogClose}
      />
    </div>
  );
}
