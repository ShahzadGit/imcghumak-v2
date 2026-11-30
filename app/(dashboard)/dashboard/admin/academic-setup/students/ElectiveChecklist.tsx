"use client";

// ============================================
// 004-academic-setup P1: elective checkboxes with a live min/max counter (FR-031, FR-033)
// ============================================

import { useId } from "react";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import type { ElectiveChoice } from "./actions";

interface ElectiveChecklistProps {
  electives: ElectiveChoice[];
  minElectives: number;
  maxElectives: number;
  value: number[];
  onChange: (ids: number[]) => void;
  error?: string;
}

export function ElectiveChecklist({ electives, minElectives, maxElectives, value, onChange, error }: ElectiveChecklistProps) {
  const ids = useId();
  if (maxElectives === 0 || electives.length === 0) {
    return <p className="text-sm text-muted-foreground">This discipline has no electives at this level.</p>;
  }
  const count = value.length;
  const valid = count >= minElectives && count <= maxElectives;
  const rule = minElectives === maxElectives ? `exactly ${minElectives}` : `${minElectives} to ${maxElectives}`;

  return (
    <fieldset className="space-y-2" aria-describedby={`${ids}-count`}>
      <legend className="text-sm font-medium">Electives</legend>
      <ul className="grid gap-1.5 sm:grid-cols-2">
        {electives.map((course) => {
          const id = `${ids}-${course.id}`;
          return (
            <li key={course.id} className="flex items-center gap-2">
              <Checkbox
                id={id}
                checked={value.includes(course.id)}
                onCheckedChange={(state) =>
                  onChange(state === true ? [...value, course.id] : value.filter((v) => v !== course.id))
                }
              />
              <Label htmlFor={id} className="font-normal">
                {course.name} <span className="text-muted-foreground">({course.code})</span>
              </Label>
            </li>
          );
        })}
      </ul>
      <p id={`${ids}-count`} aria-live="polite" className={valid ? "text-xs text-muted-foreground" : "text-xs text-destructive"}>
        {count} selected — choose {rule}.
      </p>
      {error && (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      )}
    </fieldset>
  );
}
