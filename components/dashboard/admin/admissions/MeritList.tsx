// ============================================
// T079: MeritList Component
// US7: Merit list table with rank, marks, approve top N, individual overrides
// ============================================

"use client";

import { useState, useTransition } from "react";
import { format } from "date-fns";
import { CheckCircle, XCircle, Trophy, Users } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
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
import { Alert, AlertDescription } from "@/components/ui/alert";

import {
  approveTopN,
  meritOverride,
  type MeritListResult,
  type MeritListEntry,
} from "@/app/(dashboard)/dashboard/admin/admissions/merit/actions";

// ============================================
// Status colors
// ============================================

const statusColors: Record<string, string> = {
  PENDING:
    "bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-300",
  APPROVED:
    "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-300",
  REJECTED: "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-300",
};

// ============================================
// Props
// ============================================

interface MeritListProps {
  data: MeritListResult;
  onRefresh: () => void;
}

// ============================================
// Component
// ============================================

export function MeritList({ data, onRefresh }: MeritListProps) {
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [resultMessage, setResultMessage] = useState<string | null>(null);

  // Approve Top N state
  const [topNCount, setTopNCount] = useState<number>(data.maxSeats ?? 60);
  const [topNRemarks, setTopNRemarks] = useState("");
  const [showTopNDialog, setShowTopNDialog] = useState(false);

  // Individual override state
  const [overrideEntry, setOverrideEntry] = useState<MeritListEntry | null>(
    null
  );
  const [overrideAction, setOverrideAction] = useState<
    "APPROVED" | "REJECTED"
  >("APPROVED");
  const [overrideRemarks, setOverrideRemarks] = useState("");
  const [showOverrideDialog, setShowOverrideDialog] = useState(false);

  // ============================================
  // Approve Top N handler
  // ============================================

  function handleApproveTopN() {
    setError(null);
    setResultMessage(null);
    startTransition(async () => {
      const result = await approveTopN({
        windowId: data.windowId,
        count: topNCount,
        remarks: topNRemarks || undefined,
      });

      if (result.success) {
        const msg = `${result.data.processed} approved${
          result.data.skipped > 0
            ? `, ${result.data.skipped} skipped (already processed)`
            : ""
        }`;
        setResultMessage(
          result.data.warning ? `${msg}. ${result.data.warning}` : msg
        );
        setTopNRemarks("");
        setShowTopNDialog(false);
        onRefresh();
      } else {
        setError(result.error);
        setShowTopNDialog(false);
      }
    });
  }

  // ============================================
  // Individual override handler
  // ============================================

  function handleOverride() {
    if (!overrideEntry) return;
    setError(null);
    setResultMessage(null);
    startTransition(async () => {
      const result = await meritOverride({
        applicationId: overrideEntry.applicationId,
        action: overrideAction,
        remarks: overrideRemarks || undefined,
      });

      if (result.success) {
        setResultMessage(
          `Application ${overrideAction.toLowerCase()}${
            result.data.warning ? `. ${result.data.warning}` : ""
          }`
        );
        setOverrideRemarks("");
        setShowOverrideDialog(false);
        setOverrideEntry(null);
        onRefresh();
      } else {
        setError(result.error);
        setShowOverrideDialog(false);
      }
    });
  }

  function openOverrideDialog(
    entry: MeritListEntry,
    action: "APPROVED" | "REJECTED"
  ) {
    setOverrideEntry(entry);
    setOverrideAction(action);
    setOverrideRemarks("");
    setShowOverrideDialog(true);
  }

  // ============================================
  // Summary stats
  // ============================================

  const pendingInTopN = data.entries
    .slice(0, topNCount)
    .filter((e) => e.status === "PENDING").length;

  return (
    <div className="space-y-6">
      {/* Summary Stats */}
      <div className="grid gap-4 md:grid-cols-4">
        <div className="rounded-lg border p-4">
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 text-muted-foreground" />
            <span className="text-sm font-medium text-muted-foreground">
              Total Applicants
            </span>
          </div>
          <p className="mt-1 text-2xl font-bold">{data.entries.length}</p>
        </div>
        <div className="rounded-lg border p-4">
          <div className="flex items-center gap-2">
            <span className="text-sm font-medium text-muted-foreground">
              Pending
            </span>
          </div>
          <p className="mt-1 text-2xl font-bold text-yellow-600">
            {data.totalPending}
          </p>
        </div>
        <div className="rounded-lg border p-4">
          <div className="flex items-center gap-2">
            <span className="text-sm font-medium text-muted-foreground">
              Approved
            </span>
          </div>
          <p className="mt-1 text-2xl font-bold text-green-600">
            {data.totalApproved}
          </p>
        </div>
        <div className="rounded-lg border p-4">
          <div className="flex items-center gap-2">
            <span className="text-sm font-medium text-muted-foreground">
              Rejected
            </span>
          </div>
          <p className="mt-1 text-2xl font-bold text-red-600">
            {data.totalRejected}
          </p>
        </div>
      </div>

      {/* Approve Top N Controls */}
      {data.totalPending > 0 && (
        <div className="flex flex-wrap items-end gap-4 rounded-lg border p-4">
          <div className="space-y-1.5">
            <Label htmlFor="topN">Approve Top</Label>
            <Input
              id="topN"
              type="number"
              min={1}
              max={data.entries.length}
              value={topNCount}
              onChange={(e) =>
                setTopNCount(Math.max(1, parseInt(e.target.value) || 1))
              }
              className="w-24"
            />
          </div>
          <div className="text-sm text-muted-foreground self-center">
            {data.maxSeats !== null && (
              <span>Max seats: {data.maxSeats} | </span>
            )}
            {pendingInTopN} pending in top {topNCount}
          </div>
          <Button
            onClick={() => setShowTopNDialog(true)}
            disabled={isPending || pendingInTopN === 0}
            className="gap-2"
          >
            <Trophy className="h-4 w-4" />
            Approve Top {topNCount}
          </Button>
        </div>
      )}

      {/* Feedback messages */}
      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {resultMessage && (
        <Alert>
          <AlertDescription>{resultMessage}</AlertDescription>
        </Alert>
      )}

      {/* Merit List Table */}
      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-16">Rank</TableHead>
              <TableHead>Name</TableHead>
              <TableHead>CNIC</TableHead>
              <TableHead className="text-right">Marks</TableHead>
              <TableHead className="text-right">Total</TableHead>
              <TableHead className="text-right">%</TableHead>
              <TableHead>Degree</TableHead>
              <TableHead className="w-12 text-center">Pref</TableHead>
              <TableHead>Date</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Source</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {data.entries.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={12}
                  className="h-24 text-center text-muted-foreground"
                >
                  No applications found for this window.
                </TableCell>
              </TableRow>
            ) : (
              data.entries.map((entry) => (
                <TableRow
                  key={entry.applicationId}
                  className={
                    entry.status === "APPROVED"
                      ? "bg-green-50 dark:bg-green-950/20"
                      : entry.status === "REJECTED"
                        ? "bg-red-50/50 dark:bg-red-950/10"
                        : ""
                  }
                >
                  <TableCell className="font-bold text-center">
                    {entry.rank}
                  </TableCell>
                  <TableCell className="font-medium">
                    {entry.fullName}
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground">
                    {entry.cnic || "—"}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {entry.marksObtained !== null ? entry.marksObtained : "N/A"}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {entry.totalMarks !== null ? entry.totalMarks : "N/A"}
                  </TableCell>
                  <TableCell className="text-right tabular-nums font-medium">
                    {entry.percentage !== null
                      ? `${entry.percentage.toFixed(1)}%`
                      : "N/A"}
                  </TableCell>
                  <TableCell className="text-sm">
                    {entry.degreeName || "—"}
                  </TableCell>
                  <TableCell className="text-center">
                    {entry.preferenceOrder}
                  </TableCell>
                  <TableCell className="text-sm">
                    {format(new Date(entry.applicationDate), "dd MMM yyyy")}
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant="outline"
                      className={statusColors[entry.status] || ""}
                    >
                      {entry.status}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <Badge variant="secondary" className="text-xs">
                      {entry.source}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-1">
                      {entry.status === "PENDING" && (
                        <>
                          <Button
                            size="sm"
                            variant="ghost"
                            className="h-7 w-7 p-0 text-green-600 hover:text-green-700 hover:bg-green-50"
                            onClick={() =>
                              openOverrideDialog(entry, "APPROVED")
                            }
                            disabled={isPending}
                            title="Approve"
                          >
                            <CheckCircle className="h-4 w-4" />
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            className="h-7 w-7 p-0 text-red-600 hover:text-red-700 hover:bg-red-50"
                            onClick={() =>
                              openOverrideDialog(entry, "REJECTED")
                            }
                            disabled={isPending}
                            title="Reject"
                          >
                            <XCircle className="h-4 w-4" />
                          </Button>
                        </>
                      )}
                      {entry.status !== "PENDING" && (
                        <span className="text-xs text-muted-foreground">
                          {entry.decisionDate
                            ? format(
                                new Date(entry.decisionDate),
                                "dd MMM"
                              )
                            : "—"}
                        </span>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {/* Approve Top N Confirmation Dialog */}
      <AlertDialog open={showTopNDialog} onOpenChange={setShowTopNDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Approve Top {topNCount} Applicants</AlertDialogTitle>
            <AlertDialogDescription>
              {pendingInTopN} PENDING application(s) in the top {topNCount}{" "}
              ranks will be approved. Already-processed applications will be
              skipped. This action cannot be easily undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="py-2">
            <Label htmlFor="topNRemarks">Remarks (optional)</Label>
            <Textarea
              id="topNRemarks"
              value={topNRemarks}
              onChange={(e) => setTopNRemarks(e.target.value)}
              placeholder="Approval remarks..."
              className="mt-1.5"
              rows={2}
            />
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isPending}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleApproveTopN}
              disabled={isPending}
              className="bg-green-600 hover:bg-green-700"
            >
              {isPending ? "Processing..." : `Approve ${pendingInTopN}`}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Individual Override Dialog */}
      <AlertDialog
        open={showOverrideDialog}
        onOpenChange={setShowOverrideDialog}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {overrideAction === "APPROVED" ? "Approve" : "Reject"} Application
            </AlertDialogTitle>
            <AlertDialogDescription>
              {overrideEntry && (
                <>
                  <strong>{overrideEntry.fullName}</strong> — Rank #
                  {overrideEntry.rank}
                  {overrideEntry.percentage !== null && (
                    <> ({overrideEntry.percentage.toFixed(1)}%)</>
                  )}
                  <br />
                  This will{" "}
                  {overrideAction === "APPROVED" ? "approve" : "reject"} this
                  application.
                </>
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="py-2">
            <Label htmlFor="overrideRemarks">
              Remarks{overrideAction === "REJECTED" ? "" : " (optional)"}
            </Label>
            <Textarea
              id="overrideRemarks"
              value={overrideRemarks}
              onChange={(e) => setOverrideRemarks(e.target.value)}
              placeholder={
                overrideAction === "APPROVED"
                  ? "Approval remarks..."
                  : "Reason for rejection..."
              }
              className="mt-1.5"
              rows={2}
            />
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isPending}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleOverride}
              disabled={isPending}
              className={
                overrideAction === "APPROVED"
                  ? "bg-green-600 hover:bg-green-700"
                  : "bg-red-600 hover:bg-red-700"
              }
            >
              {isPending
                ? "Processing..."
                : overrideAction === "APPROVED"
                  ? "Approve"
                  : "Reject"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
