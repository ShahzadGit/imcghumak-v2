"use client";

// ============================================
// T056 (004-academic-setup P2): teacher assignment screen (US5)
// Session + level picker, then the sections × courses grid, the load panel, the combined-class dialog,
// and (ADMIN) the load-limit settings. Results are announced through a polite live region.
// ============================================

import { useCallback, useId, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { assignmentGridQuerySchema } from "@/lib/validations/assignment";
import { getAssignmentGrid, type AssignmentGrid as GridData, type AssignmentOptions } from "./actions";
import { AssignmentGrid } from "./AssignmentGrid";
import { LoadPanel } from "./LoadPanel";
import { CombinedClassDialog, type CombinedDialogState } from "./CombinedClassDialog";
import { SettingsForm } from "./SettingsForm";

export type AssignmentPermissions = {
  canEdit: boolean;
  canManageCombined: boolean;
  canEditSettings: boolean;
  canEditTargets: boolean;
};

interface FacultyAssignmentClientProps {
  options: AssignmentOptions;
  permissions: AssignmentPermissions;
}

type GridKey = { sessionId: number; programLevelId: number };

export function FacultyAssignmentClient({ options, permissions }: FacultyAssignmentClientProps) {
  const ids = useId();
  const active = options.sessions.find((s) => s.isActive) ?? options.sessions[0];
  const [sessionId, setSessionId] = useState(active ? String(active.id) : "");
  const [programLevelId, setProgramLevelId] = useState("");
  const [key, setKey] = useState<GridKey | null>(null);
  const [grid, setGrid] = useState<GridData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState("");
  const [combined, setCombined] = useState<CombinedDialogState | null>(null);
  const [isLoading, startLoading] = useTransition();

  const load = useCallback((next: GridKey, message?: string) => {
    startLoading(async () => {
      const res = await getAssignmentGrid(next);
      if (!res.success) {
        setError(res.error);
        setGrid(null);
        return;
      }
      setError(null);
      setKey(next);
      setGrid(res.data);
      if (message) setStatus(message);
    });
  }, []);

  function submit(event: React.FormEvent) {
    event.preventDefault();
    const parsed = assignmentGridQuerySchema.safeParse({ sessionId, programLevelId });
    if (!parsed.success) {
      setError(parsed.error.errors[0].message);
      return;
    }
    setStatus("");
    load(parsed.data);
  }

  const refresh = useCallback(
    (message: string) => {
      // Clear first so the same message (e.g. two assignments in a row) is announced again
      setStatus("");
      if (key) load(key, message);
    },
    [key, load]
  );

  return (
    <div className="space-y-6">
      <form onSubmit={submit} className="flex flex-wrap items-end gap-4" aria-label="Choose a session and level">
        <div className="space-y-1.5">
          <Label htmlFor={`${ids}-session`}>Session</Label>
          <Select value={sessionId} onValueChange={setSessionId}>
            <SelectTrigger id={`${ids}-session`} className="w-44">
              <SelectValue placeholder="Session" />
            </SelectTrigger>
            <SelectContent>
              {options.sessions.map((s) => (
                <SelectItem key={s.id} value={String(s.id)}>
                  {s.name}
                  {s.isActive ? " (active)" : ""}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={`${ids}-level`}>Program level</Label>
          <Select value={programLevelId} onValueChange={setProgramLevelId}>
            <SelectTrigger id={`${ids}-level`} className="w-44">
              <SelectValue placeholder="Level" />
            </SelectTrigger>
            <SelectContent>
              {options.levels.map((l) => (
                <SelectItem key={l.id} value={String(l.id)}>
                  {l.programCode} {l.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <Button type="submit" disabled={isLoading}>
          {isLoading ? "Loading…" : "Show grid"}
        </Button>
      </form>

      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <p role="status" aria-live="polite" className="text-sm">
        {status}
      </p>

      {grid && key && (
        <>
          {permissions.canManageCombined && (
            <div>
              <Button type="button" variant="outline" onClick={() => setCombined({ mode: "create" })}>
                New combined class
              </Button>
            </div>
          )}
          {grid.sections.length === 0 || grid.courses.length === 0 ? (
            <p className="text-sm text-muted-foreground">This level has no active sections or courses yet.</p>
          ) : (
            <AssignmentGrid
              grid={grid}
              sessionId={key.sessionId}
              permissions={permissions}
              onChanged={refresh}
              onEditCombined={(classGroupId, courseId, sectionIds) =>
                setCombined({ mode: "edit", classGroupId, courseId, sectionIds })
              }
            />
          )}
          <div className="grid gap-6 lg:grid-cols-2">
            <LoadPanel load={grid.load} maxPerWeek={grid.settings.maxTeacherPeriodsPerWeek} />
            {permissions.canEditSettings && <SettingsForm settings={grid.settings} onSaved={refresh} />}
          </div>
          {combined && (
            <CombinedClassDialog
              state={combined}
              grid={grid}
              sessionId={key.sessionId}
              onClose={(message) => {
                setCombined(null);
                if (message) refresh(message);
              }}
            />
          )}
        </>
      )}
    </div>
  );
}
