"use client";

// ============================================
// T047 (004-academic-setup P1): roll-number format editor (US4; FR-028, FR-029, US4-AS2)
// Parts are reordered with up/down buttons (keyboard accessible). The live preview runs the same
// renderRollNumber + validateFormat the server uses; the server re-checks on save.
// ============================================

import { useId, useMemo, useState, useTransition } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowDown, ArrowUp, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  ROLL_NUMBER_TOKENS,
  renderRollNumber,
  validateFormat,
  type RollNumberToken,
} from "@/lib/academic-setup/roll-number";
import { rollNumberFormatSchema, type RollNumberFormatInput } from "@/lib/validations/roll-number";
import { saveRollNumberFormat, type FormatContext, type RollNumberFormatRow } from "./actions";

const TOKEN_NAMES: Record<RollNumberToken, string> = {
  YY: "Admission year (YY)",
  PROGRAM: "Program code",
  DISCIPLINE: "Discipline code",
  SERIAL: "Serial",
};
const SEPARATOR_NAMES: Record<string, string> = { none: "None", "-": "Hyphen (-)", "/": "Slash (/)" };

interface FormatEditorProps {
  program: RollNumberFormatRow;
  context: FormatContext;
  onSaved: (message: string) => void;
  onCancel: () => void;
}

export function FormatEditor({ program, context, onSaved, onCancel }: FormatEditorProps) {
  const ids = useId();
  const [serverError, setServerError] = useState<string | null>(null);
  const [needsAck, setNeedsAck] = useState(false);
  const [isSaving, startSaving] = useTransition();
  const form = useForm<RollNumberFormatInput>({
    resolver: zodResolver(rollNumberFormatSchema),
    defaultValues: {
      programId: program.programId,
      tokens: program.tokens,
      separator: program.separator as RollNumberFormatInput["separator"],
      serialWidth: program.serialWidth,
      startSerial: program.startSerial,
      acknowledgeIssued: false,
    },
  });
  const values = useWatch({ control: form.control });
  const tokens = useMemo(() => (values.tokens ?? []) as RollNumberToken[], [values.tokens]);

  // Live preview (US4-AS2)
  const live = useMemo(() => {
    const format = {
      tokens,
      separator: values.separator ?? "",
      serialWidth: Number(values.serialWidth),
      startSerial: Number(values.startSerial),
    };
    const others = context.formats
      .filter((f) => f.programId !== program.programId)
      .map((f) => ({ programId: f.programId, programCode: f.programCode, format: f }));
    const check = validateFormat(
      { programId: program.programId, programCode: program.programCode, format },
      others,
      context.disciplineCodesByProgram
    );
    const codes = context.disciplineCodesByProgram[program.programId] ?? [];
    const sample =
      Number.isInteger(format.serialWidth) && format.serialWidth > 0
        ? renderRollNumber(format, {
            admissionYear: new Date().getFullYear(),
            programCode: program.programCode,
            disciplineCode: codes[0] ?? "DISC",
            serial: Number.isInteger(format.startSerial) && format.startSerial > 0 ? format.startSerial : 1,
          })
        : "";
    return { sample, problems: [...check.problems, ...check.conflicts] };
  }, [tokens, values.separator, values.serialWidth, values.startSerial, context, program]);

  function setTokens(next: RollNumberToken[]) {
    form.setValue("tokens", next, { shouldDirty: true, shouldValidate: form.formState.isSubmitted });
  }
  function moveToken(index: number, delta: -1 | 1) {
    const next = [...tokens];
    const [token] = next.splice(index, 1);
    next.splice(index + delta, 0, token);
    setTokens(next);
  }
  const missing = ROLL_NUMBER_TOKENS.filter((t) => !tokens.includes(t));

  function onSubmit(data: RollNumberFormatInput) {
    if (live.problems.length > 0) {
      setServerError(live.problems[0]);
      return;
    }
    startSaving(async () => {
      const res = await saveRollNumberFormat(data);
      if (!res.success) {
        setServerError(res.error);
        if (res.code === "PRECONDITION") setNeedsAck(true);
        return;
      }
      onSaved(`Format saved for ${program.programCode}. New numbers will look like ${live.sample}.`);
    });
  }

  const errors = form.formState.errors;

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5" noValidate aria-label={`Format for ${program.programCode}`}>
      <fieldset className="space-y-2">
        <legend className="text-sm font-medium">Parts, in order</legend>
        <ol className="space-y-1.5">
          {tokens.map((token, i) => (
            <li key={token} className="flex items-center gap-2 rounded-md border px-3 py-1.5">
              <span className="w-6 text-sm text-muted-foreground">{i + 1}.</span>
              <span className="flex-1 text-sm">{TOKEN_NAMES[token]}</span>
              <Button
                type="button"
                size="icon"
                variant="ghost"
                onClick={() => moveToken(i, -1)}
                disabled={i === 0}
                aria-label={`Move ${TOKEN_NAMES[token]} up`}
              >
                <ArrowUp className="size-4" aria-hidden="true" />
              </Button>
              <Button
                type="button"
                size="icon"
                variant="ghost"
                onClick={() => moveToken(i, 1)}
                disabled={i === tokens.length - 1}
                aria-label={`Move ${TOKEN_NAMES[token]} down`}
              >
                <ArrowDown className="size-4" aria-hidden="true" />
              </Button>
              <Button
                type="button"
                size="icon"
                variant="ghost"
                onClick={() => setTokens(tokens.filter((t) => t !== token))}
                aria-label={`Remove ${TOKEN_NAMES[token]}`}
              >
                <X className="size-4" aria-hidden="true" />
              </Button>
            </li>
          ))}
        </ol>
        {missing.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {missing.map((token) => (
              <Button key={token} type="button" size="sm" variant="outline" onClick={() => setTokens([...tokens, token])}>
                Add {TOKEN_NAMES[token]}
              </Button>
            ))}
          </div>
        )}
      </fieldset>

      <div className="flex flex-wrap gap-4">
        <div className="space-y-1.5">
          <Label htmlFor={`${ids}-sep`}>Separator</Label>
          <Controller
            control={form.control}
            name="separator"
            render={({ field }) => (
              <Select value={field.value || "none"} onValueChange={(v) => field.onChange(v === "none" ? "" : v)}>
                <SelectTrigger id={`${ids}-sep`} className="w-40">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(SEPARATOR_NAMES).map(([value, label]) => (
                    <SelectItem key={value} value={value}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={`${ids}-width`}>Serial digits</Label>
          <Input
            id={`${ids}-width`}
            type="number"
            min={2}
            max={6}
            className="w-24"
            aria-invalid={!!errors.serialWidth}
            {...form.register("serialWidth")}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={`${ids}-start`}>Starting serial</Label>
          <Input
            id={`${ids}-start`}
            type="number"
            min={1}
            className="w-28"
            aria-invalid={!!errors.startSerial}
            {...form.register("startSerial")}
          />
        </div>
      </div>

      <div className="rounded-md border bg-muted/40 p-3" aria-live="polite">
        <p className="text-sm">
          Preview: <span className="font-mono text-base font-semibold">{live.sample || "—"}</span>
        </p>
        {live.problems.length > 0 && (
          <ul className="mt-2 list-disc pl-5 text-sm text-destructive">
            {live.problems.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
        )}
      </div>

      {(errors.tokens || errors.serialWidth || errors.startSerial) && (
        <p role="alert" className="text-sm text-destructive">
          {errors.tokens?.message ?? errors.serialWidth?.message ?? errors.startSerial?.message}
        </p>
      )}

      {program.issuedCount > 0 && (
        <p className="text-sm text-muted-foreground">
          {program.issuedCount} number(s) already issued for {program.programCode} keep their current form; the new format
          applies to new numbers only.
        </p>
      )}
      {needsAck && (
        <Controller
          control={form.control}
          name="acknowledgeIssued"
          render={({ field }) => (
            <div className="flex items-center gap-2">
              <Checkbox
                id={`${ids}-ack`}
                checked={field.value === true}
                onCheckedChange={(c) => field.onChange(c === true)}
              />
              <Label htmlFor={`${ids}-ack`} className="font-normal">
                I understand: issued numbers stay as they are.
              </Label>
            </div>
          )}
        />
      )}

      {serverError && (
        <Alert variant="destructive">
          <AlertDescription>{serverError}</AlertDescription>
        </Alert>
      )}

      <div className="flex gap-2">
        <Button type="submit" disabled={isSaving || live.problems.length > 0}>
          {isSaving ? "Saving…" : "Save format"}
        </Button>
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
