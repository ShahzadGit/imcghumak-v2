"use client";

// ============================================
// T108/T109 (004-academic-setup P3b): timetable screen (US7; FR-053, FR-058; research D9)
// Session + view: the master grid of a level and shift (editor loaded with next/dynamic, so its code is only
// fetched when a grid is opened), or read-only section, teacher and room views by period, with print links.
// ============================================

import { useCallback, useEffect, useId, useMemo, useState, useTransition } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PeriodGrid } from "@/components/timetable/PeriodGrid";
import type { PeriodGrid as PeriodGridData } from "@/lib/timetable/period-grid";
import { getMasterGrid, getRoomView, getSectionView, getTeacherView, type MasterGrid, type TimetableOptions } from "./actions";

const MasterGridEditor = dynamic(() => import("./MasterGridEditor"), {
  loading: () => <p className="text-sm text-muted-foreground">Loading the editor…</p>,
});

type View = "grid" | "section" | "teacher" | "room";
type State = "DRAFT" | "PUBLISHED";

interface TimetableClientProps {
  options: TimetableOptions;
  initial: { sessionId: string; levelId: string; shiftId: string };
  permissions: { canEdit: boolean; canPublish: boolean; canPrint: boolean };
}

export function TimetableClient({ options, initial, permissions }: TimetableClientProps) {
  const ids = useId();
  const [sessionId, setSessionId] = useState(initial.sessionId);
  const [view, setView] = useState<View>("grid");
  const [levelId, setLevelId] = useState(initial.levelId);
  const [shiftId, setShiftId] = useState(initial.shiftId);
  const [targetId, setTargetId] = useState("");
  const [state, setState] = useState<State>("PUBLISHED");
  const [master, setMaster] = useState<MasterGrid | null>(null);
  const [grid, setGrid] = useState<PeriodGridData | null>(null);
  const [message, setMessage] = useState<{ text: string; isError: boolean } | null>(null);
  const [isLoading, startLoading] = useTransition();

  const shifts = useMemo(() => options.shifts.filter((s) => s.sessionIds.includes(Number(sessionId))), [options.shifts, sessionId]);

  const load = useCallback(
    (note?: { text: string; isError: boolean }) => {
      startLoading(async () => {
        setMaster(null);
        setGrid(null);
        if (view === "grid") {
          const res = await getMasterGrid({ sessionId: Number(sessionId), programLevelId: Number(levelId), shiftId: Number(shiftId) });
          if (res.success) setMaster(res.data);
          else note = { text: res.error, isError: true };
        } else {
          const base = { sessionId: Number(sessionId), state };
          const res =
            view === "section"
              ? await getSectionView({ ...base, sectionId: Number(targetId) })
              : view === "teacher"
                ? await getTeacherView({ ...base, facultyId: targetId })
                : await getRoomView({ ...base, roomId: Number(targetId) });
          if (res.success) setGrid(res.data);
          else note = { text: res.error, isError: true };
        }
        setMessage(note ?? null);
      });
    },
    [view, sessionId, levelId, shiftId, targetId, state]
  );

  // Open the grid given in the URL (?level=…&shift=…) straight away
  useEffect(() => {
    if (initial.levelId && initial.shiftId) load();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- first render only
  }, []);

  const targets =
    view === "section"
      ? options.sections.map((s) => ({ value: String(s.id), label: `${s.name} (${s.level})` }))
      : view === "teacher"
        ? options.faculty.map((f) => ({ value: f.facultyId, label: f.name }))
        : options.rooms.map((r) => ({ value: String(r.id), label: r.label }));
  const targetLabel = view === "section" ? "Section" : view === "teacher" ? "Teacher" : "Room";

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (view === "grid" && (!levelId || !shiftId)) {
      setMessage({ text: "Choose a level and a shift", isError: true });
      return;
    }
    if (view !== "grid" && !targetId) {
      setMessage({ text: `Choose a ${targetLabel.toLowerCase()}`, isError: true });
      return;
    }
    load();
  }

  return (
    <div className="space-y-6">
      <form className="flex flex-wrap items-end gap-4" aria-label="Choose a timetable" onSubmit={submit}>
        <div className="space-y-1.5">
          <Label htmlFor={`${ids}-session`}>Session</Label>
          <Select
            value={sessionId}
            onValueChange={(v) => {
              setSessionId(v);
              // Keep the shift only if it has a period set in the new session
              setShiftId((prev) => (options.shifts.some((s) => String(s.id) === prev && s.sessionIds.includes(Number(v))) ? prev : ""));
            }}
          >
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
          <Label htmlFor={`${ids}-view`}>View</Label>
          <Select
            value={view}
            onValueChange={(v) => {
              setView(v as View);
              setTargetId("");
              setMaster(null);
              setGrid(null);
            }}
          >
            <SelectTrigger id={`${ids}-view`} className="w-48">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="grid">Level grid (edit)</SelectItem>
              <SelectItem value="section">Section</SelectItem>
              <SelectItem value="teacher">Teacher (load)</SelectItem>
              <SelectItem value="room">Room</SelectItem>
            </SelectContent>
          </Select>
        </div>
        {view === "grid" ? (
          <>
            <div className="space-y-1.5">
              <Label htmlFor={`${ids}-level`}>Level</Label>
              <Select value={levelId} onValueChange={setLevelId}>
                <SelectTrigger id={`${ids}-level`} className="w-44">
                  <SelectValue placeholder="Choose a level" />
                </SelectTrigger>
                <SelectContent>
                  {options.levels.map((l) => (
                    <SelectItem key={l.id} value={String(l.id)}>
                      {l.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor={`${ids}-shift`}>Shift</Label>
              <Select value={shiftId} onValueChange={setShiftId}>
                <SelectTrigger id={`${ids}-shift`} className="w-40">
                  <SelectValue placeholder="Choose a shift" />
                </SelectTrigger>
                <SelectContent>
                  {shifts.map((s) => (
                    <SelectItem key={s.id} value={String(s.id)}>
                      {s.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </>
        ) : (
          <>
            <div className="space-y-1.5">
              <Label htmlFor={`${ids}-target`}>{targetLabel}</Label>
              <Select value={targetId} onValueChange={setTargetId}>
                <SelectTrigger id={`${ids}-target`} className="w-60">
                  <SelectValue placeholder={`Choose a ${targetLabel.toLowerCase()}`} />
                </SelectTrigger>
                <SelectContent>
                  {targets.map((t) => (
                    <SelectItem key={t.value} value={t.value}>
                      {t.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor={`${ids}-state`}>Version</Label>
              <Select value={state} onValueChange={(v) => setState(v as State)}>
                <SelectTrigger id={`${ids}-state`} className="w-36">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="PUBLISHED">Published</SelectItem>
                  <SelectItem value="DRAFT">Draft</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </>
        )}
        <Button type="submit" disabled={isLoading}>
          {isLoading ? "Loading…" : "Show"}
        </Button>
        {permissions.canPrint && view !== "grid" && targetId && grid && (
          <Button asChild variant="outline">
            <Link
              href={`/dashboard/admin/schedule/timetable/print?view=${view}&id=${encodeURIComponent(targetId)}&session=${sessionId}&state=${state}`}
              target="_blank"
            >
              <Printer className="mr-1 size-4" aria-hidden="true" />
              Print
              <span className="sr-only"> (opens in a new tab)</span>
            </Link>
          </Button>
        )}
      </form>
      {view === "grid" && shifts.length === 0 && sessionId && (
        <p className="text-sm text-muted-foreground">
          No shift has a period set for this session yet. Link one on the{" "}
          <Link href="/dashboard/admin/schedule/periods" className="underline">
            Periods &amp; shifts
          </Link>{" "}
          page.
        </p>
      )}

      {message && (
        <p role={message.isError ? "alert" : "status"} className={message.isError ? "text-sm text-destructive" : "text-sm"}>
          {message.text}
        </p>
      )}

      {master &&
        (!master.periodSet ? (
          <p role="alert" className="text-sm">
            This shift has no period set for the session. Link one on the{" "}
            <Link href="/dashboard/admin/schedule/periods" className="underline">
              Periods &amp; shifts
            </Link>{" "}
            page.
          </p>
        ) : master.sections.length === 0 ? (
          <p role="alert" className="text-sm">
            No section of this level is on this shift. Set a section&apos;s shift (or its program&apos;s default shift) on the{" "}
            <Link href="/dashboard/admin/schedule/periods" className="underline">
              Periods &amp; shifts
            </Link>{" "}
            page.
          </p>
        ) : (
          <MasterGridEditor
            key={master.version}
            data={master}
            canEdit={permissions.canEdit}
            canPublish={permissions.canPublish}
            onReload={(text, isError = false) => load({ text, isError })}
          />
        ))}
      {grid && (
        <PeriodGrid
          grid={grid}
          hide={view === "teacher" ? { teacher: true } : view === "section" ? { sections: true } : undefined}
          rowHeader={view === "section" ? "Section" : "Class"}
        />
      )}
    </div>
  );
}
