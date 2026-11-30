"use client";

// ============================================
// T047 (004-academic-setup P1): roll-number formats list; ADMIN edits, STAFF views (FR-002)
// ============================================

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { listRollNumberFormats, type FormatContext } from "./actions";
import { FormatEditor } from "./FormatEditor";

const PART_LABEL = { YY: "YY", PROGRAM: "Program", DISCIPLINE: "Discipline", SERIAL: "Serial" } as const;

export function FormatsClient({ initial, canEdit }: { initial: FormatContext; canEdit: boolean }) {
  const [context, setContext] = useState(initial);
  const [editing, setEditing] = useState<number | null>(null);
  const [status, setStatus] = useState("");
  const [, startLoading] = useTransition();
  const program = context.formats.find((f) => f.programId === editing) ?? null;

  function saved(message: string) {
    setEditing(null);
    setStatus(message);
    startLoading(async () => {
      const res = await listRollNumberFormats();
      if (res.success) setContext(res.data);
    });
  }

  return (
    <div className="space-y-6">
      <p aria-live="polite" role="status" className="text-sm">
        {status}
      </p>
      <Card>
        <CardContent className="pt-6">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Program</TableHead>
                <TableHead>Parts</TableHead>
                <TableHead>Sample</TableHead>
                <TableHead>Issued</TableHead>
                {canEdit && (
                  <TableHead>
                    <span className="sr-only">Actions</span>
                  </TableHead>
                )}
              </TableRow>
            </TableHeader>
            <TableBody>
              {context.formats.map((f) => (
                <TableRow key={f.programId}>
                  <TableCell className="font-medium">
                    {f.programCode} {f.isDefault && <Badge variant="outline">Default</Badge>}
                  </TableCell>
                  <TableCell>
                    {f.tokens.map((t) => PART_LABEL[t]).join(f.separator ? ` ${f.separator} ` : " + ")} · {f.serialWidth}{" "}
                    digits from {f.startSerial}
                  </TableCell>
                  <TableCell className="font-mono">{f.sample}</TableCell>
                  <TableCell>{f.issuedCount}</TableCell>
                  {canEdit && (
                    <TableCell className="text-right">
                      <Button size="sm" variant="outline" onClick={() => setEditing(f.programId)}>
                        Edit<span className="sr-only"> {f.programCode} format</span>
                      </Button>
                    </TableCell>
                  )}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {program && canEdit && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Edit {program.programCode} format</CardTitle>
          </CardHeader>
          <CardContent>
            <FormatEditor key={program.programId} program={program} context={context} onSaved={saved} onCancel={() => setEditing(null)} />
          </CardContent>
        </Card>
      )}
    </div>
  );
}
