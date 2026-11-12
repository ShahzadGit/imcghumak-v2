// ============================================
// T057: ApplicationForm Component
// US4: Submit Application with Course Selection
// ============================================

"use client";

import { useState, useTransition, useEffect } from "react";
import { useRouter } from "next/navigation";
import { format } from "date-fns";
import { Loader2, AlertCircle, CheckCircle2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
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
  submitApplication,
  getUsedPreferences,
  getExistingElectiveCombos,
  type WindowDetailForApplication,
  type StudentProfileSummary,
} from "@/app/(dashboard)/dashboard/student/admissions/apply/actions";
import { CourseSelectionPanel } from "./CourseSelectionPanel";

interface ApplicationFormProps {
  windowDetail: WindowDetailForApplication;
  profileSummary: StudentProfileSummary;
}

export function ApplicationForm({
  windowDetail,
  profileSummary,
}: ApplicationFormProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [preferenceOrder, setPreferenceOrder] = useState<number>(0);
  const [selectedElectiveIds, setSelectedElectiveIds] = useState<number[]>([]);
  const [usedPreferences, setUsedPreferences] = useState<number[]>([]);
  const [existingCombos, setExistingCombos] = useState<number[][]>([]);
  const [confirmOpen, setConfirmOpen] = useState(false);

  // Success state
  const [success, setSuccess] = useState<{
    applicationId: string;
    referenceId: string;
    coursesSelected: number;
  } | null>(null);

  // Load used preferences and existing elective combos
  useEffect(() => {
    async function loadData() {
      const [prefResult, comboResult] = await Promise.all([
        getUsedPreferences(windowDetail.program.id, windowDetail.session.id),
        getExistingElectiveCombos(windowDetail.windowId),
      ]);
      if (prefResult.success) {
        setUsedPreferences(prefResult.data);
        // Auto-select next available preference
        const maxPrefs = windowDetail.program.maxApplicationsPerStudent;
        const next =
          Array.from({ length: maxPrefs }, (_, i) => i + 1).find(
            (n) => !prefResult.data.includes(n)
          ) ?? 0;
        setPreferenceOrder(next);
      }
      if (comboResult.success) {
        setExistingCombos(comboResult.data);
      }
    }
    loadData();
  }, [windowDetail.program.id, windowDetail.session.id, windowDetail.windowId]);

  const handleElectiveToggle = (courseId: number) => {
    setSelectedElectiveIds((prev) =>
      prev.includes(courseId)
        ? prev.filter((id) => id !== courseId)
        : [...prev, courseId]
    );
  };

  // Check if current elective selection matches an existing application
  const isDuplicateCombo = (() => {
    if (existingCombos.length === 0 || selectedElectiveIds.length === 0) return false;
    const sortedSelection = [...selectedElectiveIds].sort((a, b) => a - b).join(",");
    return existingCombos.some(
      (combo) => combo.join(",") === sortedSelection
    );
  })();

  const validateForm = (): string | null => {
    if (preferenceOrder <= 0) {
      return "Please select a preference order";
    }

    const { min, max } = windowDetail.electiveLimits;
    if (max > 0) {
      if (selectedElectiveIds.length < min) {
        return `Please select at least ${min} elective course(s)`;
      }
      if (selectedElectiveIds.length > max) {
        return `Please select at most ${max} elective course(s)`;
      }
    }

    if (isDuplicateCombo) {
      return "Already applied for this Combination";
    }

    return null;
  };

  const handleSubmitClick = () => {
    const validationError = validateForm();
    if (validationError) {
      setError(validationError);
      return;
    }
    setError(null);
    setConfirmOpen(true);
  };

  const handleConfirmSubmit = () => {
    setConfirmOpen(false);
    startTransition(async () => {
      const result = await submitApplication({
        admissionWindowId: windowDetail.windowId,
        preferenceOrder,
        selectedElectiveCourseIds: selectedElectiveIds,
      });

      if (result.success) {
        setSuccess(result.data);
      } else {
        setError(result.error);
      }
    });
  };

  // Success view
  if (success) {
    return (
      <Card>
        <CardContent className="pt-6">
          <div className="text-center space-y-4">
            <CheckCircle2 className="mx-auto h-16 w-16 text-green-600" />
            <h2 className="text-2xl font-bold">Application Submitted!</h2>
            <p className="text-muted-foreground">
              Your application has been submitted successfully.
            </p>
            <div className="bg-muted rounded-lg p-4 inline-block text-left space-y-1">
              <p className="text-sm">
                <span className="font-medium">Reference ID:</span>{" "}
                {success.referenceId}
              </p>
              <p className="text-sm">
                <span className="font-medium">Courses Selected:</span>{" "}
                {success.coursesSelected}
              </p>
            </div>
            <div className="flex gap-3 justify-center">
              <Button
                variant="outline"
                onClick={() =>
                  router.push("/dashboard/student/admissions")
                }
              >
                Browse More
              </Button>
              <Button
                onClick={() =>
                  router.push(
                    "/dashboard/student/admissions/my-applications"
                  )
                }
              >
                View My Applications
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {error && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {/* Window Info */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Admission Details</CardTitle>
        </CardHeader>
        <CardContent>
          <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
            <dt className="text-muted-foreground">Program</dt>
            <dd className="font-medium">
              {windowDetail.program.name} ({windowDetail.program.code})
            </dd>
            <dt className="text-muted-foreground">Discipline</dt>
            <dd className="font-medium">
              {windowDetail.discipline.name} ({windowDetail.discipline.code})
            </dd>
            <dt className="text-muted-foreground">Session</dt>
            <dd className="font-medium">{windowDetail.session.name}</dd>
            <dt className="text-muted-foreground">Deadline</dt>
            <dd className="font-medium">
              {format(new Date(windowDetail.endDate), "MMM d, yyyy")}
            </dd>
            <dt className="text-muted-foreground">Available Seats</dt>
            <dd className="font-medium">
              {windowDetail.availableSeats !== null
                ? windowDetail.availableSeats
                : "Unlimited"}
            </dd>
          </dl>
        </CardContent>
      </Card>

      {/* Profile Summary */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Your Profile</CardTitle>
          <CardDescription>
            This information will be submitted with your application
          </CardDescription>
        </CardHeader>
        <CardContent>
          <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
            <dt className="text-muted-foreground">Name</dt>
            <dd className="font-medium">{profileSummary.fullName}</dd>
            <dt className="text-muted-foreground">CNIC</dt>
            <dd className="font-medium">{profileSummary.cnic}</dd>
            <dt className="text-muted-foreground">Contact</dt>
            <dd className="font-medium">{profileSummary.contact}</dd>
            <dt className="text-muted-foreground">Guardian</dt>
            <dd className="font-medium">{profileSummary.guardianName}</dd>
          </dl>
          {profileSummary.academicRecords.length > 0 && (
            <div className="mt-3 pt-3 border-t">
              <p className="text-sm font-medium mb-2">Academic Records</p>
              <div className="space-y-1">
                {profileSummary.academicRecords.map((rec, i) => (
                  <p key={i} className="text-xs text-muted-foreground">
                    {rec.degreeName} — {rec.boardName} ({rec.passingYear})
                    {rec.marksObtained && rec.totalMarks
                      ? ` — ${rec.marksObtained}/${rec.totalMarks}`
                      : ""}
                  </p>
                ))}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Preference Order */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Preference Order</CardTitle>
          <CardDescription>
            Set the priority for this application within{" "}
            {windowDetail.program.name} (
            {windowDetail.program.maxApplicationsPerStudent} max applications)
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-2 max-w-xs">
            <Label htmlFor="preferenceOrder">Preference</Label>
            <Select
              value={preferenceOrder > 0 ? preferenceOrder.toString() : ""}
              onValueChange={(val) => setPreferenceOrder(Number(val))}
              disabled={isPending}
            >
              <SelectTrigger id="preferenceOrder">
                <SelectValue placeholder="Select preference" />
              </SelectTrigger>
              <SelectContent>
                {Array.from({ length: windowDetail.program.maxApplicationsPerStudent }, (_, i) => i + 1).map((n) => {
                  const isUsed = usedPreferences.includes(n);
                  return (
                    <SelectItem
                      key={n}
                      value={n.toString()}
                      disabled={isUsed}
                    >
                      {n}
                      {n === 1
                        ? "st"
                        : n === 2
                          ? "nd"
                          : n === 3
                            ? "rd"
                            : "th"}{" "}
                      Choice{isUsed ? " (used)" : ""}
                    </SelectItem>
                  );
                })}
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Course Selection */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Course Selection</CardTitle>
          <CardDescription>
            Compulsory courses are auto-selected. Choose your electives below.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <CourseSelectionPanel
            compulsoryCourses={windowDetail.compulsoryCourses}
            electiveCourses={windowDetail.electiveCourses}
            electiveLimits={windowDetail.electiveLimits}
            selectedElectiveIds={selectedElectiveIds}
            onElectiveToggle={handleElectiveToggle}
            disabled={isPending}
          />
          {isDuplicateCombo && (
            <Alert variant="destructive" className="mt-3">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>
                Already applied for this Combination. Please select a different set of electives.
              </AlertDescription>
            </Alert>
          )}
        </CardContent>
      </Card>

      {/* Submit */}
      <div className="flex justify-end gap-3">
        <Button
          variant="outline"
          onClick={() => router.push("/dashboard/student/admissions")}
          disabled={isPending}
        >
          Cancel
        </Button>
        <Button onClick={handleSubmitClick} disabled={isPending}>
          {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          Submit Application
        </Button>
      </div>

      {/* Confirmation Dialog */}
      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Confirm Application Submission</AlertDialogTitle>
            <AlertDialogDescription>
              You are about to submit an application for{" "}
              <strong>
                {windowDetail.program.name} — {windowDetail.discipline.name}
              </strong>{" "}
              as your {preferenceOrder}
              {preferenceOrder === 1
                ? "st"
                : preferenceOrder === 2
                  ? "nd"
                  : preferenceOrder === 3
                    ? "rd"
                    : "th"}{" "}
              choice with{" "}
              {windowDetail.compulsoryCourses.length +
                selectedElectiveIds.length}{" "}
              course(s) selected. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isPending}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleConfirmSubmit}
              disabled={isPending}
            >
              {isPending ? "Submitting..." : "Confirm & Submit"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
