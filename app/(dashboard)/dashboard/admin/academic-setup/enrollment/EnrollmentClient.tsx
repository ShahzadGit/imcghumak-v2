"use client";

// ============================================
// T026 (004-academic-setup): Enrollment confirmation UI
// Filters → selectable applicant table (application picker when >1, FR-014) → confirm with
// per-student results (FR-015). Reverse (ADMIN) for unsectioned enrollments (FR-016).
// Inputs are checked with the same Zod schemas as the server (Art. VI 6.2).
// ============================================

import { useCallback, useEffect, useId, useMemo, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { confirmEnrollmentSchema, reverseEnrollmentSchema } from "@/lib/validations/enrollment";
import type { BulkResult } from "@/lib/academic-setup/types";
import {
  confirmEnrollment,
  listEnrollableApplicants,
  listRecentEnrollments,
  reverseEnrollment,
  type EnrollableApplicant,
  type EnrolledStudent,
  type EnrollmentFilterOptions,
} from "./actions";

const ALL = "all";

type Filters = { sessionId: string; programId: string; programLevelId: string; disciplineId: string; search: string };

interface EnrollmentClientProps {
  filters: EnrollmentFilterOptions;
  canConfirm: boolean;
  canReverse: boolean;
}

export function EnrollmentClient({ filters: options, canConfirm, canReverse }: EnrollmentClientProps) {
  const ids = useId();
  const defaultSession = options.sessions.find((s) => s.isActive) ?? options.sessions[0];
  const [filters, setFilters] = useState<Filters>({
    sessionId: defaultSession ? String(defaultSession.id) : ALL,
    programId: ALL,
    programLevelId: ALL,
    disciplineId: ALL,
    search: "",
  });
  const [applicants, setApplicants] = useState<EnrollableApplicant[]>([]);
  const [total, setTotal] = useState(0);
  const [enrolled, setEnrolled] = useState<EnrolledStudent[]>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [chosenApp, setChosenApp] = useState<Record<string, string>>({});
  const [skipInactive, setSkipInactive] = useState(false);
  const [result, setResult] = useState<BulkResult<string> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reverseTarget, setReverseTarget] = useState<EnrolledStudent | null>(null);
  const [reverseReason, setReverseReason] = useState("");
  const [reverseError, setReverseError] = useState<string | null>(null);
  const [isLoading, startLoading] = useTransition();
  const [isSaving, startSaving] = useTransition();

  const names = useMemo(() => new Map(applicants.map((a) => [a.studentId, a.fullName])), [applicants]);
  const levelOptions = options.levels.filter((l) => filters.programId === ALL || String(l.programId) === filters.programId);
  const programCode = useMemo(() => new Map(options.programs.map((p) => [p.id, p.code])), [options.programs]);

  const load = useCallback(
    (f: Filters) => {
      const toId = (v: string) => (v === ALL ? undefined : Number(v));
      startLoading(async () => {
        const [list, recent] = await Promise.all([
          listEnrollableApplicants({
            sessionId: toId(f.sessionId),
            programId: toId(f.programId),
            programLevelId: toId(f.programLevelId),
            disciplineId: toId(f.disciplineId),
            search: f.search || undefined,
            pageSize: 200,
          }),
          listRecentEnrollments({ sessionId: toId(f.sessionId) }),
        ]);
        if (!list.success) {
          setError(list.error);
          return;
        }
        setError(null);
        setApplicants(list.data.items);
        setTotal(list.data.total);
        setSelected(new Set());
        setChosenApp(
          Object.fromEntries(list.data.items.map((a) => [a.studentId, a.approvedApplications[0].applicationId]))
        );
        if (recent.success) setEnrolled(recent.data);
      });
    },
    []
  );

  useEffect(() => {
    load(filters);
    // initial load only; later loads come from the Apply button
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const allSelected = applicants.length > 0 && selected.size === applicants.length;

  function toggleAll(checked: boolean) {
    setSelected(checked ? new Set(applicants.map((a) => a.studentId)) : new Set());
  }

  function toggle(studentId: string, checked: boolean) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (checked) next.add(studentId);
      else next.delete(studentId);
      return next;
    });
  }

  function confirmSelected() {
    const items = [...selected].map((studentId) => ({ studentId, applicationId: chosenApp[studentId] }));
    const parsed = confirmEnrollmentSchema.safeParse({ items, skipInactiveCourses: skipInactive });
    if (!parsed.success) {
      setError(parsed.error.errors[0].message);
      return;
    }
    setError(null);
    startSaving(async () => {
      const res = await confirmEnrollment(parsed.data);
      if (!res.success) {
        setError(res.error);
        return;
      }
      setResult(res.data);
      load(filters);
    });
  }

  function submitReverse() {
    if (!reverseTarget) return;
    const parsed = reverseEnrollmentSchema.safeParse({ enrollmentId: reverseTarget.enrollmentId, reason: reverseReason });
    if (!parsed.success) {
      setReverseError(parsed.error.errors[0].message);
      return;
    }
    startSaving(async () => {
      const res = await reverseEnrollment(parsed.data);
      if (!res.success) {
        setReverseError(res.error);
        return;
      }
      setReverseTarget(null);
      setReverseReason("");
      setReverseError(null);
      load(filters);
    });
  }

  const setFilter = (key: keyof Filters) => (value: string) =>
    setFilters((prev) => ({ ...prev, [key]: value, ...(key === "programId" && { programLevelId: ALL }) }));

  return (
    <div className="space-y-6">
      {/* Filters */}
      <form
        className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6 items-end"
        onSubmit={(e) => {
          e.preventDefault();
          setResult(null);
          load(filters);
        }}
        aria-label="Filter approved applicants"
      >
        <FilterSelect
          id={`${ids}-session`}
          label="Session"
          value={filters.sessionId}
          onChange={setFilter("sessionId")}
          items={options.sessions.map((s) => ({ value: String(s.id), label: s.isActive ? `${s.name} (active)` : s.name }))}
        />
        <FilterSelect
          id={`${ids}-program`}
          label="Program"
          value={filters.programId}
          onChange={setFilter("programId")}
          items={options.programs.map((p) => ({ value: String(p.id), label: p.code }))}
        />
        <FilterSelect
          id={`${ids}-level`}
          label="Level"
          value={filters.programLevelId}
          onChange={setFilter("programLevelId")}
          items={levelOptions.map((l) => ({
            value: String(l.id),
            label: `${programCode.get(l.programId) ?? ""}-${l.label}`,
          }))}
        />
        <FilterSelect
          id={`${ids}-discipline`}
          label="Discipline"
          value={filters.disciplineId}
          onChange={setFilter("disciplineId")}
          items={options.disciplines.map((d) => ({ value: String(d.id), label: d.code }))}
        />
        <div className="space-y-1.5">
          <Label htmlFor={`${ids}-search`}>Name or CNIC</Label>
          <Input
            id={`${ids}-search`}
            value={filters.search}
            onChange={(e) => setFilters((prev) => ({ ...prev, search: e.target.value }))}
            placeholder="Search…"
          />
        </div>
        <Button type="submit" disabled={isLoading}>
          {isLoading ? "Loading…" : "Apply"}
        </Button>
      </form>

      {error && (
        <Alert variant="destructive" role="alert">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {/* Result summary (FR-015) */}
      <div aria-live="polite">
        {result && (
          <Alert>
            <AlertDescription className="space-y-1">
              <p className="font-medium">
                Enrolled {result.succeeded.length} student(s)
                {result.failed.length > 0 && `, ${result.failed.length} not enrolled`}.
              </p>
              {result.failed.length > 0 && (
                <ul className="list-disc pl-5 text-sm">
                  {result.failed.map((f) => (
                    <li key={f.key}>
                      {names.get(f.key) ?? f.key}: {f.error}
                    </li>
                  ))}
                </ul>
              )}
              {result.warnings.length > 0 && (
                <ul className="list-disc pl-5 text-sm text-muted-foreground">
                  {result.warnings.map((w, i) => (
                    <li key={`${w.key}-${i}`}>
                      {names.get(w.key) ?? "Student"}: {w.message}
                    </li>
                  ))}
                </ul>
              )}
            </AlertDescription>
          </Alert>
        )}
      </div>

      {/* Applicants */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-4 space-y-0">
          <CardTitle className="text-base">
            Approved, not yet enrolled <span className="text-muted-foreground font-normal">({total})</span>
          </CardTitle>
          {canConfirm && (
            <div className="flex flex-wrap items-center gap-4">
              <div className="flex items-center gap-2">
                <Checkbox
                  id={`${ids}-skip`}
                  checked={skipInactive}
                  onCheckedChange={(v) => setSkipInactive(v === true)}
                />
                <Label htmlFor={`${ids}-skip`} className="font-normal text-sm">
                  Enroll without courses no longer offered
                </Label>
              </div>
              <Button onClick={confirmSelected} disabled={isSaving || selected.size === 0}>
                {isSaving ? "Enrolling…" : `Confirm enrollment (${selected.size})`}
              </Button>
            </div>
          )}
        </CardHeader>
        <CardContent>
          {applicants.length === 0 ? (
            <p className="text-sm text-muted-foreground py-6 text-center">
              {isLoading ? "Loading…" : "No approved applicants waiting for enrollment."}
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  {canConfirm && (
                    <TableHead className="w-10">
                      <Checkbox
                        checked={allSelected}
                        onCheckedChange={(v) => toggleAll(v === true)}
                        aria-label="Select all applicants"
                      />
                    </TableHead>
                  )}
                  <TableHead>Student</TableHead>
                  <TableHead>CNIC</TableHead>
                  <TableHead>Application</TableHead>
                  <TableHead>Approved electives</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {applicants.map((a) => {
                  const app =
                    a.approvedApplications.find((x) => x.applicationId === chosenApp[a.studentId]) ??
                    a.approvedApplications[0];
                  return (
                    <TableRow key={a.studentId} data-state={selected.has(a.studentId) ? "selected" : undefined}>
                      {canConfirm && (
                        <TableCell>
                          <Checkbox
                            checked={selected.has(a.studentId)}
                            onCheckedChange={(v) => toggle(a.studentId, v === true)}
                            aria-label={`Select ${a.fullName}`}
                          />
                        </TableCell>
                      )}
                      <TableCell className="font-medium">{a.fullName}</TableCell>
                      <TableCell>{a.cnic ?? "—"}</TableCell>
                      <TableCell>
                        {a.approvedApplications.length > 1 ? (
                          <Select
                            value={chosenApp[a.studentId]}
                            onValueChange={(v) => setChosenApp((prev) => ({ ...prev, [a.studentId]: v }))}
                          >
                            <SelectTrigger className="h-8 w-56" aria-label={`Application to enroll ${a.fullName} from`}>
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {a.approvedApplications.map((x) => (
                                <SelectItem key={x.applicationId} value={x.applicationId}>
                                  {applicationLabel(x)}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        ) : (
                          applicationLabel(app)
                        )}
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-wrap gap-1">
                          {app.electives.length === 0 ? (
                            <span className="text-muted-foreground">—</span>
                          ) : (
                            app.electives.map((e) => (
                              <Badge key={e} variant="outline" className="font-normal">
                                {e}
                              </Badge>
                            ))
                          )}
                          {app.inactiveCourses.length > 0 && (
                            <Badge variant="destructive" className="font-normal">
                              No longer offered: {app.inactiveCourses.join(", ")}
                            </Badge>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Enrolled, not yet sectioned */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            Enrolled, not yet sectioned <span className="text-muted-foreground font-normal">({enrolled.length})</span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          {enrolled.length === 0 ? (
            <p className="text-sm text-muted-foreground py-4 text-center">No unsectioned enrollments.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Student</TableHead>
                  <TableHead>Session</TableHead>
                  <TableHead>Level</TableHead>
                  <TableHead>Discipline</TableHead>
                  {canReverse && <TableHead className="text-right">Action</TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {enrolled.map((e) => (
                  <TableRow key={e.enrollmentId}>
                    <TableCell className="font-medium">{e.fullName}</TableCell>
                    <TableCell>{e.session}</TableCell>
                    <TableCell>{e.programLevel}</TableCell>
                    <TableCell>{e.discipline}</TableCell>
                    {canReverse && (
                      <TableCell className="text-right">
                        {e.canReverse ? (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              setReverseTarget(e);
                              setReverseReason("");
                              setReverseError(null);
                            }}
                          >
                            Reverse
                          </Button>
                        ) : (
                          <span className="text-xs text-muted-foreground">Use withdrawal</span>
                        )}
                      </TableCell>
                    )}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Reverse dialog (ADMIN, FR-016) */}
      <AlertDialog open={reverseTarget !== null} onOpenChange={(open) => !open && setReverseTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Reverse enrollment</AlertDialogTitle>
            <AlertDialogDescription>
              Remove the enrollment of {reverseTarget?.fullName} for {reverseTarget?.session}? Their registered
              courses are removed and their status returns to Admitted.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="space-y-1.5">
            <Label htmlFor={`${ids}-reason`}>Reason (required)</Label>
            <Textarea
              id={`${ids}-reason`}
              value={reverseReason}
              onChange={(e) => setReverseReason(e.target.value)}
              aria-invalid={reverseError ? true : undefined}
              aria-describedby={reverseError ? `${ids}-reason-error` : undefined}
            />
            {reverseError && (
              <p id={`${ids}-reason-error`} role="alert" className="text-sm text-destructive">
                {reverseError}
              </p>
            )}
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault(); // keep open on validation errors
                submitReverse();
              }}
              disabled={isSaving}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Reverse
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function applicationLabel(app: EnrollableApplicant["approvedApplications"][number]) {
  return `${app.program.code}-${app.programLevel.label} ${app.discipline.code} · ${app.session.name}`;
}

function FilterSelect({
  id,
  label,
  value,
  onChange,
  items,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  items: { value: string; label: string }[];
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger id={id}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={ALL}>All</SelectItem>
          {items.map((item) => (
            <SelectItem key={item.value} value={item.value}>
              {item.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
