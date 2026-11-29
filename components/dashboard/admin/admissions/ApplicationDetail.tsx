// ============================================
// T065/T109: ApplicationDetail Component
// US5: Full application detail with student profile,
// academic records, status history, approve/reject.
// T109: "All Applications by Student" card at top with radio buttons.
// ============================================

"use client";

import { useState, useTransition } from "react";
import { format } from "date-fns";
import {
  CheckCircle,
  XCircle,
  ArrowLeftRight,
  User,
  GraduationCap,
  Clock,
  BookOpen,
  Star,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

import {
  approveApplication,
  rejectApplication,
  reprocessApplication,
  type ApplicationDetailData,
} from "@/app/(dashboard)/dashboard/admin/admissions/applications/actions";
import { ApprovedElectivesEditor, type ElectiveSelection } from "./ApprovedElectivesEditor";

// ============================================
// Status colors
// ============================================

const statusColors: Record<string, string> = {
  PENDING:
    "bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-300",
  APPROVED:
    "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-300",
  REJECTED: "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-300",
  SUPERSEDED:
    "bg-gray-100 text-gray-500 dark:bg-gray-800 dark:text-gray-400",
};

// ============================================
// Props
// ============================================

interface ApplicationDetailProps {
  application: ApplicationDetailData;
}

export function ApplicationDetail({
  application: initialApp,
}: ApplicationDetailProps) {
  const [app, setApp] = useState(initialApp);
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [remarks, setRemarks] = useState("");
  const [reprocessStatus, setReprocessStatus] = useState<
    "APPROVED" | "REJECTED"
  >("APPROVED");

  // T109: Selected choice (radio button) — defaults to the current app's choice
  const [selectedChoiceId, setSelectedChoiceId] = useState(app.id);

  // Dialog states
  const [approveOpen, setApproveOpen] = useState(false);
  // 004-academic-setup (FR-017): elective set chosen in the approve dialog
  const [electiveSelection, setElectiveSelection] = useState<ElectiveSelection>(null);
  const [rejectOpen, setRejectOpen] = useState(false);
  const [reprocessOpen, setReprocessOpen] = useState(false);

  const selectedChoice = app.allApplicationsByStudent.find(
    (a) => a.id === selectedChoiceId
  );
  const selectedIsSuperseded = selectedChoice?.isSuperseded ?? false;
  const selectedStatus = selectedChoice?.status ?? app.status;

  const handleApprove = () => {
    setError(null);
    setSuccess(null);
    startTransition(async () => {
      const res = await approveApplication({
        applicationId: selectedChoiceId,
        remarks: remarks || undefined,
        electiveCourseIds: electiveSelection?.courseIds,
      });
      if (res.success) {
        // Update the local state — mark approved + flag other PENDING as superseded
        setApp((prev) => {
          const updated = { ...prev };
          if (selectedChoiceId === prev.id) {
            updated.status = "APPROVED";
            updated.decisionDate = new Date();
          }
          updated.allApplicationsByStudent =
            prev.allApplicationsByStudent.map((a) => {
              if (a.id === selectedChoiceId) {
                return { ...a, status: "APPROVED", isSuperseded: false };
              }
              // Other PENDING choices become superseded
              if (a.status === "PENDING") {
                return { ...a, isSuperseded: true };
              }
              return a;
            });
          return updated;
        });
        setSuccess(
          res.data.warning
            ? `Approved. Warning: ${res.data.warning}`
            : "Application approved successfully."
        );
        setRemarks("");
      } else {
        setError(res.error);
      }
      setApproveOpen(false);
    });
  };

  const handleReject = () => {
    if (!remarks.trim()) {
      setError("Remarks are required for rejection.");
      return;
    }
    setError(null);
    setSuccess(null);
    startTransition(async () => {
      const res = await rejectApplication({
        applicationId: selectedChoiceId,
        remarks,
      });
      if (res.success) {
        setApp((prev) => {
          const updated = { ...prev };
          if (selectedChoiceId === prev.id) {
            updated.status = "REJECTED";
            updated.decisionDate = new Date();
          }
          updated.allApplicationsByStudent =
            prev.allApplicationsByStudent.map((a) =>
              a.id === selectedChoiceId
                ? { ...a, status: "REJECTED" }
                : a
            );
          return updated;
        });
        setSuccess("Application rejected.");
        setRemarks("");
      } else {
        setError(res.error);
      }
      setRejectOpen(false);
    });
  };

  const handleReprocess = () => {
    setError(null);
    setSuccess(null);
    startTransition(async () => {
      const res = await reprocessApplication({
        applicationId: selectedChoiceId,
        newStatus: reprocessStatus,
        remarks: remarks || undefined,
      });
      if (res.success) {
        setApp((prev) => {
          const updated = { ...prev };
          if (selectedChoiceId === prev.id) {
            updated.status = reprocessStatus;
            updated.decisionDate = new Date();
          }
          // First update the status of the reprocessed choice
          const newApps = prev.allApplicationsByStudent.map((a) =>
            a.id === selectedChoiceId
              ? { ...a, status: reprocessStatus }
              : a
          );
          // Re-evaluate superseded: any APPROVED left means others are superseded
          const hasApproved = newApps.some((a) => a.status === "APPROVED");
          updated.allApplicationsByStudent = newApps.map((a) => ({
            ...a,
            isSuperseded:
              a.status === "PENDING" && hasApproved,
          }));
          return updated;
        });
        setSuccess(`Application reprocessed to ${reprocessStatus}.`);
        setRemarks("");
      } else {
        setError(res.error);
      }
      setReprocessOpen(false);
    });
  };

  const isSelectedProcessed =
    selectedStatus === "APPROVED" || selectedStatus === "REJECTED";

  return (
    <div className="space-y-6">
      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
      {success && (
        <Alert>
          <AlertDescription>{success}</AlertDescription>
        </Alert>
      )}

      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-semibold">{app.student.fullName}</h2>
          <p className="text-sm text-muted-foreground">
            {app.program.name} — {app.discipline.name} | Preference #
            {app.preferenceOrder}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge className={statusColors[app.status] ?? ""} variant="secondary">
            {app.status}
          </Badge>
          <Badge variant="outline">{app.source}</Badge>
        </div>
      </div>

      {/* T109: All Applications by Student — moved to TOP with radio buttons + actions */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <BookOpen className="h-4 w-4" />
            All Applications by Student
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            {app.allApplicationsByStudent.map((a) => {
              const isCurrent = a.id === app.id;
              const isSelected = a.id === selectedChoiceId;
              const displayStatus = a.isSuperseded
                ? "SUPERSEDED"
                : a.status;

              return (
                <label
                  key={a.id}
                  className={`flex items-center gap-3 rounded-md border p-3 text-sm cursor-pointer transition-colors ${
                    isSelected
                      ? "border-primary bg-primary/5"
                      : a.isSuperseded
                        ? "opacity-60"
                        : "hover:bg-muted/50"
                  }`}
                >
                  <input
                    type="radio"
                    name="selected-choice"
                    value={a.id}
                    checked={isSelected}
                    onChange={() => setSelectedChoiceId(a.id)}
                    className="h-4 w-4 accent-primary"
                  />
                  <span className="flex-1">
                    {a.windowProgram} — {a.windowDiscipline} (Pref #
                    {a.preferenceOrder})
                    {isCurrent && (
                      <span className="text-muted-foreground ml-1">
                        (current)
                      </span>
                    )}
                  </span>
                  <div className="flex items-center gap-2">
                    {a.status === "APPROVED" && (
                      <Star className="h-4 w-4 text-green-600 fill-green-600" />
                    )}
                    <Badge
                      className={statusColors[displayStatus] ?? ""}
                      variant="secondary"
                    >
                      {displayStatus}
                    </Badge>
                  </div>
                </label>
              );
            })}
          </div>

          {/* Action Buttons — directly in the card */}
          <div className="flex items-center gap-2 pt-2 border-t">
            {selectedStatus === "PENDING" && !selectedIsSuperseded && (
              <>
                <Button
                  size="sm"
                  onClick={() => {
                    setRemarks("");
                    setApproveOpen(true);
                  }}
                  disabled={isPending}
                  className="bg-green-600 hover:bg-green-700"
                >
                  <CheckCircle className="mr-1.5 h-3.5 w-3.5" />
                  Approve
                </Button>
                <Button
                  size="sm"
                  onClick={() => {
                    setRemarks("");
                    setRejectOpen(true);
                  }}
                  disabled={isPending}
                  variant="destructive"
                >
                  <XCircle className="mr-1.5 h-3.5 w-3.5" />
                  Reject
                </Button>
              </>
            )}
            {selectedIsSuperseded && (
              <p className="text-sm text-muted-foreground">
                This choice is superseded — student already approved elsewhere
                in this session.
              </p>
            )}
            {isSelectedProcessed && !selectedIsSuperseded && (
              <Button
                size="sm"
                onClick={() => {
                  setRemarks("");
                  setReprocessOpen(true);
                }}
                disabled={isPending}
                variant="outline"
              >
                <ArrowLeftRight className="mr-1.5 h-3.5 w-3.5" />
                Reprocess
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-6 md:grid-cols-2">
        {/* Student Profile */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <User className="h-4 w-4" />
              Student Profile
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <InfoRow label="Full Name" value={app.student.fullName} />
            <InfoRow label="CNIC" value={app.student.cnic} />
            <InfoRow label="Contact" value={app.student.contact} />
            <InfoRow
              label="Date of Birth"
              value={
                app.student.dob
                  ? format(new Date(app.student.dob), "dd MMM yyyy")
                  : null
              }
            />
            <InfoRow label="Gender" value={app.student.gender} />
            <Separator className="my-2" />
            <InfoRow label="Guardian Name" value={app.student.guardianName} />
            <InfoRow
              label="Guardian Contact"
              value={app.student.guardianContact}
            />
          </CardContent>
        </Card>

        {/* Application Info — dynamically reflects selected radio choice */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <BookOpen className="h-4 w-4" />
              Application Info
              {selectedChoice && (
                <span className="text-xs font-normal text-muted-foreground ml-1">
                  — Pref #{selectedChoice.preferenceOrder}:{" "}
                  {selectedChoice.windowDiscipline}
                </span>
              )}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <InfoRow
              label="Application ID"
              value={`APP-${selectedChoiceId.slice(-8).toUpperCase()}`}
            />
            <InfoRow
              label="Program"
              value={
                selectedChoice
                  ? selectedChoice.windowProgram
                  : app.program.name
              }
            />
            <InfoRow
              label="Discipline"
              value={
                selectedChoice
                  ? selectedChoice.windowDiscipline
                  : app.discipline.name
              }
            />
            <InfoRow
              label="Applied"
              value={format(
                new Date(
                  selectedChoice
                    ? selectedChoice.applicationDate
                    : app.applicationDate
                ),
                "dd MMM yyyy HH:mm"
              )}
            />
            <InfoRow
              label="Decision"
              value={
                (selectedChoice?.decisionDate ?? app.decisionDate)
                  ? format(
                      new Date(
                        (selectedChoice?.decisionDate ?? app.decisionDate)!
                      ),
                      "dd MMM yyyy HH:mm"
                    )
                  : "Pending"
              }
            />
            <InfoRow
              label="Source"
              value={selectedChoice?.source ?? app.source}
            />
            <InfoRow
              label="Remarks"
              value={selectedChoice?.remarks ?? app.remarks}
            />
            <Separator className="my-2" />
            <p className="font-medium">Course Selections</p>
            <div className="space-y-1">
              {(selectedChoice?.courseSelections ?? app.courseSelections).map(
                (cs, i) => (
                  <div key={i} className="flex items-center gap-2">
                    <Badge
                      variant={cs.isCompulsory ? "default" : "outline"}
                      className="text-xs"
                    >
                      {cs.isCompulsory ? "Core" : "Elective"}
                    </Badge>
                    <span>{cs.name}</span>
                  </div>
                )
              )}
            </div>
          </CardContent>
        </Card>

        {/* Academic Records */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <GraduationCap className="h-4 w-4" />
              Academic Records
            </CardTitle>
          </CardHeader>
          <CardContent>
            {app.academicRecords.length === 0 ? (
              <p className="text-sm text-muted-foreground">No records</p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Degree</TableHead>
                    <TableHead>Board</TableHead>
                    <TableHead>Year</TableHead>
                    <TableHead>Marks</TableHead>
                    <TableHead>Grade</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {app.academicRecords.map((rec, i) => (
                    <TableRow key={i}>
                      <TableCell>{rec.degreeName ?? "—"}</TableCell>
                      <TableCell>{rec.boardName ?? "—"}</TableCell>
                      <TableCell>{rec.passingYear ?? "—"}</TableCell>
                      <TableCell>
                        {rec.marksObtained != null && rec.totalMarks != null
                          ? `${rec.marksObtained}/${rec.totalMarks}`
                          : "—"}
                      </TableCell>
                      <TableCell>{rec.grade ?? "—"}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Status History */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Clock className="h-4 w-4" />
            Status History
          </CardTitle>
        </CardHeader>
        <CardContent>
          {app.statusHistory.length === 0 ? (
            <p className="text-sm text-muted-foreground">No history</p>
          ) : (
            <div className="relative space-y-4">
              {app.statusHistory.map((h, i) => (
                <div key={i} className="flex gap-4 text-sm">
                  <div className="min-w-[140px] text-muted-foreground">
                    {format(new Date(h.createdAt), "dd MMM yyyy HH:mm")}
                  </div>
                  <div>
                    <span className="font-medium">
                      {h.fromStatus
                        ? `${h.fromStatus} → ${h.toStatus}`
                        : h.toStatus}
                    </span>
                    {h.changedBy && (
                      <span className="text-muted-foreground">
                        {" "}
                        by {h.changedBy.name ?? "Unknown"}
                      </span>
                    )}
                    {h.remarks && (
                      <p className="text-muted-foreground mt-0.5">
                        {h.remarks}
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Approve Dialog */}
      <AlertDialog open={approveOpen} onOpenChange={setApproveOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Approve Application</AlertDialogTitle>
            <AlertDialogDescription>
              Approve{" "}
              {selectedChoice
                ? `${selectedChoice.windowProgram} — ${selectedChoice.windowDiscipline} (Pref #${selectedChoice.preferenceOrder})`
                : "this application"}{" "}
              for {app.student.fullName}?
            </AlertDialogDescription>
          </AlertDialogHeader>
          {approveOpen && (
            <ApprovedElectivesEditor applicationId={selectedChoiceId} onChange={setElectiveSelection} />
          )}
          <div className="py-2">
            <Label htmlFor="approve-remarks">Remarks (optional)</Label>
            <Textarea
              id="approve-remarks"
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              placeholder="Optional remarks..."
              className="mt-1"
            />
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleApprove}
              disabled={isPending || (electiveSelection !== null && !electiveSelection.valid)}
            >
              Approve
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Reject Dialog */}
      <AlertDialog open={rejectOpen} onOpenChange={setRejectOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Reject Application</AlertDialogTitle>
            <AlertDialogDescription>
              Reject{" "}
              {selectedChoice
                ? `${selectedChoice.windowProgram} — ${selectedChoice.windowDiscipline} (Pref #${selectedChoice.preferenceOrder})`
                : "this application"}{" "}
              for {app.student.fullName}? Remarks are required.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="py-2">
            <Label htmlFor="reject-remarks">Remarks (required)</Label>
            <Textarea
              id="reject-remarks"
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
              onClick={handleReject}
              disabled={isPending || !remarks.trim()}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Reject
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Reprocess Dialog */}
      <AlertDialog open={reprocessOpen} onOpenChange={setReprocessOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Reprocess Application</AlertDialogTitle>
            <AlertDialogDescription>
              This application has already been processed ({selectedStatus}).
              Change status?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="space-y-3 py-2">
            <div>
              <Label htmlFor="reprocess-status">New Status</Label>
              <Select
                value={reprocessStatus}
                onValueChange={(v) =>
                  setReprocessStatus(v as "APPROVED" | "REJECTED")
                }
              >
                <SelectTrigger id="reprocess-status" className="mt-1">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="APPROVED">Approved</SelectItem>
                  <SelectItem value="REJECTED">Rejected</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label htmlFor="reprocess-remarks">Remarks (optional)</Label>
              <Textarea
                id="reprocess-remarks"
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                placeholder="Reason for reprocessing..."
                className="mt-1"
              />
            </div>
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleReprocess} disabled={isPending}>
              Reprocess
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

// ============================================
// Helper: Info Row
// ============================================

function InfoRow({
  label,
  value,
}: {
  label: string;
  value: string | null | undefined;
}) {
  return (
    <div className="flex justify-between">
      <span className="text-muted-foreground">{label}</span>
      <span className="font-medium">{value ?? "—"}</span>
    </div>
  );
}
