// ============================================
// T049: WindowList Component
// US2: Admin Opens Admission Window
// ============================================

"use client";

import { useState, useTransition, useCallback } from "react";
import { format } from "date-fns";
import { Plus, MoreHorizontal, AlertCircle, Play, Square, XCircle } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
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
  listWindows,
  updateWindowStatus,
  type WindowListItem,
} from "@/app/(dashboard)/dashboard/admin/admissions/windows/actions";
import { validWindowTransitions } from "@/lib/validations/admission-window";
import { WindowForm } from "./WindowForm";

// Types for dropdown data
type ProgramOption = { id: number; name: string; code: string };
type SessionOption = { id: number; name: string };

interface WindowListProps {
  initialData?: WindowListItem[];
  programs: ProgramOption[];
  sessions: SessionOption[];
}

const statusColors: Record<string, string> = {
  DRAFT: "bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-300",
  OPEN: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-300",
  CLOSED: "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-300",
  CANCELLED: "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-300",
};

const statusTransitionLabels: Record<string, { label: string; icon: typeof Play }> = {
  OPEN: { label: "Open Window", icon: Play },
  CLOSED: { label: "Close Window", icon: Square },
  CANCELLED: { label: "Cancel Window", icon: XCircle },
};

export function WindowList({
  initialData,
  programs,
  sessions,
}: WindowListProps) {
  const [windows, setWindows] = useState<WindowListItem[]>(initialData ?? []);
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingWindow, setEditingWindow] = useState<WindowListItem | null>(null);

  // Confirmation dialog state
  const [confirmAction, setConfirmAction] = useState<{
    windowId: number;
    windowName: string;
    newStatus: "OPEN" | "CLOSED" | "CANCELLED";
  } | null>(null);
  const [transitionResult, setTransitionResult] = useState<string | null>(null);

  const refreshData = useCallback(() => {
    startTransition(async () => {
      const result = await listWindows();
      if (result.success) {
        setWindows(result.data);
        setError(null);
      } else {
        setError(result.error);
      }
    });
  }, []);

  const handleStatusTransition = useCallback(
    (windowId: number, windowName: string, newStatus: "OPEN" | "CLOSED" | "CANCELLED") => {
      setConfirmAction({ windowId, windowName, newStatus });
    },
    []
  );

  const executeStatusTransition = useCallback(() => {
    if (!confirmAction) return;

    startTransition(async () => {
      const result = await updateWindowStatus({
        id: confirmAction.windowId,
        status: confirmAction.newStatus,
      });

      if (result.success) {
        const messages: string[] = [];
        if (result.data.applicationsRejected && result.data.applicationsRejected > 0) {
          messages.push(
            `${result.data.applicationsRejected} pending application(s) were auto-rejected.`
          );
        }
        if (result.data.warning) {
          messages.push(result.data.warning);
        }
        if (messages.length > 0) {
          setTransitionResult(messages.join(" "));
        }
        refreshData();
      } else {
        setError(result.error);
      }
      setConfirmAction(null);
    });
  }, [confirmAction, refreshData]);

  const handleEdit = useCallback((window: WindowListItem) => {
    setEditingWindow(window);
    setDialogOpen(true);
  }, []);

  const handleCreate = useCallback(() => {
    setEditingWindow(null);
    setDialogOpen(true);
  }, []);

  const handleDialogClose = useCallback(
    (success?: boolean) => {
      setDialogOpen(false);
      setEditingWindow(null);
      if (success) {
        refreshData();
      }
    },
    [refreshData]
  );

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Admission Windows</h2>
          <p className="text-muted-foreground">
            Manage admission windows for program and discipline combinations.
          </p>
        </div>
        <Button onClick={handleCreate} disabled={isPending}>
          <Plus className="mr-2 h-4 w-4" />
          New Window
        </Button>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {transitionResult && (
        <Alert>
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>
            {transitionResult}
            <Button
              variant="ghost"
              size="sm"
              className="ml-2 h-auto p-0 text-xs underline"
              onClick={() => setTransitionResult(null)}
            >
              Dismiss
            </Button>
          </AlertDescription>
        </Alert>
      )}

      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Program</TableHead>
              <TableHead>Discipline</TableHead>
              <TableHead>Session</TableHead>
              <TableHead>Dates</TableHead>
              <TableHead className="text-center">Seats</TableHead>
              <TableHead className="text-center">Apps</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="w-[70px]" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {windows.length === 0 ? (
              <TableRow>
                <TableCell colSpan={8} className="h-24 text-center">
                  No admission windows found. Create one to get started.
                </TableCell>
              </TableRow>
            ) : (
              windows.map((w) => {
                const allowed = validWindowTransitions[w.status] ?? [];
                const windowName = `${w.program.code} - ${w.discipline.code} (${w.session.name})`;

                return (
                  <TableRow key={w.id}>
                    <TableCell className="font-medium">{w.program.name}</TableCell>
                    <TableCell>{w.discipline.name}</TableCell>
                    <TableCell>{w.session.name}</TableCell>
                    <TableCell className="text-sm">
                      {format(new Date(w.startDate), "MMM d, yyyy")} —{" "}
                      {format(new Date(w.endDate), "MMM d, yyyy")}
                    </TableCell>
                    <TableCell className="text-center">
                      {w.maxSeats !== null ? (
                        <span>
                          {w.approvedCount}/{w.maxSeats}
                        </span>
                      ) : (
                        <span className="text-muted-foreground">Unlimited</span>
                      )}
                    </TableCell>
                    <TableCell className="text-center">{w.applicationCount}</TableCell>
                    <TableCell>
                      <Badge
                        variant="outline"
                        className={statusColors[w.status] ?? ""}
                      >
                        {w.status}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" className="h-8 w-8 p-0" disabled={isPending}>
                            <MoreHorizontal className="h-4 w-4" />
                            <span className="sr-only">Actions for {windowName}</span>
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          {w.status === "DRAFT" && (
                            <DropdownMenuItem onClick={() => handleEdit(w)}>
                              Edit Details
                            </DropdownMenuItem>
                          )}
                          <DropdownMenuItem asChild>
                            <a href={`/dashboard/admin/admissions/windows/${w.id}`}>
                              View Details
                            </a>
                          </DropdownMenuItem>
                          {allowed.length > 0 && <DropdownMenuSeparator />}
                          {allowed.map((targetStatus) => {
                            const info =
                              statusTransitionLabels[targetStatus];
                            if (!info) return null;
                            const Icon = info.icon;
                            return (
                              <DropdownMenuItem
                                key={targetStatus}
                                onClick={() =>
                                  handleStatusTransition(
                                    w.id,
                                    windowName,
                                    targetStatus as "OPEN" | "CLOSED" | "CANCELLED"
                                  )
                                }
                              >
                                <Icon className="mr-2 h-4 w-4" />
                                {info.label}
                              </DropdownMenuItem>
                            );
                          })}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>

      {/* Status Transition Confirmation Dialog */}
      <AlertDialog
        open={!!confirmAction}
        onOpenChange={() => setConfirmAction(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {confirmAction &&
                `${statusTransitionLabels[confirmAction.newStatus]?.label}?`}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {confirmAction?.newStatus === "CANCELLED"
                ? `This will cancel "${confirmAction.windowName}" and automatically reject all pending applications. This action cannot be undone.`
                : confirmAction?.newStatus === "OPEN"
                  ? `This will open "${confirmAction?.windowName}" for student applications.`
                  : `This will close "${confirmAction?.windowName}". No new applications will be accepted.`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isPending}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={executeStatusTransition}
              disabled={isPending}
              className={
                confirmAction?.newStatus === "CANCELLED"
                  ? "bg-destructive text-destructive-foreground hover:bg-destructive/90"
                  : ""
              }
            >
              {isPending ? "Processing..." : "Confirm"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Create/Edit Form Dialog */}
      <WindowForm
        open={dialogOpen}
        window={editingWindow}
        programs={programs}
        sessions={sessions}
        onClose={handleDialogClose}
      />
    </div>
  );
}
