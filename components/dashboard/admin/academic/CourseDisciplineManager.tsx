// ============================================
// T030: CourseDisciplineManager Component
// Multi-select discipline chips for a course
// US1: Admin Manages Lookup Data
// ============================================

"use client";

import { useState, useTransition, useCallback } from "react";
import { Loader2, AlertCircle } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";

import {
  manageCourseDisciplines,
} from "@/app/(dashboard)/dashboard/admin/academic/courses/actions";
import { type DisciplineWithPrograms } from "@/app/(dashboard)/dashboard/admin/academic/disciplines/actions";

interface CourseDisciplineManagerProps {
  courseId: number;
  currentDisciplineIds: number[];
  allDisciplines: DisciplineWithPrograms[];
  onSaved?: () => void;
}

export function CourseDisciplineManager({
  courseId,
  currentDisciplineIds,
  allDisciplines,
  onSaved,
}: CourseDisciplineManagerProps) {
  const [selectedIds, setSelectedIds] = useState<number[]>(currentDisciplineIds);
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [hasChanges, setHasChanges] = useState(false);

  const toggleDiscipline = useCallback((discId: number) => {
    setSelectedIds((prev) => {
      const next = prev.includes(discId)
        ? prev.filter((id) => id !== discId)
        : [...prev, discId];
      setHasChanges(true);
      return next;
    });
  }, []);

  const handleSave = useCallback(() => {
    if (selectedIds.length === 0) {
      setError("At least one discipline must be selected");
      return;
    }

    setError(null);
    startTransition(async () => {
      const result = await manageCourseDisciplines({
        courseId,
        disciplineIds: selectedIds,
      });

      if (result.success) {
        setHasChanges(false);
        onSaved?.();
      } else {
        setError(result.error);
      }
    });
  }, [courseId, selectedIds, onSaved]);

  return (
    <div className="space-y-3">
      {error && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <div className="flex flex-wrap gap-2">
        {allDisciplines
          .filter((d) => d.isActive)
          .map((disc) => (
            <Badge
              key={disc.id}
              variant={selectedIds.includes(disc.id) ? "default" : "outline"}
              className="cursor-pointer"
              onClick={() => toggleDiscipline(disc.id)}
            >
              {disc.code}
            </Badge>
          ))}
      </div>

      {hasChanges && (
        <Button size="sm" onClick={handleSave} disabled={isPending}>
          {isPending ? (
            <>
              <Loader2 className="mr-2 h-3 w-3 animate-spin" />
              Saving...
            </>
          ) : (
            "Save Changes"
          )}
        </Button>
      )}
    </div>
  );
}
