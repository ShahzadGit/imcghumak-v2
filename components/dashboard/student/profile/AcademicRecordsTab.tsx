// ============================================
// T045: AcademicRecordsTab Component
// US3A: Student Completes Profile
// ============================================

"use client";

import { useState, useTransition, useCallback, useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Plus, Pencil, Trash2, Loader2, AlertCircle } from "lucide-react";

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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";

import {
  addAcademicRecord,
  updateAcademicRecord,
  deleteAcademicRecord,
  type AcademicRecordItem,
} from "@/app/(dashboard)/dashboard/student/profile/actions";
import type { StudentProfile } from "@/app/(dashboard)/dashboard/student/profile/actions";
import {
  addAcademicRecordSchema,
  type AddAcademicRecordInput,
} from "@/lib/validations/student-profile";

interface AcademicRecordsTabProps {
  profile: StudentProfile;
  readOnly: boolean;
  onSaved: () => void;
}

export function AcademicRecordsTab({ profile, readOnly, onSaved }: AcademicRecordsTabProps) {
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState<AcademicRecordItem | null>(null);

  const handleAdd = useCallback(() => {
    setEditingRecord(null);
    setDialogOpen(true);
  }, []);

  const handleEdit = useCallback((record: AcademicRecordItem) => {
    setEditingRecord(record);
    setDialogOpen(true);
  }, []);

  const handleDelete = useCallback(
    (id: number) => {
      if (!confirm("Are you sure you want to delete this record?")) return;
      setError(null);
      startTransition(async () => {
        const result = await deleteAcademicRecord({ id });
        if (result.success) {
          onSaved();
        } else {
          setError(result.error);
        }
      });
    },
    [onSaved]
  );

  const handleDialogClose = useCallback(
    (success?: boolean) => {
      setDialogOpen(false);
      setEditingRecord(null);
      if (success) onSaved();
    },
    [onSaved]
  );

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle>Academic Records</CardTitle>
            <CardDescription>
              Add your previous academic qualifications. At least one record is required.
            </CardDescription>
          </div>
          {!readOnly && (
            <Button onClick={handleAdd} disabled={isPending} size="sm">
              <Plus className="mr-2 h-4 w-4" />
              Add Record
            </Button>
          )}
        </div>
      </CardHeader>
      <CardContent>
        {error && (
          <Alert variant="destructive" className="mb-4">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        <div className="rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Degree</TableHead>
                <TableHead>Board/University</TableHead>
                <TableHead>Year</TableHead>
                <TableHead>Roll No.</TableHead>
                <TableHead className="text-right">Total</TableHead>
                <TableHead className="text-right">Obtained</TableHead>
                <TableHead>Grade</TableHead>
                {!readOnly && <TableHead className="w-[80px]">Actions</TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {profile.academicRecords.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={readOnly ? 7 : 8}
                    className="text-center text-muted-foreground py-8"
                  >
                    No academic records added yet.
                  </TableCell>
                </TableRow>
              ) : (
                profile.academicRecords.map((record) => (
                  <TableRow key={record.id}>
                    <TableCell className="font-medium">{record.degreeName || "—"}</TableCell>
                    <TableCell>{record.boardName || "—"}</TableCell>
                    <TableCell>{record.passingYear || "—"}</TableCell>
                    <TableCell>{record.boardRollNo || "—"}</TableCell>
                    <TableCell className="text-right">{record.totalMarks ?? "—"}</TableCell>
                    <TableCell className="text-right">{record.marksObtained ?? "—"}</TableCell>
                    <TableCell>{record.grade || "—"}</TableCell>
                    {!readOnly && (
                      <TableCell>
                        <div className="flex gap-1">
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-8 w-8 p-0"
                            onClick={() => handleEdit(record)}
                            disabled={isPending}
                          >
                            <Pencil className="h-4 w-4" />
                            <span className="sr-only">Edit</span>
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-8 w-8 p-0 text-destructive hover:text-destructive"
                            onClick={() => handleDelete(record.id)}
                            disabled={isPending}
                          >
                            <Trash2 className="h-4 w-4" />
                            <span className="sr-only">Delete</span>
                          </Button>
                        </div>
                      </TableCell>
                    )}
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>

        <AcademicRecordDialog
          open={dialogOpen}
          record={editingRecord}
          onClose={handleDialogClose}
        />
      </CardContent>
    </Card>
  );
}

// ============================================
// Academic Record Add/Edit Dialog
// ============================================

// `??` (not `||`) so legitimate zero marks are preserved when editing
function toFormValues(record: AcademicRecordItem | null): Partial<AddAcademicRecordInput> {
  return {
    degreeName: record?.degreeName ?? "",
    boardName: record?.boardName ?? "",
    passingYear: record?.passingYear ?? undefined,
    boardRollNo: record?.boardRollNo ?? "",
    totalMarks: record?.totalMarks ?? undefined,
    marksObtained: record?.marksObtained ?? undefined,
    grade: record?.grade ?? "",
  };
}

interface AcademicRecordDialogProps {
  open: boolean;
  record: AcademicRecordItem | null;
  onClose: (success?: boolean) => void;
}

function AcademicRecordDialog({ open, record, onClose }: AcademicRecordDialogProps) {
  const isEditing = !!record;
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<AddAcademicRecordInput>({
    resolver: zodResolver(addAcademicRecordSchema),
    defaultValues: toFormValues(record),
  });

  // The dialog stays mounted, so defaultValues only apply on first render.
  // Re-populate the form each time it opens: saved values for Edit, blank for Add.
  useEffect(() => {
    if (open) {
      reset(toFormValues(record));
      setError(null);
    }
  }, [open, record, reset]);

  const handleOpenChange = (isOpen: boolean) => {
    if (!isOpen) {
      onClose();
      reset();
      setError(null);
    }
  };

  const onSubmit = (data: AddAcademicRecordInput) => {
    setError(null);
    startTransition(async () => {
      let result;
      if (isEditing && record) {
        result = await updateAcademicRecord({ ...data, id: record.id });
      } else {
        result = await addAcademicRecord(data);
      }
      if (result.success) {
        reset();
        onClose(true);
      } else {
        setError(result.error);
      }
    });
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>{isEditing ? "Edit" : "Add"} Academic Record</DialogTitle>
          <DialogDescription>
            Enter your academic qualification details.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          {error && (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="degreeName">Degree Name *</Label>
              <Input
                id="degreeName"
                {...register("degreeName")}
                placeholder="e.g., Matric, HSSC, ADP"
                disabled={isPending}
              />
              {errors.degreeName && (
                <p className="text-sm text-destructive">{errors.degreeName.message}</p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="boardName">Board/University *</Label>
              <Input
                id="boardName"
                {...register("boardName")}
                placeholder="e.g., FBISE, BISE Rawalpindi"
                disabled={isPending}
              />
              {errors.boardName && (
                <p className="text-sm text-destructive">{errors.boardName.message}</p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="passingYear">Passing Year *</Label>
              <Input
                id="passingYear"
                type="number"
                {...register("passingYear")}
                placeholder="2024"
                disabled={isPending}
              />
              {errors.passingYear && (
                <p className="text-sm text-destructive">{errors.passingYear.message}</p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="boardRollNo">Board Roll No.</Label>
              <Input
                id="boardRollNo"
                {...register("boardRollNo")}
                disabled={isPending}
              />
              {errors.boardRollNo && (
                <p className="text-sm text-destructive">{errors.boardRollNo.message}</p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="totalMarks">Total Marks *</Label>
              <Input
                id="totalMarks"
                type="number"
                {...register("totalMarks")}
                placeholder="1100"
                disabled={isPending}
              />
              {errors.totalMarks && (
                <p className="text-sm text-destructive">{errors.totalMarks.message}</p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="marksObtained">Marks Obtained *</Label>
              <Input
                id="marksObtained"
                type="number"
                {...register("marksObtained")}
                placeholder="950"
                disabled={isPending}
              />
              {errors.marksObtained && (
                <p className="text-sm text-destructive">{errors.marksObtained.message}</p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="grade">Grade</Label>
              <Input
                id="grade"
                {...register("grade")}
                placeholder="A+, A, B"
                disabled={isPending}
              />
              {errors.grade && (
                <p className="text-sm text-destructive">{errors.grade.message}</p>
              )}
            </div>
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
              {isEditing ? "Update" : "Add"} Record
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
