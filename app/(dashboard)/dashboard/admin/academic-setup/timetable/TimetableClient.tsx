"use client";

// ============================================
// T078/T080 (004-academic-setup P3): timetable screen (US7)
// Session + view picker: a section's editor (loaded with next/dynamic, so the grid code is only fetched
// when a section is opened), or read-only teacher / room week grids (draft or published) with print links.
// ============================================

import { useCallback, useEffect, useId, useState, useTransition } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { WeekGrid } from "@/components/timetable/WeekGrid";
import type { WeekGrid as WeekGridData } from "@/lib/timetable/week-grid";
import {
  getRoomTimetable,
  getSectionTimetable,
  getTeacherTimetable,
  type SectionTimetable,
  type TimetableOptions,
} from "./actions";

const TimetableEditor = dynamic(() => import("./TimetableEditor"), {
  loading: () => <p className="text-sm text-muted-foreground">Loading the editor…</p>,
});

type View = "section" | "teacher" | "room";
type State = "DRAFT" | "PUBLISHED";

interface TimetableClientProps {
  options: TimetableOptions;
  initial: { sessionId: string; sectionId: string };
  permissions: { canEdit: boolean; canPublish: boolean; canPrint: boolean };
}

export function TimetableClient({ options, initial, permissions }: TimetableClientProps) {
  const ids = useId();
  const [sessionId, setSessionId] = useState(initial.sessionId);
  const [view, setView] = useState<View>("section");
  const [targetId, setTargetId] = useState(initial.sectionId);
  const [state, setState] = useState<State>("PUBLISHED");
  const [section, setSection] = useState<SectionTimetable | null>(null);
  const [grid, setGrid] = useState<WeekGridData | null>(null);
  const [message, setMessage] = useState<{ text: string; isError: boolean } | null>(null);
  const [isLoading, startLoading] = useTransition();

  const load = useCallback(
    (note?: { text: string; isError: boolean }) => {
      if (!sessionId || !targetId) return;
      startLoading(async () => {
        setSection(null);
        setGrid(null);
        if (view === "section") {
          const res = await getSectionTimetable({ sessionId: Number(sessionId), sectionId: Number(targetId) });
          if (res.success) setSection(res.data);
          else note = { text: res.error, isError: true };
        } else {
          const res =
            view === "teacher"
              ? await getTeacherTimetable({ sessionId: Number(sessionId), state, facultyId: targetId })
              : await getRoomTimetable({ sessionId: Number(sessionId), state, roomId: Number(targetId) });
          if (res.success) setGrid(res.data);
          else note = { text: res.error, isError: true };
        }
        setMessage(note ?? null);
      });
    },
    [sessionId, targetId, view, state]
  );

  // Open the section given in the URL (?section=…) straight away
  useEffect(() => {
    if (initial.sectionId) load();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- first render only
  }, []);

  const targets =
    view === "section"
      ? options.sections.map((s) => ({ value: String(s.id), label: `${s.name} (${s.level})` }))
      : view === "teacher"
        ? options.faculty.map((f) => ({ value: f.facultyId, label: f.name }))
        : options.rooms.map((r) => ({ value: String(r.id), label: r.label }));
  const targetLabel = view === "section" ? "Section" : view === "teacher" ? "Teacher" : "Room";
  const printState = view === "section" ? "DRAFT" : state;

  return (
    <div className="space-y-6">
      <form
        className="flex flex-wrap items-end gap-4"
        aria-label="Choose a timetable"
        onSubmit={(e) => {
          e.preventDefault();
          if (!targetId) {
            setMessage({ text: `Choose a ${targetLabel.toLowerCase()}`, isError: true });
            return;
          }
          load();
        }}
      >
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
          <Label htmlFor={`${ids}-view`}>View</Label>
          <Select
            value={view}
            onValueChange={(v) => {
              setView(v as View);
              setTargetId("");
              setSection(null);
              setGrid(null);
            }}
          >
            <SelectTrigger id={`${ids}-view`} className="w-40">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="section">Section (edit)</SelectItem>
              <SelectItem value="teacher">Teacher</SelectItem>
              <SelectItem value="room">Room</SelectItem>
            </SelectContent>
          </Select>
        </div>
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
        {view !== "section" && (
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
        )}
        <Button type="submit" disabled={isLoading}>
          {isLoading ? "Loading…" : "Show"}
        </Button>
        {permissions.canPrint && targetId && (section || grid) && (
          <Button asChild variant="outline">
            <Link
              href={`/dashboard/admin/academic-setup/timetable/print?view=${view}&id=${encodeURIComponent(targetId)}&session=${sessionId}&state=${printState}`}
              target="_blank"
            >
              <Printer className="mr-1 size-4" aria-hidden="true" />
              Print
              <span className="sr-only"> (opens in a new tab)</span>
            </Link>
          </Button>
        )}
      </form>

      {message && (
        <p role={message.isError ? "alert" : "status"} className={message.isError ? "text-sm text-destructive" : "text-sm"}>
          {message.text}
        </p>
      )}

      {section &&
        (section.periodSet ? (
          <TimetableEditor
            key={`${section.section.id}:${section.version}`}
            data={section}
            canEdit={permissions.canEdit}
            canPublish={permissions.canPublish}
            onReload={(text, isError = false) => load({ text, isError })}
          />
        ) : (
          <p role="alert" className="text-sm">
            {section.section.name} has no shift for this session, so it has no periods. Set its shift (or its program&apos;s default
            shift) on the{" "}
            <Link href="/dashboard/admin/academic-setup/periods" className="underline">
              Periods &amp; shifts
            </Link>{" "}
            page.
          </p>
        ))}
      {grid && <WeekGrid grid={grid} hide={view === "teacher" ? { teacher: true } : undefined} />}
    </div>
  );
}
