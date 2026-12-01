"use client";

// ============================================
// T040 (004-academic-setup P1): sectioning board (US2; FR-021–FR-024, FR-023a)
// Unsectioned students grouped by elective combination → assign (whole group, first N, or picked)
// to an existing or new section with a preview → move, pending list, lock.
// Keyboard-operable (checkboxes, selects, buttons; no drag and drop); results announced via aria-live.
// Inputs are checked with the same Zod schemas as the server (Art. VI 6.2).
// ============================================

import { useCallback, useId, useMemo, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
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
import { markPendingSchema, moveStudentsSchema, sectionAssignmentSchema } from "@/lib/validations/sectioning";
import { IntakePicker, type IntakeKey } from "../IntakePicker";
import { ChangeElectivesDialog } from "../students/ChangeElectivesDialog";
import { ChangeDisciplineDialog } from "../students/ChangeDisciplineDialog";
import { clashNotice } from "@/lib/timetable/time";
import {
  applySectionAssignment,
  getSectioningBoard,
  lockIntake,
  markPending,
  moveStudents,
  previewSectionAssignment,
  resolvePending,
  unlockIntake,
  type BoardStudent,
  type IntakeOptions,
  type SectioningBoard as Board,
} from "./actions";

type Mode = "COMBINATION" | "FIRST_N" | "PICK";
type Preview = { sectionName: string; enrollmentIds: string[]; resultingCount: number };

/** Radix Select items cannot use "" (the no-electives combination) */
const NONE = "__none__";
const comboLabel = (key: string) => (key ? key.split("+").join(" + ") : "No electives");
const pct = (p: number | null) => (p === null ? "—" : `${p.toFixed(1)}%`);

interface SectioningBoardProps {
  options: IntakeOptions;
  canLock: boolean;
  canManagePending: boolean;
}

export function SectioningBoard({ options, canLock, canManagePending }: SectioningBoardProps) {
  const ids = useId();
  const [intake, setIntake] = useState<IntakeKey | null>(null);
  const [board, setBoard] = useState<Board | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [status, setStatus] = useState<string>("");
  const [error, setError] = useState<string | null>(null);
  const [isLoading, startLoading] = useTransition();
  const [isSaving, startSaving] = useTransition();

  // Assignment form
  const [mode, setMode] = useState<Mode>("COMBINATION");
  const [combinationKey, setCombinationKey] = useState<string>("");
  const [n, setN] = useState("10");
  const [order, setOrder] = useState<"MERIT" | "ALPHABETICAL">("MERIT");
  const [targetKind, setTargetKind] = useState<"new" | "existing">("new");
  const [targetSectionId, setTargetSectionId] = useState("");
  const [newName, setNewName] = useState("");
  const [preview, setPreview] = useState<Preview | null>(null);

  // Other controls
  const [moveTo, setMoveTo] = useState("");
  const [pendingReason, setPendingReason] = useState("");
  const [confirmLock, setConfirmLock] = useState(false);
  const [electivesFor, setElectivesFor] = useState<string | null>(null);
  const [disciplineFor, setDisciplineFor] = useState<string | null>(null);

  const names = useMemo(() => {
    const map = new Map<string, string>();
    board?.unsectioned.forEach((g) => g.students.forEach((s) => map.set(s.enrollmentId, s.fullName)));
    board?.sections.forEach((sec) => sec.students.forEach((s) => map.set(s.enrollmentId, s.fullName)));
    board?.pending.forEach((p) => map.set(p.enrollmentId, p.fullName));
    return map;
  }, [board]);

  const sectionedIds = useMemo(
    () => new Set(board?.sections.flatMap((s) => s.students.map((st) => st.enrollmentId)) ?? []),
    [board]
  );
  const unsectionedIds = useMemo(
    () => new Set(board?.unsectioned.flatMap((g) => g.students.map((st) => st.enrollmentId)) ?? []),
    [board]
  );
  // Pending rows use "pending:<id>" keys, so each list filters to its own ids
  const selectedUnsectioned = [...selected].filter((id) => unsectionedIds.has(id));
  const selectedSectioned = [...selected].filter((id) => sectionedIds.has(id));

  const reload = useCallback((key: IntakeKey, message?: string) => {
    startLoading(async () => {
      const res = await getSectioningBoard(key);
      if (!res.success) {
        setError(res.error);
        return;
      }
      setError(null);
      setBoard(res.data);
      setSelected(new Set());
      setPreview(null);
      setCombinationKey((prev) =>
        res.data.unsectioned.some((g) => g.key === prev) ? prev : (res.data.unsectioned[0]?.key ?? "")
      );
      if (message) setStatus(message);
    });
  }, []);

  function load(key: IntakeKey) {
    setIntake(key);
    setStatus("");
    reload(key);
  }

  function toggle(id: string, checked: boolean) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (checked) next.add(id);
      else next.delete(id);
      return next;
    });
    setPreview(null);
  }

  function assignmentInput() {
    if (!intake) return null;
    const selection =
      mode === "PICK"
        ? { mode, enrollmentIds: selectedUnsectioned }
        : mode === "FIRST_N"
          ? { mode, combinationKey, n, order }
          : { mode, combinationKey };
    const target = targetKind === "new" ? { newSectionName: newName } : { sectionId: targetSectionId };
    const parsed = sectionAssignmentSchema.safeParse({ intake, selection, target });
    if (!parsed.success) {
      setError(parsed.error.errors[0].message);
      return null;
    }
    return parsed.data;
  }

  function runPreview() {
    const input = assignmentInput();
    if (!input) return;
    startSaving(async () => {
      const res = await previewSectionAssignment(input);
      if (!res.success) {
        setError(res.error);
        setPreview(null);
        return;
      }
      setError(null);
      setPreview(res.data);
    });
  }

  function apply() {
    const input = assignmentInput();
    if (!input || !intake) return;
    startSaving(async () => {
      const res = await applySectionAssignment(input);
      if (!res.success) {
        setError(res.error);
        return;
      }
      setNewName("");
      reload(intake, `${res.data.assigned} student(s) assigned to ${preview?.sectionName ?? "the section"}.`);
    });
  }

  function move() {
    if (!intake) return;
    const parsed = moveStudentsSchema.safeParse({ enrollmentIds: selectedSectioned, toSectionId: moveTo });
    if (!parsed.success) {
      setError(parsed.error.errors[0].message);
      return;
    }
    startSaving(async () => {
      const res = await moveStudents(parsed.data);
      if (!res.success) {
        setError(res.error);
        return;
      }
      reload(intake, `${res.data.moved} student(s) moved. Roll numbers are unchanged.`);
    });
  }

  function markSelectedPending() {
    if (!intake) return;
    const parsed = markPendingSchema.safeParse({
      enrollmentIds: selectedUnsectioned,
      kind: "SECTION",
      reason: pendingReason,
    });
    if (!parsed.success) {
      setError(parsed.error.errors[0].message);
      return;
    }
    startSaving(async () => {
      const res = await markPending(parsed.data);
      if (!res.success) {
        setError(res.error);
        return;
      }
      setPendingReason("");
      const failed = res.data.failed.map((f) => `${names.get(f.key) ?? f.key}: ${f.error}`);
      reload(
        intake,
        `${res.data.succeeded.length} student(s) marked pending.${failed.length ? ` Not marked — ${failed.join("; ")}` : ""}`
      );
    });
  }

  function resolveSelected(pendingIds: number[]) {
    if (!intake || pendingIds.length === 0) return;
    startSaving(async () => {
      const res = await resolvePending({ pendingIds });
      if (!res.success) {
        setError(res.error);
        return;
      }
      reload(intake, `${res.data.resolved} pending item(s) resolved; the students are back in the unsectioned list.`);
    });
  }

  function toggleLock() {
    if (!intake || !board) return;
    startSaving(async () => {
      const res = board.lock ? await unlockIntake(intake) : await lockIntake(intake);
      setConfirmLock(false);
      if (!res.success) {
        setError(res.error);
        return;
      }
      reload(intake, board.lock ? "Sectioning unlocked." : "Sectioning locked. Roll numbers can now be generated.");
    });
  }

  const totalUnsectioned = board?.unsectioned.reduce((sum, g) => sum + g.students.length, 0) ?? 0;
  const pendingSelected = board?.pending.filter((p) => selected.has(`pending:${p.id}`)).map((p) => p.id) ?? [];

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Intake</CardTitle>
        </CardHeader>
        <CardContent>
          <IntakePicker options={options} loading={isLoading} onLoad={load} />
        </CardContent>
      </Card>

      <p aria-live="polite" role="status" className="text-sm">
        {status}
      </p>
      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {board && (
        <>
          <div className="flex flex-wrap items-center gap-3">
            {board.lock ? (
              <Badge variant="secondary">
                Locked {new Date(board.lock.lockedAt).toLocaleDateString()}
                {board.lock.lockedBy ? ` by ${board.lock.lockedBy}` : ""}
                {board.lock.firstRunAt ? " · numbered" : ""}
              </Badge>
            ) : (
              <Badge variant="outline">Not locked</Badge>
            )}
            {canLock && !(board.lock?.firstRunAt) && (
              <Button variant="outline" size="sm" onClick={() => setConfirmLock(true)} disabled={isSaving}>
                {board.lock ? "Unlock sectioning" : "Lock sectioning"}
              </Button>
            )}
            <span className="text-sm text-muted-foreground">
              Locking fixes who is numbered in the first roll-number run. You can still move students and add late or
              pending students afterwards.
            </span>
          </div>

          <Tabs defaultValue="unsectioned">
            <TabsList>
              <TabsTrigger value="unsectioned">Unsectioned ({totalUnsectioned})</TabsTrigger>
              <TabsTrigger value="sections">Sections ({board.sections.length})</TabsTrigger>
              <TabsTrigger value="pending">Pending ({board.pending.length})</TabsTrigger>
            </TabsList>

            {/* ---------------- Unsectioned ---------------- */}
            <TabsContent value="unsectioned" className="space-y-4">
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Assign to a section</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <fieldset className="flex flex-wrap gap-4">
                    <legend className="mb-1 text-sm font-medium">Students</legend>
                    {(
                      [
                        ["COMBINATION", "Whole combination"],
                        ["FIRST_N", "First N of a combination"],
                        ["PICK", `Selected students (${selectedUnsectioned.length})`],
                      ] as const
                    ).map(([value, label]) => (
                      <label key={value} className="flex items-center gap-2 text-sm">
                        <input
                          type="radio"
                          name={`${ids}-mode`}
                          value={value}
                          checked={mode === value}
                          onChange={() => {
                            setMode(value);
                            setPreview(null);
                          }}
                        />
                        {label}
                      </label>
                    ))}
                  </fieldset>

                  {mode !== "PICK" && (
                    <div className="flex flex-wrap items-end gap-4">
                      <div className="space-y-1.5">
                        <Label htmlFor={`${ids}-combo`}>Combination</Label>
                        <Select
                          value={board.unsectioned.length ? combinationKey || NONE : undefined}
                          onValueChange={(v) => {
                            setCombinationKey(v === NONE ? "" : v);
                            setPreview(null);
                          }}
                        >
                          <SelectTrigger id={`${ids}-combo`} className="w-64">
                            <SelectValue placeholder="Choose a combination" />
                          </SelectTrigger>
                          <SelectContent>
                            {board.unsectioned.map((g) => (
                              <SelectItem key={g.key || NONE} value={g.key || NONE}>
                                {comboLabel(g.key)} ({g.students.length})
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      {mode === "FIRST_N" && (
                        <>
                          <div className="space-y-1.5">
                            <Label htmlFor={`${ids}-n`}>How many</Label>
                            <Input
                              id={`${ids}-n`}
                              type="number"
                              min={1}
                              className="w-24"
                              value={n}
                              onChange={(e) => {
                                setN(e.target.value);
                                setPreview(null);
                              }}
                            />
                          </div>
                          <div className="space-y-1.5">
                            <Label htmlFor={`${ids}-order`}>Order</Label>
                            <Select
                              value={order}
                              onValueChange={(v) => {
                                setOrder(v as "MERIT" | "ALPHABETICAL");
                                setPreview(null);
                              }}
                            >
                              <SelectTrigger id={`${ids}-order`} className="w-40">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="MERIT">Merit</SelectItem>
                                <SelectItem value="ALPHABETICAL">Alphabetical</SelectItem>
                              </SelectContent>
                            </Select>
                          </div>
                        </>
                      )}
                    </div>
                  )}

                  <fieldset className="flex flex-wrap items-end gap-4">
                    <legend className="mb-1 text-sm font-medium">Section</legend>
                    <label className="flex items-center gap-2 text-sm">
                      <input
                        type="radio"
                        name={`${ids}-target`}
                        checked={targetKind === "new"}
                        onChange={() => {
                          setTargetKind("new");
                          setPreview(null);
                        }}
                      />
                      New section
                    </label>
                    <label className="flex items-center gap-2 text-sm">
                      <input
                        type="radio"
                        name={`${ids}-target`}
                        checked={targetKind === "existing"}
                        disabled={board.sections.length === 0}
                        onChange={() => {
                          setTargetKind("existing");
                          setPreview(null);
                        }}
                      />
                      Existing section
                    </label>
                    {targetKind === "new" ? (
                      <div className="space-y-1.5">
                        <Label htmlFor={`${ids}-name`}>Name (unique across the college)</Label>
                        <Input
                          id={`${ids}-name`}
                          className="w-48"
                          value={newName}
                          maxLength={30}
                          onChange={(e) => {
                            setNewName(e.target.value);
                            setPreview(null);
                          }}
                          placeholder="e.g. ICS-A"
                        />
                      </div>
                    ) : (
                      <div className="space-y-1.5">
                        <Label htmlFor={`${ids}-section`}>Section</Label>
                        <Select
                          value={targetSectionId}
                          onValueChange={(v) => {
                            setTargetSectionId(v);
                            setPreview(null);
                          }}
                        >
                          <SelectTrigger id={`${ids}-section`} className="w-48">
                            <SelectValue placeholder="Choose a section" />
                          </SelectTrigger>
                          <SelectContent>
                            {board.sections.map((s) => (
                              <SelectItem key={s.id} value={String(s.id)}>
                                {s.name} ({s.count})
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    )}
                  </fieldset>

                  <div className="flex flex-wrap gap-2">
                    <Button variant="outline" onClick={runPreview} disabled={isSaving}>
                      Preview
                    </Button>
                    <Button onClick={apply} disabled={isSaving || !preview}>
                      Apply
                    </Button>
                  </div>

                  {preview && (
                    <div className="rounded-md border p-3 text-sm" aria-live="polite">
                      <p className="font-medium">
                        {preview.enrollmentIds.length} student(s) → {preview.sectionName} (will have{" "}
                        {preview.resultingCount})
                      </p>
                      <ol className="mt-2 list-decimal pl-5 text-muted-foreground">
                        {preview.enrollmentIds.map((id) => (
                          <li key={id}>{names.get(id) ?? id}</li>
                        ))}
                      </ol>
                    </div>
                  )}
                </CardContent>
              </Card>

              {canManagePending && selectedUnsectioned.length > 0 && (
                <Card>
                  <CardContent className="flex flex-wrap items-end gap-3 pt-6">
                    <div className="min-w-64 flex-1 space-y-1.5">
                      <Label htmlFor={`${ids}-pending`}>
                        Hold {selectedUnsectioned.length} selected student(s) as pending — remark (required)
                      </Label>
                      <Textarea
                        id={`${ids}-pending`}
                        rows={2}
                        value={pendingReason}
                        onChange={(e) => setPendingReason(e.target.value)}
                      />
                    </div>
                    <Button variant="outline" onClick={markSelectedPending} disabled={isSaving}>
                      Mark pending
                    </Button>
                  </CardContent>
                </Card>
              )}

              {board.unsectioned.length === 0 ? (
                <p className="text-sm text-muted-foreground">No unsectioned students in this intake.</p>
              ) : (
                board.unsectioned.map((group) => (
                  <StudentGroup
                    key={group.key || "none"}
                    title={comboLabel(group.key)}
                    students={group.students}
                    selected={selected}
                    onToggle={toggle}
                  />
                ))
              )}
            </TabsContent>

            {/* ---------------- Sections ---------------- */}
            <TabsContent value="sections" className="space-y-4">
              {board.sections.length > 1 && (
                <div className="flex flex-wrap items-end gap-3">
                  <div className="space-y-1.5">
                    <Label htmlFor={`${ids}-move`}>Move {selectedSectioned.length} selected student(s) to</Label>
                    <Select value={moveTo} onValueChange={setMoveTo}>
                      <SelectTrigger id={`${ids}-move`} className="w-48">
                        <SelectValue placeholder="Choose a section" />
                      </SelectTrigger>
                      <SelectContent>
                        {board.sections.map((s) => (
                          <SelectItem key={s.id} value={String(s.id)}>
                            {s.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <Button variant="outline" onClick={move} disabled={isSaving || selectedSectioned.length === 0}>
                    Move
                  </Button>
                </div>
              )}
              {board.sections.length === 0 ? (
                <p className="text-sm text-muted-foreground">No sections yet for this level and discipline.</p>
              ) : (
                board.sections.map((sec) => (
                  <Card key={sec.id}>
                    <CardHeader className="flex flex-row flex-wrap items-center gap-2 space-y-0">
                      <CardTitle className="text-base">
                        {sec.name} <span className="font-normal text-muted-foreground">({sec.count})</span>
                      </CardTitle>
                      {sec.combinations.map((c) => (
                        <Badge key={c.key || "none"} variant="outline">
                          {comboLabel(c.key)}: {c.count}
                        </Badge>
                      ))}
                    </CardHeader>
                    <CardContent>
                      {sec.students.length === 0 ? (
                        <p className="text-sm text-muted-foreground">No students in this section for this session.</p>
                      ) : (
                        <Table>
                          <TableHeader>
                            <TableRow>
                              <TableHead className="w-10">
                                <span className="sr-only">Select</span>
                              </TableHead>
                              <TableHead>Name</TableHead>
                              <TableHead>Electives</TableHead>
                              <TableHead>Roll number</TableHead>
                              <TableHead>
                                <span className="sr-only">Actions</span>
                              </TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {sec.students.map((s) => (
                              <TableRow key={s.enrollmentId}>
                                <TableCell>
                                  <Checkbox
                                    aria-label={`Select ${s.fullName}`}
                                    checked={selected.has(s.enrollmentId)}
                                    onCheckedChange={(c) => toggle(s.enrollmentId, c === true)}
                                  />
                                </TableCell>
                                <TableCell>{s.fullName}</TableCell>
                                <TableCell>{comboLabel(s.combinationKey)}</TableCell>
                                <TableCell>{s.rollNumber ?? "—"}</TableCell>
                                <TableCell className="space-x-2 text-right">
                                  <Button size="sm" variant="ghost" onClick={() => setElectivesFor(s.enrollmentId)}>
                                    Electives<span className="sr-only"> for {s.fullName}</span>
                                  </Button>
                                  <Button size="sm" variant="ghost" onClick={() => setDisciplineFor(s.enrollmentId)}>
                                    Discipline<span className="sr-only"> for {s.fullName}</span>
                                  </Button>
                                </TableCell>
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                      )}
                    </CardContent>
                  </Card>
                ))
              )}
            </TabsContent>

            {/* ---------------- Pending ---------------- */}
            <TabsContent value="pending" className="space-y-4">
              {board.pending.length === 0 ? (
                <p className="text-sm text-muted-foreground">Nobody is pending in this intake.</p>
              ) : (
                <>
                  {canManagePending && (
                    <Button
                      variant="outline"
                      onClick={() => resolveSelected(pendingSelected)}
                      disabled={isSaving || pendingSelected.length === 0}
                    >
                      Resolve selected ({pendingSelected.length})
                    </Button>
                  )}
                  <p className="text-sm text-muted-foreground">
                    Resolving returns a student to the unsectioned list (section) or to the next roll-number run. A
                    student pending a roll number can also be numbered individually on the Roll numbers page.
                  </p>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="w-10">
                          <span className="sr-only">Select</span>
                        </TableHead>
                        <TableHead>Name</TableHead>
                        <TableHead>Waiting for</TableHead>
                        <TableHead>Remark</TableHead>
                        <TableHead>By</TableHead>
                        <TableHead>Since</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {board.pending.map((p) => (
                        <TableRow key={p.id}>
                          <TableCell>
                            <Checkbox
                              aria-label={`Select ${p.fullName}`}
                              checked={selected.has(`pending:${p.id}`)}
                              onCheckedChange={(c) => toggle(`pending:${p.id}`, c === true)}
                            />
                          </TableCell>
                          <TableCell>{p.fullName}</TableCell>
                          <TableCell>{p.kind === "SECTION" ? "Section" : "Roll number"}</TableCell>
                          <TableCell className="max-w-xs whitespace-normal">{p.reason}</TableCell>
                          <TableCell>{p.createdBy ?? "—"}</TableCell>
                          <TableCell>{new Date(p.createdAt).toLocaleDateString()}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </>
              )}
            </TabsContent>
          </Tabs>
        </>
      )}

      <AlertDialog open={confirmLock} onOpenChange={setConfirmLock}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{board?.lock ? "Unlock sectioning?" : "Lock sectioning?"}</AlertDialogTitle>
            <AlertDialogDescription>
              {board?.lock
                ? "Unlocking is only possible until roll numbers are generated."
                : "Locking allows roll numbers to be generated. Once numbers are generated the intake cannot be unlocked. Students can still be moved and late students added."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={toggleLock} disabled={isSaving}>
              {board?.lock ? "Unlock" : "Lock"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <ChangeElectivesDialog
        enrollmentId={electivesFor}
        onClose={(result) => {
          setElectivesFor(null);
          if (result && intake) {
            reload(intake, `Electives changed. Section and roll number are unchanged.${clashNotice(result.newClashCount)}`);
          }
        }}
      />
      <ChangeDisciplineDialog
        enrollmentId={disciplineFor}
        onClose={(result) => {
          setDisciplineFor(null);
          if (result && intake) {
            reload(
              intake,
              `Discipline changed; the student is now unsectioned in the new discipline.${result.rollNumber ? ` Roll number: ${result.rollNumber}.` : ""}${clashNotice(result.newClashCount)}`
            );
          }
        }}
      />
    </div>
  );
}

function StudentGroup({
  title,
  students,
  selected,
  onToggle,
}: {
  title: string;
  students: BoardStudent[];
  selected: Set<string>;
  onToggle: (id: string, checked: boolean) => void;
}) {
  const allChecked = students.every((s) => selected.has(s.enrollmentId));
  return (
    <Card>
      <CardHeader className="flex flex-row items-center gap-3 space-y-0">
        <Checkbox
          aria-label={`Select all in ${title}`}
          checked={allChecked}
          onCheckedChange={(c) => students.forEach((s) => onToggle(s.enrollmentId, c === true))}
        />
        <CardTitle className="text-base">
          {title} <span className="font-normal text-muted-foreground">({students.length})</span>
        </CardTitle>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-10">
                <span className="sr-only">Select</span>
              </TableHead>
              <TableHead>Name</TableHead>
              <TableHead>Merit</TableHead>
              <TableHead>Roll number</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {students.map((s) => (
              <TableRow key={s.enrollmentId}>
                <TableCell>
                  <Checkbox
                    aria-label={`Select ${s.fullName}`}
                    checked={selected.has(s.enrollmentId)}
                    onCheckedChange={(c) => onToggle(s.enrollmentId, c === true)}
                  />
                </TableCell>
                <TableCell>{s.fullName}</TableCell>
                <TableCell>{pct(s.meritPercentage)}</TableCell>
                <TableCell>{s.rollNumber ?? "—"}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
