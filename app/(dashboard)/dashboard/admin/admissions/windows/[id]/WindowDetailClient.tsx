// ============================================
// T051: Window Detail Client Component
// US2: Admin Opens Admission Window
// ============================================

"use client";

import { useState, useTransition, useCallback } from "react";
import { useRouter } from "next/navigation";
import { format } from "date-fns";
import {
  ArrowLeft,
  AlertCircle,
  Users,
  Clock,
  CheckCircle2,
  XCircle,
  Play,
  Square,
} from "lucide-react";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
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
  updateWindowStatus,
  type WindowDetail,
} from "@/app/(dashboard)/dashboard/admin/admissions/windows/actions";
import { validWindowTransitions } from "@/lib/validations/admission-window";

const statusColors: Record<string, string> = {
  DRAFT: "bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-300",
  OPEN: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-300",
  CLOSED: "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-300",
  CANCELLED: "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-300",
};

interface WindowDetailClientProps {
  window: WindowDetail;
}

export function WindowDetailClient({ window: w }: WindowDetailClientProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [resultMessage, setResultMessage] = useState<string | null>(null);
  const [confirmAction, setConfirmAction] = useState<{
    newStatus: "OPEN" | "CLOSED" | "CANCELLED";
  } | null>(null);

  const allowed = validWindowTransitions[w.status] ?? [];

  const executeTransition = useCallback(() => {
    if (!confirmAction) return;

    startTransition(async () => {
      const result = await updateWindowStatus({
        id: w.id,
        status: confirmAction.newStatus,
      });

      if (result.success) {
        const messages: string[] = [
          `Status changed from ${result.data.previousStatus} to ${result.data.newStatus}.`,
        ];
        if (result.data.applicationsRejected && result.data.applicationsRejected > 0) {
          messages.push(
            `${result.data.applicationsRejected} pending application(s) were auto-rejected.`
          );
        }
        if (result.data.warning) {
          messages.push(result.data.warning);
        }
        setResultMessage(messages.join(" "));
        setError(null);
        router.refresh();
      } else {
        setError(result.error);
      }
      setConfirmAction(null);
    });
  }, [confirmAction, w.id, router]);

  const windowName = `${w.program.name} - ${w.discipline.name} (${w.session.name})`;

  return (
    <div className="space-y-6">
      {/* Back link + header */}
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="sm" asChild>
          <Link href="/dashboard/admin/admissions/windows">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to Windows
          </Link>
        </Button>
      </div>

      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">{windowName}</h1>
          <p className="text-muted-foreground mt-1">
            Created by {w.openedBy.name ?? "Unknown"} on{" "}
            {format(new Date(w.createdAt), "MMM d, yyyy")}
          </p>
        </div>
        <Badge variant="outline" className={`text-sm px-3 py-1 ${statusColors[w.status] ?? ""}`}>
          {w.status}
        </Badge>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {resultMessage && (
        <Alert>
          <CheckCircle2 className="h-4 w-4" />
          <AlertDescription>
            {resultMessage}
            <Button
              variant="ghost"
              size="sm"
              className="ml-2 h-auto p-0 text-xs underline"
              onClick={() => setResultMessage(null)}
            >
              Dismiss
            </Button>
          </AlertDescription>
        </Alert>
      )}

      {/* Stats Cards */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Applications</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{w.applicationCount}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Pending</CardTitle>
            <Clock className="h-4 w-4 text-yellow-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{w.pendingCount}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Approved</CardTitle>
            <CheckCircle2 className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{w.approvedCount}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Rejected</CardTitle>
            <XCircle className="h-4 w-4 text-red-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{w.rejectedCount}</div>
          </CardContent>
        </Card>
      </div>

      {/* Window Information */}
      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Window Details</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Program</span>
              <span className="font-medium">{w.program.name} ({w.program.code})</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Discipline</span>
              <span className="font-medium">{w.discipline.name} ({w.discipline.code})</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Session</span>
              <span className="font-medium">{w.session.name}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Max Seats</span>
              <span className="font-medium">
                {w.maxSeats !== null ? w.maxSeats : "Unlimited"}
              </span>
            </div>
            {w.availableSeats !== null && (
              <div className="flex justify-between">
                <span className="text-muted-foreground">Available Seats</span>
                <span className="font-medium">
                  {w.availableSeats > 0 ? w.availableSeats : "Full"}
                </span>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Dates & Actions</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Start Date</span>
              <span className="font-medium">
                {format(new Date(w.startDate), "MMM d, yyyy")}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">End Date</span>
              <span className="font-medium">
                {format(new Date(w.endDate), "MMM d, yyyy")}
              </span>
            </div>

            {allowed.length > 0 && (
              <div className="pt-4 space-y-2">
                <p className="text-sm font-medium text-muted-foreground">Status Actions</p>
                <div className="flex flex-wrap gap-2">
                  {allowed.includes("OPEN") && (
                    <Button
                      size="sm"
                      onClick={() => setConfirmAction({ newStatus: "OPEN" })}
                      disabled={isPending}
                    >
                      <Play className="mr-2 h-4 w-4" />
                      Open Window
                    </Button>
                  )}
                  {allowed.includes("CLOSED") && (
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => setConfirmAction({ newStatus: "CLOSED" })}
                      disabled={isPending}
                    >
                      <Square className="mr-2 h-4 w-4" />
                      Close Window
                    </Button>
                  )}
                  {allowed.includes("CANCELLED") && (
                    <Button
                      size="sm"
                      variant="destructive"
                      onClick={() => setConfirmAction({ newStatus: "CANCELLED" })}
                      disabled={isPending}
                    >
                      <XCircle className="mr-2 h-4 w-4" />
                      Cancel Window
                    </Button>
                  )}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Confirmation Dialog */}
      <AlertDialog
        open={!!confirmAction}
        onOpenChange={() => setConfirmAction(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {confirmAction?.newStatus === "OPEN" && "Open this admission window?"}
              {confirmAction?.newStatus === "CLOSED" && "Close this admission window?"}
              {confirmAction?.newStatus === "CANCELLED" && "Cancel this admission window?"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {confirmAction?.newStatus === "CANCELLED"
                ? `This will cancel "${windowName}" and automatically reject all ${w.pendingCount} pending application(s). This action cannot be undone.`
                : confirmAction?.newStatus === "OPEN"
                  ? `This will open "${windowName}" for student applications.`
                  : `This will close "${windowName}". No new applications will be accepted.`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isPending}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={executeTransition}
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
    </div>
  );
}
