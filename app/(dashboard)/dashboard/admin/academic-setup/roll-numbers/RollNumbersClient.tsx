"use client";

// ============================================
// T043 (004-academic-setup P1): roll-number generation UI (US3)
// Intake → lock status → order → preview (numbers + skipped with reasons) → generate → issued list with search.
// ============================================

import { useCallback, useId, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { generateRollNumbersSchema } from "@/lib/validations/roll-number";
import { IntakePicker, type IntakeKey } from "../IntakePicker";
import type { IntakeOptions } from "../sectioning/actions";
import {
  generateRollNumbers,
  getRollNumberOverview,
  previewRollNumbers,
  type RollNumberOverview,
  type RollNumberPreviewRow,
  type SkippedStudent,
} from "./actions";

type Order = "MERIT" | "ALPHABETICAL";

export function RollNumbersClient({ options }: { options: IntakeOptions }) {
  const ids = useId();
  const [intake, setIntake] = useState<IntakeKey | null>(null);
  const [overview, setOverview] = useState<RollNumberOverview | null>(null);
  const [order, setOrder] = useState<Order>("MERIT");
  const [preview, setPreview] = useState<{ rows: RollNumberPreviewRow[]; skipped: SkippedStudent[] } | null>(null);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isLoading, startLoading] = useTransition();
  const [isSaving, startSaving] = useTransition();

  const reload = useCallback((key: IntakeKey, message?: string) => {
    startLoading(async () => {
      const res = await getRollNumberOverview(key);
      if (!res.success) {
        setError(res.error);
        return;
      }
      setError(null);
      setOverview(res.data);
      setPreview(null);
      if (message !== undefined) setStatus(message);
    });
  }, []);

  function input() {
    const parsed = generateRollNumbersSchema.safeParse({ intake, order });
    if (!parsed.success) {
      setError(parsed.error.errors[0].message);
      return null;
    }
    return parsed.data;
  }

  function runPreview() {
    const data = input();
    if (!data) return;
    startSaving(async () => {
      const res = await previewRollNumbers(data);
      if (!res.success) {
        setError(res.error);
        return;
      }
      setError(null);
      setPreview(res.data);
    });
  }

  function generate() {
    const data = input();
    if (!data || !intake) return;
    startSaving(async () => {
      const res = await generateRollNumbers(data);
      if (!res.success) {
        setError(res.error);
        return;
      }
      const issued = res.data.issued;
      const range = issued.length ? ` (${issued[0].rollNumber} … ${issued[issued.length - 1].rollNumber})` : "";
      reload(
        intake,
        `${issued.length} roll number(s) issued${range}. ${res.data.failed.length} student(s) skipped.`
      );
    });
  }

  const issued = useMemo(() => {
    const q = search.trim().toLowerCase();
    const rows = overview?.issued ?? [];
    return q ? rows.filter((r) => r.rollNumber.toLowerCase().includes(q) || r.fullName.toLowerCase().includes(q)) : rows;
  }, [overview, search]);

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Intake</CardTitle>
        </CardHeader>
        <CardContent>
          <IntakePicker
            options={options}
            loading={isLoading}
            onLoad={(key) => {
              setIntake(key);
              reload(key, "");
            }}
          />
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

      {overview && (
        <>
          <div className="flex flex-wrap items-center gap-3 text-sm">
            <span className="font-medium">
              {overview.programCode} · {overview.disciplineCode}
            </span>
            {overview.lock ? (
              <Badge variant="secondary">
                Locked{overview.lock.firstRunAt ? ` · first numbered ${new Date(overview.lock.firstRunAt).toLocaleDateString()}` : ""}
              </Badge>
            ) : (
              <Badge variant="outline">Not locked</Badge>
            )}
            <span className="text-muted-foreground">
              {overview.issued.length} numbered · {overview.waiting} without a number
            </span>
          </div>

          {!overview.lock ? (
            <Alert>
              <AlertDescription>
                Lock sectioning for this intake before generating roll numbers.{" "}
                <Link href="/dashboard/admin/academic-setup/sectioning" className="underline">
                  Go to Sectioning
                </Link>
              </AlertDescription>
            </Alert>
          ) : (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Generate</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <fieldset className="flex flex-wrap gap-4">
                  <legend className="mb-1 text-sm font-medium">Order</legend>
                  {(
                    [
                      ["MERIT", "Merit (qualifying-exam %, ties alphabetical)"],
                      ["ALPHABETICAL", "Alphabetical by full name"],
                    ] as const
                  ).map(([value, label]) => (
                    <label key={value} className="flex items-center gap-2 text-sm">
                      <input
                        type="radio"
                        name={`${ids}-order`}
                        checked={order === value}
                        onChange={() => {
                          setOrder(value);
                          setPreview(null);
                        }}
                      />
                      {label}
                    </label>
                  ))}
                </fieldset>
                <p className="text-sm text-muted-foreground">
                  Students already numbered keep their numbers. Students without a section or held as pending are
                  skipped and listed.
                </p>
                <div className="flex gap-2">
                  <Button variant="outline" onClick={runPreview} disabled={isSaving}>
                    Preview
                  </Button>
                  <Button onClick={generate} disabled={isSaving || !preview || preview.rows.length === 0}>
                    {isSaving ? "Working…" : `Generate${preview ? ` ${preview.rows.length}` : ""}`}
                  </Button>
                </div>

                {preview && (
                  <div className="grid gap-6 lg:grid-cols-2">
                    <div>
                      <h3 className="mb-2 text-sm font-medium">Will be issued ({preview.rows.length})</h3>
                      {preview.rows.length === 0 ? (
                        <p className="text-sm text-muted-foreground">Nobody is waiting for a number.</p>
                      ) : (
                        <Table>
                          <TableHeader>
                            <TableRow>
                              <TableHead>Roll number</TableHead>
                              <TableHead>Name</TableHead>
                              <TableHead>Section</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {preview.rows.map((r) => (
                              <TableRow key={r.enrollmentId}>
                                <TableCell className="font-mono">{r.rollNumber}</TableCell>
                                <TableCell>{r.fullName}</TableCell>
                                <TableCell>{r.sectionName ?? "—"}</TableCell>
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                      )}
                    </div>
                    <div>
                      <h3 className="mb-2 text-sm font-medium">Skipped ({preview.skipped.length})</h3>
                      {preview.skipped.length === 0 ? (
                        <p className="text-sm text-muted-foreground">No one is skipped.</p>
                      ) : (
                        <ul className="space-y-1 text-sm">
                          {preview.skipped.map((s) => (
                            <li key={s.enrollmentId}>
                              <span className="font-medium">{s.fullName || s.enrollmentId}</span>{" "}
                              <span className="text-muted-foreground">— {s.reason}</span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader className="flex flex-row flex-wrap items-end justify-between gap-3 space-y-0">
              <CardTitle className="text-base">Issued ({overview.issued.length})</CardTitle>
              <div className="space-y-1.5">
                <Label htmlFor={`${ids}-search`}>Search</Label>
                <Input
                  id={`${ids}-search`}
                  className="w-56"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Roll number or name"
                />
              </div>
            </CardHeader>
            <CardContent>
              {issued.length === 0 ? (
                <p className="text-sm text-muted-foreground">No roll numbers to show.</p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Roll number</TableHead>
                      <TableHead>Name</TableHead>
                      <TableHead>Section</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {issued.map((r) => (
                      <TableRow key={r.enrollmentId}>
                        <TableCell className="font-mono">{r.rollNumber}</TableCell>
                        <TableCell>{r.fullName}</TableCell>
                        <TableCell>{r.sectionName ?? "—"}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
