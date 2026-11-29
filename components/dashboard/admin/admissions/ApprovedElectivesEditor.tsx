"use client";

// ============================================
// 004-academic-setup T022: approved electives editor for the approve dialog (FR-017)
// Preselects the requested electives; limits choices to the discipline + level;
// live min/max counter. Server re-validates (Art. VI 6.2).
// ============================================

import { useEffect, useId, useState } from "react";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import {
  getApprovalElectiveOptions,
  type ApprovalElectiveOptions,
} from "@/app/(dashboard)/dashboard/admin/admissions/applications/actions";

export type ElectiveSelection = { courseIds: number[]; valid: boolean } | null;

interface ApprovedElectivesEditorProps {
  applicationId: string;
  /** null while loading, or when the discipline has no electives (approve unchanged) */
  onChange: (selection: ElectiveSelection) => void;
}

export function ApprovedElectivesEditor({ applicationId, onChange }: ApprovedElectivesEditorProps) {
  const groupId = useId();
  const [data, setData] = useState<ApprovalElectiveOptions | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<number[]>([]);

  useEffect(() => {
    let cancelled = false;
    setData(null);
    setError(null);
    onChange(null);
    getApprovalElectiveOptions(applicationId).then((res) => {
      if (cancelled) return;
      if (!res.success) {
        setError(res.error);
        return;
      }
      setData(res.data);
      const offered = new Set(res.data.options.map((o) => o.courseId));
      const initial = res.data.requestedIds.filter((id) => offered.has(id));
      setSelected(initial);
      if (res.data.maxElectives > 0) {
        onChange({ courseIds: initial, valid: isValid(initial.length, res.data) });
      }
    });
    return () => {
      cancelled = true;
    };
    // onChange is a stable setter from the parent
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [applicationId]);

  if (error) {
    return (
      <p className="text-sm text-destructive" role="alert">
        Could not load electives: {error}. The requested electives will be approved unchanged.
      </p>
    );
  }
  if (!data) {
    return <p className="text-sm text-muted-foreground">Loading electives…</p>;
  }
  if (data.maxElectives === 0 || data.options.length === 0) {
    return null;
  }

  const count = selected.length;
  const valid = isValid(count, data);
  const requested = new Set(data.requestedIds);

  function toggle(courseId: number, checked: boolean) {
    const next = checked ? [...selected, courseId] : selected.filter((id) => id !== courseId);
    setSelected(next);
    onChange({ courseIds: next, valid: isValid(next.length, data!) });
  }

  return (
    <fieldset className="space-y-2" aria-describedby={`${groupId}-count`}>
      <legend className="text-sm font-medium">Approved electives</legend>
      <ul className="space-y-1.5">
        {data.options.map((option) => {
          const id = `${groupId}-${option.courseId}`;
          return (
            <li key={option.courseId} className="flex items-center gap-2">
              <Checkbox
                id={id}
                checked={selected.includes(option.courseId)}
                onCheckedChange={(state) => toggle(option.courseId, state === true)}
              />
              <Label htmlFor={id} className="font-normal">
                {option.name} <span className="text-muted-foreground">({option.code})</span>
                {!requested.has(option.courseId) && selected.includes(option.courseId) && (
                  <span className="ml-1 text-xs text-muted-foreground">— added by approver</span>
                )}
              </Label>
            </li>
          );
        })}
      </ul>
      <p
        id={`${groupId}-count`}
        aria-live="polite"
        className={valid ? "text-xs text-muted-foreground" : "text-xs text-destructive"}
      >
        {count} selected — choose{" "}
        {data.minElectives === data.maxElectives
          ? `exactly ${data.minElectives}`
          : `${data.minElectives} to ${data.maxElectives}`}
        .
      </p>
    </fieldset>
  );
}

function isValid(count: number, data: ApprovalElectiveOptions) {
  return count >= data.minElectives && count <= data.maxElectives;
}
