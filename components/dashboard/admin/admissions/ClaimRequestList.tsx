// ============================================
// T075: ClaimRequestList Component (US5A)
// Admin views and manages profile claim requests
// ============================================

"use client";

import { useState, useTransition } from "react";
import { format } from "date-fns";
import { Loader2, CheckCircle2, XCircle, AlertCircle, UserCheck, UserX } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Alert, AlertDescription } from "@/components/ui/alert";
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

import {
  listClaimRequests,
  approveClaim,
  rejectClaim,
  type ClaimRequestItem,
} from "@/app/(dashboard)/dashboard/admin/admissions/claims/actions";

// ============================================
// Status badges
// ============================================

const statusColors: Record<string, string> = {
  PENDING: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-300",
  APPROVED: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-300",
  REJECTED: "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-300",
};

// ============================================
// Props
// ============================================

interface ClaimRequestListProps {
  initialClaims: ClaimRequestItem[];
}

// ============================================
// Component
// ============================================

export function ClaimRequestList({ initialClaims }: ClaimRequestListProps) {
  const [claims, setClaims] = useState(initialClaims);
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<string>("PENDING");

  // Confirmation dialogs
  const [confirmAction, setConfirmAction] = useState<{
    type: "approve" | "reject";
    claim: ClaimRequestItem;
  } | null>(null);

  const refreshClaims = async (filter?: string) => {
    const filterVal = (filter ?? statusFilter) as "PENDING" | "APPROVED" | "REJECTED" | "ALL";
    const result = await listClaimRequests(filterVal);
    if (result.success) {
      setClaims(result.data);
    }
  };

  const handleStatusFilter = (value: string) => {
    setStatusFilter(value);
    startTransition(async () => {
      await refreshClaims(value);
    });
  };

  const handleApprove = (claim: ClaimRequestItem) => {
    setConfirmAction({ type: "approve", claim });
  };

  const handleReject = (claim: ClaimRequestItem) => {
    setConfirmAction({ type: "reject", claim });
  };

  const executeAction = () => {
    if (!confirmAction) return;

    setError(null);
    setSuccessMsg(null);

    startTransition(async () => {
      if (confirmAction.type === "approve") {
        const result = await approveClaim(confirmAction.claim.id);
        if (result.success) {
          setSuccessMsg(
            `Claim approved — ${confirmAction.claim.targetStudent.fullName}'s profile linked to ${confirmAction.claim.claimant.name}`
          );
        } else {
          setError(result.error);
        }
      } else {
        const result = await rejectClaim(confirmAction.claim.id);
        if (result.success) {
          setSuccessMsg(
            `Claim rejected — A new student profile was created for ${confirmAction.claim.claimant.name}`
          );
        } else {
          setError(result.error);
        }
      }

      setConfirmAction(null);
      await refreshClaims();
    });
  };

  return (
    <div className="space-y-4">
      {/* Filters */}
      <div className="flex items-center gap-4">
        <Select value={statusFilter} onValueChange={handleStatusFilter}>
          <SelectTrigger className="w-[180px]">
            <SelectValue placeholder="Filter by status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All Claims</SelectItem>
            <SelectItem value="PENDING">Pending</SelectItem>
            <SelectItem value="APPROVED">Approved</SelectItem>
            <SelectItem value="REJECTED">Rejected</SelectItem>
          </SelectContent>
        </Select>
        {isPending && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />}
      </div>

      {/* Messages */}
      {error && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
      {successMsg && (
        <Alert className="border-green-200 bg-green-50">
          <CheckCircle2 className="h-4 w-4 text-green-600" />
          <AlertDescription className="text-green-800">{successMsg}</AlertDescription>
        </Alert>
      )}

      {/* Table */}
      {claims.length === 0 ? (
        <div className="rounded-lg border p-8 text-center text-muted-foreground">
          No claim requests found
        </div>
      ) : (
        <div className="rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Claimant</TableHead>
                <TableHead>Target Student</TableHead>
                <TableHead>CNIC</TableHead>
                <TableHead className="text-center">Apps</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Requested</TableHead>
                <TableHead>Reviewed By</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {claims.map((claim) => (
                <TableRow key={claim.id}>
                  <TableCell>
                    <div>
                      <p className="font-medium">{claim.claimant.name}</p>
                      <p className="text-xs text-muted-foreground">{claim.claimant.email}</p>
                    </div>
                  </TableCell>
                  <TableCell className="font-medium">
                    {claim.targetStudent.fullName}
                  </TableCell>
                  <TableCell className="font-mono text-sm">
                    {claim.targetStudent.cnic || "—"}
                  </TableCell>
                  <TableCell className="text-center">
                    {claim.targetStudent.applicationCount}
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant="secondary"
                      className={statusColors[claim.status] || ""}
                    >
                      {claim.status}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-sm">
                    {format(new Date(claim.requestedAt), "MMM d, yyyy")}
                  </TableCell>
                  <TableCell className="text-sm">
                    {claim.reviewedBy
                      ? `${claim.reviewedBy.name} — ${claim.reviewedAt ? format(new Date(claim.reviewedAt), "MMM d") : ""}`
                      : "—"}
                  </TableCell>
                  <TableCell className="text-right">
                    {claim.status === "PENDING" ? (
                      <div className="flex justify-end gap-1">
                        <Button
                          size="sm"
                          variant="outline"
                          className="text-green-600 hover:text-green-700 hover:bg-green-50"
                          onClick={() => handleApprove(claim)}
                          disabled={isPending}
                        >
                          <UserCheck className="mr-1 h-3 w-3" />
                          Approve
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          className="text-red-600 hover:text-red-700 hover:bg-red-50"
                          onClick={() => handleReject(claim)}
                          disabled={isPending}
                        >
                          <UserX className="mr-1 h-3 w-3" />
                          Reject
                        </Button>
                      </div>
                    ) : (
                      <span className="text-sm text-muted-foreground">
                        {claim.status === "APPROVED" ? "Linked" : "Rejected"}
                      </span>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {/* Confirmation Dialog */}
      <AlertDialog
        open={!!confirmAction}
        onOpenChange={(open) => !open && setConfirmAction(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {confirmAction?.type === "approve"
                ? "Approve Profile Claim?"
                : "Reject Profile Claim?"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {confirmAction?.type === "approve" ? (
                <>
                  This will link <strong>{confirmAction.claim.targetStudent.fullName}</strong>
                  &apos;s profile (and all their applications) to the user account of{" "}
                  <strong>{confirmAction.claim.claimant.name}</strong> (
                  {confirmAction.claim.claimant.email}).
                  <br />
                  <br />
                  Any other pending claims for this student will be automatically rejected.
                </>
              ) : (
                <>
                  This will reject the claim from{" "}
                  <strong>{confirmAction?.claim.claimant.name}</strong>.
                  <br />
                  <br />
                  A new empty student profile will be created for them so they can apply
                  independently.
                </>
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isPending}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={executeAction}
              disabled={isPending}
              className={
                confirmAction?.type === "reject"
                  ? "bg-red-600 hover:bg-red-700"
                  : ""
              }
            >
              {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {confirmAction?.type === "approve" ? "Approve & Link" : "Reject & Create Profile"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
