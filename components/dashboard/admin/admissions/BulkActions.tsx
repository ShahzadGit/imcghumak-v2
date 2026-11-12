// ============================================
// T069/T105-T108: BulkActions Component
// US6: Preference-aware bulk approve/reject with concurrency safety
// ============================================

"use client";

import { useState, useTransition, useMemo } from "react";
import { CheckCircle, XCircle } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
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
  bulkApprove,
  bulkReject,
  type GroupedApplicantItem,
} from "@/app/(dashboard)/dashboard/admin/admissions/applications/actions";

interface BulkActionsProps {
  selectedIds: string[]; // all application IDs from selected students
  onComplete: () => void;
  windowSelected?: boolean;
  groupedItems?: GroupedApplicantItem[]; // grouped data for preference-aware selection
  selectedStudentIds?: Set<string>; // which students are selected
}

export function BulkActions({
  selectedIds,
  onComplete,
  windowSelected = true,
  groupedItems = [],
  selectedStudentIds = new Set(),
}: BulkActionsProps) {
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [warning, setWarning] = useState<string | null>(null);
  const [resultMessage, setResultMessage] = useState<string | null>(null);
  const [remarks, setRemarks] = useState("");

  const [approveOpen, setApproveOpen] = useState(false);
  const [rejectOpen, setRejectOpen] = useState(false);

  // T106: Auto-select only preferenceOrder=1 for bulk approve
  const approveSelection = useMemo(() => {
    if (!groupedItems.length || !selectedStudentIds.size) {
      return { ids: selectedIds, firstChoiceCount: selectedIds.length, excludedCount: 0 };
    }

    const firstChoiceIds: string[] = [];
    let excludedCount = 0;

    for (const item of groupedItems) {
      if (!selectedStudentIds.has(item.studentId)) continue;
      const firstChoice = item.choices.find(
        (c) => c.preferenceOrder === 1 && c.status === "PENDING"
      );
      if (firstChoice) {
        firstChoiceIds.push(firstChoice.id);
      }
      // Count excluded (non-first-choice pending)
      excludedCount += item.choices.filter(
        (c) => c.preferenceOrder !== 1 && c.status === "PENDING"
      ).length;
    }

    return { ids: firstChoiceIds, firstChoiceCount: firstChoiceIds.length, excludedCount };
  }, [groupedItems, selectedStudentIds, selectedIds]);

  // T107: Auto-select for bulk reject: preferenceOrder=1, or 2 if 1 already REJECTED
  const rejectSelection = useMemo(() => {
    if (!groupedItems.length || !selectedStudentIds.size) {
      return { ids: selectedIds, count: selectedIds.length };
    }

    const rejectIds: string[] = [];

    for (const item of groupedItems) {
      if (!selectedStudentIds.has(item.studentId)) continue;

      // Find the lowest preferenceOrder that is PENDING
      // If pref 1 is REJECTED, pick pref 2; if both REJECTED, pick pref 3
      const pendingChoices = item.choices
        .filter((c) => c.status === "PENDING")
        .sort((a, b) => a.preferenceOrder - b.preferenceOrder);

      if (pendingChoices.length > 0) {
        rejectIds.push(pendingChoices[0].id);
      }
    }

    return { ids: rejectIds, count: rejectIds.length };
  }, [groupedItems, selectedStudentIds, selectedIds]);

  const handleBulkApprove = () => {
    setError(null);
    setWarning(null);
    setResultMessage(null);
    startTransition(async () => {
      const res = await bulkApprove({
        applicationIds: approveSelection.ids,
        remarks: remarks || undefined,
      });
      if (res.success) {
        const msg = res.data.skipped
          ? `${res.data.processed} approved, ${res.data.skipped} skipped (already processed by another admin)`
          : `${res.data.processed} approved`;
        setResultMessage(msg);
        if (res.data.warning) {
          setWarning(res.data.warning);
        }
        setRemarks("");
        onComplete();
      } else {
        setError(res.error);
      }
      setApproveOpen(false);
    });
  };

  const handleBulkReject = () => {
    if (!remarks.trim()) {
      setError("Remarks are required for rejection.");
      return;
    }
    setError(null);
    setWarning(null);
    setResultMessage(null);
    startTransition(async () => {
      const res = await bulkReject({
        applicationIds: rejectSelection.ids,
        remarks,
      });
      if (res.success) {
        const msg = res.data.skipped
          ? `${res.data.processed} rejected, ${res.data.skipped} skipped (already processed by another admin)`
          : `${res.data.processed} rejected`;
        setResultMessage(msg);
        setRemarks("");
        onComplete();
      } else {
        setError(res.error);
      }
      setRejectOpen(false);
    });
  };

  const totalStudents = selectedStudentIds.size || selectedIds.length;

  return (
    <div className="flex flex-wrap items-center gap-3 rounded-md border bg-muted/50 p-3">
      <span className="text-sm font-medium">
        {totalStudents} applicant{totalStudents > 1 ? "s" : ""} selected
      </span>

      <Button
        size="sm"
        onClick={() => {
          setRemarks("");
          setApproveOpen(true);
        }}
        disabled={isPending || !windowSelected}
        title={
          !windowSelected ? "Select a specific window to enable" : undefined
        }
        className="bg-green-600 hover:bg-green-700"
      >
        <CheckCircle className="mr-1.5 h-3.5 w-3.5" />
        Bulk Approve
      </Button>

      <Button
        size="sm"
        variant="destructive"
        onClick={() => {
          setRemarks("");
          setRejectOpen(true);
        }}
        disabled={isPending || !windowSelected}
        title={
          !windowSelected ? "Select a specific window to enable" : undefined
        }
      >
        <XCircle className="mr-1.5 h-3.5 w-3.5" />
        Bulk Reject
      </Button>

      {error && (
        <Alert variant="destructive" className="ml-2 py-1 px-3">
          <AlertDescription className="text-xs">{error}</AlertDescription>
        </Alert>
      )}
      {warning && (
        <Alert className="ml-2 py-1 px-3 border-yellow-400">
          <AlertDescription className="text-xs text-yellow-700 dark:text-yellow-400">
            {warning}
          </AlertDescription>
        </Alert>
      )}
      {resultMessage && (
        <Alert className="ml-2 py-1 px-3 border-blue-400">
          <AlertDescription className="text-xs text-blue-700 dark:text-blue-400">
            {resultMessage}
          </AlertDescription>
        </Alert>
      )}

      {/* T106: Bulk Approve Dialog — preference-aware */}
      <AlertDialog open={approveOpen} onOpenChange={setApproveOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Bulk Approve</AlertDialogTitle>
            <AlertDialogDescription>
              {approveSelection.firstChoiceCount} application
              {approveSelection.firstChoiceCount > 1 ? "s" : ""} with 1st-choice
              preference will be approved.
              {approveSelection.excludedCount > 0 && (
                <>
                  {" "}
                  {approveSelection.excludedCount} applicant
                  {approveSelection.excludedCount > 1 ? "s" : ""} with 2nd/3rd
                  choice preference are excluded and must be handled
                  individually.
                </>
              )}{" "}
              Proceed?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="py-2">
            <Label htmlFor="bulk-approve-remarks">Remarks (optional)</Label>
            <Textarea
              id="bulk-approve-remarks"
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              placeholder="Optional remarks for all selected..."
              className="mt-1"
            />
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleBulkApprove}
              disabled={isPending || approveSelection.firstChoiceCount === 0}
            >
              Approve {approveSelection.firstChoiceCount}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* T107: Bulk Reject Dialog — single shared remark */}
      <AlertDialog open={rejectOpen} onOpenChange={setRejectOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Bulk Reject</AlertDialogTitle>
            <AlertDialogDescription>
              Reject {rejectSelection.count} application
              {rejectSelection.count > 1 ? "s" : ""}? A single shared remark
              will be applied to all. Remarks are required.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="py-2">
            <Label htmlFor="bulk-reject-remarks">Remarks (required)</Label>
            <Textarea
              id="bulk-reject-remarks"
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              placeholder="Reason for rejection..."
              className="mt-1"
              required
            />
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleBulkReject}
              disabled={isPending || !remarks.trim() || rejectSelection.count === 0}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Reject {rejectSelection.count}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
