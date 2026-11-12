// ============================================
// T029: CourseList Component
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
  listCourses,
  toggleCourseActive,
  type CourseWithRelations,
} from "@/app/(dashboard)/dashboard/admin/academic/courses/actions";
import { type ProgramWithLevels } from "@/app/(dashboard)/dashboard/admin/academic/programs/actions";
import { type DisciplineWithPrograms } from "@/app/(dashboard)/dashboard/admin/academic/disciplines/actions";
import { CourseForm } from "./CourseForm";

interface CourseListProps {
  initialData?: CourseWithRelations[];
  programs: ProgramWithLevels[];
  disciplines: DisciplineWithPrograms[];
}

export function CourseList({ initialData, programs, disciplines }: CourseListProps) {
  const [courses, setCourses] = useState<CourseWithRelations[]>(initialData ?? []);
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingCourse, setEditingCourse] = useState<CourseWithRelations | null>(null);

  const refreshData = useCallback(() => {
    startTransition(async () => {
      const result = await listCourses();
      if (result.success) {
        setCourses(result.data);
        setError(null);
      } else {
        setError(result.error);
      }
    });
  }, []);

  const handleToggleActive = useCallback(
    (id: number) => {
      startTransition(async () => {
        const result = await toggleCourseActive({ id });
        if (result.success) {
          refreshData();
        } else {
          setError(result.error);
        }
      });
    },
    [refreshData]
  );

  const handleEdit = useCallback((course: CourseWithRelations) => {
    setEditingCourse(course);
    setDialogOpen(true);
  }, []);

  const handleCreate = useCallback(() => {
    setEditingCourse(null);
    setDialogOpen(true);
  }, []);

  const handleDialogClose = useCallback(
    (success?: boolean) => {
      setDialogOpen(false);
      setEditingCourse(null);
      if (success) refreshData();
    },
    [refreshData]
  );

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Courses</h2>
          <p className="text-muted-foreground">
            Manage courses with discipline linking and compulsory/elective designation.
          </p>
        </div>
        <Button onClick={handleCreate} disabled={isPending}>
          <Plus className="mr-2 h-4 w-4" />
          Add Course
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
              <TableHead>Program</TableHead>
              <TableHead>Level</TableHead>
              <TableHead>Type</TableHead>
              <TableHead>Disciplines</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="w-[70px]">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {courses.length === 0 ? (
              <TableRow>
                <TableCell colSpan={8} className="text-center text-muted-foreground py-8">
                  No courses found. Create your first course to get started.
                </TableCell>
              </TableRow>
            ) : (
              courses.map((course) => (
                <TableRow key={course.id}>
                  <TableCell className="font-medium">{course.name}</TableCell>
                  <TableCell>{course.code}</TableCell>
                  <TableCell>{course.program.code}</TableCell>
                  <TableCell>{course.programLevel.label}</TableCell>
                  <TableCell>
                    <Badge variant={course.isCompulsory ? "default" : "outline"}>
                      {course.isCompulsory ? "Compulsory" : "Elective"}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-wrap gap-1">
                      {course.courseDisciplines.map((cd) => (
                        <Badge key={cd.id} variant="outline" className="text-xs">
                          {cd.discipline.code}
                        </Badge>
                      ))}
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge variant={course.isActive ? "default" : "secondary"}>
                      {course.isActive ? "Active" : "Inactive"}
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
                        <DropdownMenuItem onClick={() => handleEdit(course)}>
                          Edit
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          onClick={() => handleToggleActive(course.id)}
                          disabled={isPending}
                        >
                          {course.isActive ? "Deactivate" : "Activate"}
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

      <CourseForm
        open={dialogOpen}
        course={editingCourse}
        programs={programs}
        disciplines={disciplines}
        onClose={handleDialogClose}
      />
    </div>
  );
}
