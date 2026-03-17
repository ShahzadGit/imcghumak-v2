// ============================================
// T133, T134: StudentStatusDialog Component
// Student status management with transition validation
// and unusual transition warning/override
// ============================================

"use client";

import { useState, useTransition } from "react";
import { Loader2, AlertTriangle } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";

import {
  changeStudentStatus,
  type UserWithoutPassword,
} from "@/app/(dashboard)/dashboard/admin/users/actions";
import {
  studentStatuses,
  validStatusTransitions,
  type StudentStatusType,
} from "@/lib/validations/user";

// Status display config
const statusDisplayNames: Record<StudentStatusType, string> = {
  APPLICANT: "Applicant",
  ADMITTED: "Admitted",
  ENROLLED: "Enrolled",
  SUSPENDED: "Suspended",
  WITHDRAWN: "Withdrawn",
  EXPELLED: "Expelled",
  REJECTED: "Rejected",
  GRADUATED: "Graduated",
};

const statusBadgeVariants: Record<
  StudentStatusType,
  "default" | "secondary" | "destructive" | "outline"
> = {
  APPLICANT: "outline",
  ADMITTED: "secondary",
  ENROLLED: "default",
  SUSPENDED: "destructive",
  WITHDRAWN: "outline",
  EXPELLED: "destructive",
  REJECTED: "destructive",
  GRADUATED: "default",
};

interface StudentStatusDialogProps {
  open: boolean;
  user: UserWithoutPassword | null;
  onClose: (success?: boolean) => void;
}

export function StudentStatusDialog({
  open,
  user,
  onClose,
}: StudentStatusDialogProps) {
  const [selectedStatus, setSelectedStatus] = useState<string>("");
  const [showWarning, setShowWarning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const currentStatus = (user?.student?.status ?? "APPLICANT") as StudentStatusType;
  const allowedStatuses = validStatusTransitions[currentStatus] || [];

  const handleStatusChange = (value: string) => {
    setSelectedStatus(value);
    setShowWarning(false);
    setError(null);
  };

  const handleSubmit = () => {
    if (!user?.student || !selectedStatus) return;

    startTransition(async () => {
      setError(null);

      const result = await changeStudentStatus({
        studentId: user.student!.id,
        newStatus: selectedStatus,
        forceOverride: false,
      });

      if (!result.success) {
        setError(result.error);
        return;
      }

      // T134: If unusual transition, show warning instead of completing
      if (result.data.isUnusualTransition) {
        setShowWarning(true);
        return;
      }

      handleClose(true);
    });
  };

  // T134: Force override for unusual transitions
  const handleForceOverride = () => {
    if (!user?.student || !selectedStatus) return;

    startTransition(async () => {
      setError(null);

      const result = await changeStudentStatus({
        studentId: user.student!.id,
        newStatus: selectedStatus,
        forceOverride: true,
      });

      if (!result.success) {
        setError(result.error);
        return;
      }

      handleClose(true);
    });
  };

  const handleClose = (success?: boolean) => {
    setSelectedStatus("");
    setShowWarning(false);
    setError(null);
    onClose(success);
  };

  const isUnusualTransition =
    selectedStatus && !allowedStatuses.includes(selectedStatus as StudentStatusType);

  return (
    <Dialog open={open} onOpenChange={(o) => !o && handleClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Change Student Status</DialogTitle>
          <DialogDescription>
            Update the status for{" "}
            <strong>{user?.name || user?.email}</strong>
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2">
          {/* Current status display */}
          <div className="flex items-center gap-2">
            <span className="text-sm text-muted-foreground">Current status:</span>
            <Badge variant={statusBadgeVariants[currentStatus]}>
              {statusDisplayNames[currentStatus]}
            </Badge>
          </div>

          {/* Status select */}
          <div className="space-y-2">
            <label htmlFor="new-status" className="text-sm font-medium">
              New Status
            </label>
            <Select value={selectedStatus} onValueChange={handleStatusChange}>
              <SelectTrigger id="new-status">
                <SelectValue placeholder="Select new status" />
              </SelectTrigger>
              <SelectContent>
                {studentStatuses
                  .filter((s) => s !== currentStatus)
                  .map((status) => {
                    const isAllowed = allowedStatuses.includes(status);
                    return (
                      <SelectItem key={status} value={status}>
                        <span className="flex items-center gap-2">
                          {statusDisplayNames[status]}
                          {!isAllowed && (
                            <span className="text-xs text-muted-foreground">
                              (unusual)
                            </span>
                          )}
                        </span>
                      </SelectItem>
                    );
                  })}
              </SelectContent>
            </Select>
          </div>

          {/* Allowed transitions hint */}
          {allowedStatuses.length > 0 && (
            <p className="text-xs text-muted-foreground">
              Standard transitions:{" "}
              {allowedStatuses.map((s) => statusDisplayNames[s]).join(", ")}
            </p>
          )}
          {allowedStatuses.length === 0 && (
            <p className="text-xs text-muted-foreground">
              This is a terminal status. Any transition will be unusual.
            </p>
          )}

          {/* T134: Unusual transition warning */}
          {showWarning && (
            <Alert variant="destructive">
              <AlertTriangle className="h-4 w-4" />
              <AlertDescription>
                <strong>Unusual transition:</strong>{" "}
                {statusDisplayNames[currentStatus]} &rarr;{" "}
                {statusDisplayNames[selectedStatus as StudentStatusType]} is not
                a standard transition. Are you sure you want to override?
              </AlertDescription>
            </Alert>
          )}

          {/* Error display */}
          {error && (
            <Alert variant="destructive">
              <AlertTriangle className="h-4 w-4" />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}
        </div>

        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => handleClose()}
            disabled={isPending}
          >
            Cancel
          </Button>
          {showWarning ? (
            <Button
              variant="destructive"
              onClick={handleForceOverride}
              disabled={isPending}
            >
              {isPending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Processing...
                </>
              ) : (
                "Override & Confirm"
              )}
            </Button>
          ) : (
            <Button
              onClick={handleSubmit}
              disabled={isPending || !selectedStatus}
            >
              {isPending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Processing...
                </>
              ) : isUnusualTransition ? (
                "Submit (Unusual)"
              ) : (
                "Change Status"
              )}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
