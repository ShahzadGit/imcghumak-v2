"use client";

// ============================================
// 004-academic-setup P1: intake picker (session + program level + discipline), shared by the
// sectioning and roll-number pages. Disciplines are limited to those linked to the level's program.
// ============================================

import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { intakeKeySchema } from "@/lib/validations/sectioning";
import type { IntakeOptions } from "./sectioning/actions";

export type IntakeKey = { sessionId: number; programLevelId: number; disciplineId: number };

interface IntakePickerProps {
  options: IntakeOptions;
  loading?: boolean;
  onLoad: (intake: IntakeKey) => void;
}

export function IntakePicker({ options, loading, onLoad }: IntakePickerProps) {
  const ids = useId();
  const active = options.sessions.find((s) => s.isActive) ?? options.sessions[0];
  const [sessionId, setSessionId] = useState(active ? String(active.id) : "");
  const [programLevelId, setProgramLevelId] = useState("");
  const [disciplineId, setDisciplineId] = useState("");
  const [error, setError] = useState<string | null>(null);

  const level = options.levels.find((l) => String(l.id) === programLevelId);
  const disciplines = level ? options.disciplines.filter((d) => d.programIds.includes(level.programId)) : [];

  function submit(event: React.FormEvent) {
    event.preventDefault();
    const parsed = intakeKeySchema.safeParse({ sessionId, programLevelId, disciplineId });
    if (!parsed.success) {
      setError(parsed.error.errors[0].message);
      return;
    }
    setError(null);
    onLoad(parsed.data);
  }

  return (
    <form onSubmit={submit} className="flex flex-wrap items-end gap-4" aria-label="Choose an intake">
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
        <Select
          value={programLevelId}
          onValueChange={(v) => {
            setProgramLevelId(v);
            setDisciplineId("");
          }}
        >
          <SelectTrigger id={`${ids}-level`} className="w-44">
            <SelectValue placeholder="Level" />
          </SelectTrigger>
          <SelectContent>
            {options.levels.map((l) => (
              <SelectItem key={l.id} value={String(l.id)}>
                {l.programCode}-{l.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={`${ids}-discipline`}>Discipline</Label>
        <Select value={disciplineId} onValueChange={setDisciplineId} disabled={!level}>
          <SelectTrigger id={`${ids}-discipline`} className="w-52">
            <SelectValue placeholder={level ? "Discipline" : "Choose a level first"} />
          </SelectTrigger>
          <SelectContent>
            {disciplines.map((d) => (
              <SelectItem key={d.id} value={String(d.id)}>
                {d.code} — {d.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <Button type="submit" disabled={loading}>
        {loading ? "Loading…" : "Load"}
      </Button>
      {error && (
        <p role="alert" className="basis-full text-sm text-destructive">
          {error}
        </p>
      )}
    </form>
  );
}
