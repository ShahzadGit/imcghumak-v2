// ============================================
// 004-academic-setup T090: audit-log viewer (FR-070) — ADMIN only, read-only
// A plain GET form filters by entity and date (works without JavaScript); 50 rows per page, newest first.
// ============================================

import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { can } from "@/lib/academic-setup/permissions";
import { parseAuditFilters, toDateInput, type AuditFilters } from "@/lib/academic-setup/audit-filters";
import { getAuditLog } from "@/lib/academic-setup/audit-log";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export const metadata = {
  title: "Audit log | Academic Setup",
  description: "Who changed what in enrollment, sectioning, assignments and the timetable",
};

const SELECT_CLASS =
  "border-input dark:bg-input/30 h-9 w-full rounded-md border bg-transparent px-3 py-1 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px]";

const WHEN = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short" });

/** "ROLL_NUMBER_ISSUED" → "Roll number issued" */
function actionLabel(action: string): string {
  const words = action.toLowerCase().replaceAll("_", " ");
  return words.charAt(0).toUpperCase() + words.slice(1);
}

function pageHref(f: AuditFilters, page: number): string {
  const q = new URLSearchParams();
  if (f.entityType) q.set("entity", f.entityType);
  if (f.from) q.set("from", toDateInput(f.from));
  if (f.to) q.set("to", toDateInput(f.to, 1));
  if (page > 1) q.set("page", String(page));
  const s = q.toString();
  return s ? `?${s}` : "?";
}

export default async function AuditLogPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const session = await auth();
  if (!session?.user) redirect("/login");
  if (!can(session.user.role, "audit.view")) redirect("/dashboard");

  const filters = parseAuditFilters(await searchParams);
  const log = await getAuditLog(prisma, filters);
  const filtered = Boolean(filters.entityType || filters.from || filters.to);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">Audit log</h2>
        <p className="text-muted-foreground">
          Every enrollment, sectioning, roll-number, assignment and timetable change, with who made it and when. This
          list is read-only.
        </p>
      </div>

      <form method="get" className="grid gap-4 sm:grid-cols-[minmax(12rem,1fr)_auto_auto_auto] sm:items-end" aria-label="Filter the audit log">
        <div className="space-y-2">
          <Label htmlFor="audit-entity">Entity</Label>
          <select id="audit-entity" name="entity" defaultValue={filters.entityType ?? ""} className={SELECT_CLASS}>
            <option value="">All entities</option>
            {log.entityTypes.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-2">
          <Label htmlFor="audit-from">From</Label>
          <Input id="audit-from" name="from" type="date" defaultValue={toDateInput(filters.from)} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="audit-to">To</Label>
          <Input id="audit-to" name="to" type="date" defaultValue={toDateInput(filters.to, 1)} />
        </div>
        <div className="flex gap-2">
          <Button type="submit">Filter</Button>
          {filtered ? (
            <Link href="?" className={buttonVariants({ variant: "outline" })}>
              Clear
            </Link>
          ) : null}
        </div>
      </form>

      <p role="status" className="text-sm text-muted-foreground">
        {log.total === 0
          ? "No changes match these filters."
          : `${log.total} ${log.total === 1 ? "change" : "changes"}${log.pageCount > 1 ? `, page ${log.page} of ${log.pageCount}` : ""}.`}
      </p>

      {log.rows.length > 0 ? (
        <div className="overflow-x-auto rounded-md border">
          <Table>
            <TableCaption className="sr-only">Audit log, newest first</TableCaption>
            <TableHeader>
              <TableRow>
                <TableHead scope="col">When</TableHead>
                <TableHead scope="col">Who</TableHead>
                <TableHead scope="col">Action</TableHead>
                <TableHead scope="col">Entity</TableHead>
                <TableHead scope="col">Session</TableHead>
                <TableHead scope="col">Reason and details</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {log.rows.map((r) => (
                <TableRow key={r.id} className="align-top">
                  <TableCell className="whitespace-nowrap">
                    <time dateTime={r.createdAt.toISOString()}>{WHEN.format(r.createdAt)}</time>
                  </TableCell>
                  <TableCell>{r.actor ?? <span className="text-muted-foreground">System or deleted user</span>}</TableCell>
                  <TableCell>{actionLabel(r.action)}</TableCell>
                  <TableCell className="whitespace-nowrap">
                    {r.entityType} #{r.entityId}
                  </TableCell>
                  <TableCell>{r.session ?? "—"}</TableCell>
                  <TableCell className="max-w-md whitespace-normal">
                    {r.reason ? <p>{r.reason}</p> : null}
                    {r.details ? (
                      <details>
                        <summary className="cursor-pointer text-sm text-primary underline-offset-4 hover:underline">
                          Details
                        </summary>
                        <pre className="mt-2 max-h-64 overflow-auto rounded bg-muted p-2 text-xs">{r.details}</pre>
                      </details>
                    ) : null}
                    {!r.reason && !r.details ? <span className="text-muted-foreground">—</span> : null}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      ) : null}

      {log.pageCount > 1 ? (
        <nav aria-label="Audit log pages" className="flex items-center justify-between gap-4">
          {log.page > 1 ? (
            <Link href={pageHref(filters, log.page - 1)} className={buttonVariants({ variant: "outline" })}>
              Newer
            </Link>
          ) : (
            <span />
          )}
          {log.page < log.pageCount ? (
            <Link href={pageHref(filters, log.page + 1)} className={buttonVariants({ variant: "outline" })}>
              Older
            </Link>
          ) : null}
        </nav>
      ) : null}
    </div>
  );
}
