// ============================================
// T137: ApplicationView Component
// Displays application info for APPLICANT/REJECTED students
// Mirrors messaging from MyApplicationsList (Phase 12)
// ============================================

import {
  FileText,
  Calendar,
  AlertCircle,
  CheckCircle2,
  XCircle,
  Clock,
  RotateCcw,
  Star,
  BookOpen,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";

interface AdmissionApplication {
  id: string;
  preferenceOrder: number;
  applicationDate: Date;
  decisionDate: Date | null;
  status: "PENDING" | "APPROVED" | "REJECTED";
  source: string;
  documents: string | null;
  remarks: string | null;
  admissionWindow: {
    sessionId: number;
    program: { name: string; code: string };
    discipline: { name: string; code: string };
    session: { name: string };
  };
  // T085: selected courses (compulsory + electives)
  courseSelections?: {
    id: number;
    isCompulsory: boolean;
    course: {
      name: string;
      code: string;
      programLevel: { label: string };
    };
  }[];
}

interface ApplicationViewProps {
  studentStatus: "APPLICANT" | "REJECTED";
  applicationDate: Date | null;
  applications: AdmissionApplication[];
  /** T086: When true and no applications exist, prompt to apply instead of completing profile */
  profileComplete?: boolean;
}

const applicationStatusConfig: Record<
  AdmissionApplication["status"],
  {
    label: string;
    variant: "default" | "secondary" | "destructive" | "outline";
    icon: React.ReactNode;
  }
> = {
  PENDING: {
    label: "Pending Review",
    variant: "secondary",
    icon: <Clock className="h-3.5 w-3.5" />,
  },
  APPROVED: {
    label: "Approved",
    variant: "default",
    icon: <CheckCircle2 className="h-3.5 w-3.5" />,
  },
  REJECTED: {
    label: "Rejected",
    variant: "destructive",
    icon: <XCircle className="h-3.5 w-3.5" />,
  },
};

export function ApplicationView({
  studentStatus,
  applicationDate,
  applications,
  profileComplete = false,
}: ApplicationViewProps) {
  const hasApplications = applications.length > 0;

  // Derive overall status from applications
  const hasApproved = applications.some((a) => a.status === "APPROVED");
  const hasPending = applications.some((a) => a.status === "PENDING");
  const allRejected =
    hasApplications && applications.every((a) => a.status === "REJECTED");

  // Superseded detection: PENDING apps in sessions where student has an APPROVED
  const approvedSessionIds = new Set(
    applications
      .filter((a) => a.status === "APPROVED")
      .map((a) => a.admissionWindow.sessionId)
  );

  const isSuperseded = (app: AdmissionApplication) =>
    app.status === "PENDING" &&
    approvedSessionIds.has(app.admissionWindow.sessionId);

  return (
    <div className="space-y-6">
      {/* Status Banner — derived from application statuses */}
      {hasApproved ? (
        // At least one application approved
        <Card className="border-green-200 dark:border-green-800">
          <CardContent className="pt-6">
            <div className="flex items-start gap-4">
              <div className="rounded-full p-2 bg-green-50 dark:bg-green-950">
                <CheckCircle2
                  className="h-6 w-6 text-green-600"
                  aria-hidden="true"
                />
              </div>
              <div className="flex-1">
                <h2 className="text-lg font-semibold">
                  Application Approved
                </h2>
                <p className="text-sm text-muted-foreground mt-1">
                  Congratulations! Your application has been approved. Please
                  visit the admissions office for further enrollment
                  instructions.
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      ) : allRejected || studentStatus === "REJECTED" ? (
        // All applications rejected
        <Card className="border-destructive/50">
          <CardContent className="pt-6">
            <div className="flex items-start gap-4">
              <div className="rounded-full p-2 bg-destructive/10">
                <XCircle
                  className="h-6 w-6 text-destructive"
                  aria-hidden="true"
                />
              </div>
              <div className="flex-1">
                <h2 className="text-lg font-semibold">
                  Application Not Accepted
                </h2>
                <p className="text-sm text-muted-foreground mt-1">
                  Your application was not accepted. You may contact the
                  administration for more details or re-apply.
                </p>
                {applicationDate && (
                  <p className="text-xs text-muted-foreground mt-2 flex items-center gap-1">
                    <Calendar
                      className="h-3.5 w-3.5"
                      aria-hidden="true"
                    />
                    Applied on{" "}
                    {new Date(applicationDate).toLocaleDateString("en-PK", {
                      year: "numeric",
                      month: "long",
                      day: "numeric",
                    })}
                  </p>
                )}
              </div>
            </div>
          </CardContent>
        </Card>
      ) : hasPending ? (
        // Has pending applications (none approved yet)
        <Card className="border-blue-200">
          <CardContent className="pt-6">
            <div className="flex items-start gap-4">
              <div className="rounded-full p-2 bg-blue-50">
                <Clock
                  className="h-6 w-6 text-blue-600"
                  aria-hidden="true"
                />
              </div>
              <div className="flex-1">
                <h2 className="text-lg font-semibold">
                  Application Under Review
                </h2>
                <p className="text-sm text-muted-foreground mt-1">
                  Your application has been submitted and is being reviewed by
                  the admissions committee.
                </p>
                {applicationDate && (
                  <p className="text-xs text-muted-foreground mt-2 flex items-center gap-1">
                    <Calendar
                      className="h-3.5 w-3.5"
                      aria-hidden="true"
                    />
                    Applied on{" "}
                    {new Date(applicationDate).toLocaleDateString("en-PK", {
                      year: "numeric",
                      month: "long",
                      day: "numeric",
                    })}
                  </p>
                )}
              </div>
            </div>
          </CardContent>
        </Card>
      ) : !hasApplications ? (
        <Card className="border-amber-200">
          <CardContent className="pt-6">
            <div className="flex items-start gap-4">
              <div className="rounded-full p-2 bg-amber-50">
                <AlertCircle
                  className="h-6 w-6 text-amber-600"
                  aria-hidden="true"
                />
              </div>
              <div className="flex-1">
                <h2 className="text-lg font-semibold">
                  {profileComplete ? "Ready to Apply" : "Complete Your Profile"}
                </h2>
                <p className="text-sm text-muted-foreground mt-1">
                  {profileComplete
                    ? "Your profile is complete. Browse open admissions and submit your application."
                    : "Welcome! To apply for admission, please complete your profile first and then submit an application through the admissions portal."}
                </p>
                <div className="flex gap-3 mt-3">
                  {!profileComplete && (
                    <a
                      href="/dashboard/student/profile"
                      className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground hover:bg-primary/90 transition-colors"
                    >
                      Complete Profile
                    </a>
                  )}
                  <a
                    href="/dashboard/student/admissions"
                    className={
                      profileComplete
                        ? "inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground hover:bg-primary/90 transition-colors"
                        : "inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-sm font-medium hover:bg-accent transition-colors"
                    }
                  >
                    View Admissions
                  </a>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      ) : null}

      {/* Re-apply Guidance (all rejected / REJECTED status) */}
      {(allRejected || studentStatus === "REJECTED") && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <RotateCcw className="h-5 w-5" aria-hidden="true" />
              Re-Application Guidance
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="space-y-2 text-sm text-muted-foreground">
              <li className="flex items-start gap-2">
                <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-muted-foreground" />
                Contact the admissions office for feedback on your previous
                application.
              </li>
              <li className="flex items-start gap-2">
                <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-muted-foreground" />
                Ensure all required documents are updated and complete before
                re-applying.
              </li>
              <li className="flex items-start gap-2">
                <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-muted-foreground" />
                The admissions committee will review your re-application
                independently.
              </li>
            </ul>
          </CardContent>
        </Card>
      )}

      {/* Applications List — with program/discipline, remarks, superseded */}
      {hasApplications && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <FileText className="h-5 w-5" aria-hidden="true" />
              Admission Applications
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {applications.map((app) => {
                const superseded = isSuperseded(app);
                const statusConfig = applicationStatusConfig[app.status];
                const selections = app.courseSelections ?? [];
                const compulsory = selections.filter((s) => s.isCompulsory);
                const electives = selections.filter((s) => !s.isCompulsory);
                // T085: Class derived from selected courses' ProgramLevel
                // (AdmissionWindow has no direct ProgramLevel relation)
                const levelLabels = Array.from(
                  new Set(selections.map((s) => s.course.programLevel.label))
                );
                const appliedClass =
                  levelLabels.length > 0
                    ? `${app.admissionWindow.program.name} ${levelLabels.join(" / ")}`
                    : null;

                return (
                  <div
                    key={app.id}
                    className={`rounded-lg border p-4 space-y-2 ${
                      superseded ? "opacity-60" : ""
                    } ${
                      app.status === "APPROVED"
                        ? "border-green-200 bg-green-50/50 dark:border-green-800 dark:bg-green-950/30"
                        : ""
                    }`}
                  >
                    <div className="flex items-start justify-between">
                      <div className="space-y-1">
                        <p className="text-sm font-medium flex items-center gap-2">
                          {app.status === "APPROVED" && (
                            <Star className="h-4 w-4 text-green-600 fill-green-600" />
                          )}
                          {app.admissionWindow.program.name} —{" "}
                          {app.admissionWindow.discipline.name}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {app.admissionWindow.session.name} | Preference #
                          {app.preferenceOrder}
                          {appliedClass && <> | Class: {appliedClass}</>}
                        </p>
                      </div>
                      {superseded ? (
                        <Badge
                          variant="outline"
                          className="bg-gray-100 text-gray-500 dark:bg-gray-800 dark:text-gray-400"
                        >
                          Superseded
                        </Badge>
                      ) : (
                        <Badge
                          variant={statusConfig.variant}
                          className="flex items-center gap-1"
                        >
                          {statusConfig.icon}
                          {statusConfig.label}
                        </Badge>
                      )}
                    </div>

                    <div className="flex items-center gap-4 text-xs text-muted-foreground">
                      <span className="flex items-center gap-1">
                        <Calendar className="h-3 w-3" aria-hidden="true" />
                        Submitted:{" "}
                        {new Date(app.applicationDate).toLocaleDateString(
                          "en-PK",
                          { year: "numeric", month: "short", day: "numeric" }
                        )}
                      </span>
                      {app.decisionDate && (
                        <span className="flex items-center gap-1">
                          <Calendar className="h-3 w-3" aria-hidden="true" />
                          Decision:{" "}
                          {new Date(app.decisionDate).toLocaleDateString(
                            "en-PK",
                            {
                              year: "numeric",
                              month: "short",
                              day: "numeric",
                            }
                          )}
                        </span>
                      )}
                      {app.source === "MANUAL" && (
                        <Badge variant="secondary" className="text-[10px]">
                          Manual Entry
                        </Badge>
                      )}
                    </div>

                    {/* T085: Course selections */}
                    {selections.length > 0 && (
                      <div className="space-y-1.5 text-xs">
                        {[
                          { label: "Compulsory", items: compulsory, variant: "outline" as const },
                          { label: "Electives", items: electives, variant: "secondary" as const },
                        ]
                          .filter((group) => group.items.length > 0)
                          .map((group) => (
                            <div
                              key={group.label}
                              className="flex flex-wrap items-center gap-1.5"
                            >
                              <span className="flex items-center gap-1 font-medium text-muted-foreground">
                                <BookOpen className="h-3 w-3" aria-hidden="true" />
                                {group.label}:
                              </span>
                              {group.items.map((s) => (
                                <Badge
                                  key={s.id}
                                  variant={group.variant}
                                  className="text-[10px]"
                                >
                                  {s.course.name} ({s.course.code})
                                </Badge>
                              ))}
                            </div>
                          ))}
                      </div>
                    )}

                    {/* Status-specific messages */}
                    {app.status === "APPROVED" && (
                      <Alert className="border-green-200 bg-green-50 dark:border-green-800 dark:bg-green-950">
                        <AlertDescription className="text-green-800 dark:text-green-300 text-xs">
                          Congratulations! Please visit the admissions office for
                          enrollment instructions.
                        </AlertDescription>
                      </Alert>
                    )}

                    {superseded && (
                      <Alert className="border-gray-200 bg-gray-50 dark:border-gray-700 dark:bg-gray-900">
                        <AlertDescription className="text-gray-600 dark:text-gray-400 text-xs">
                          This choice is superseded — you have been approved for
                          another discipline in this session.
                        </AlertDescription>
                      </Alert>
                    )}

                    {app.status === "REJECTED" && (
                      <Alert variant="destructive">
                        <AlertDescription className="text-xs">
                          {app.remarks ? (
                            <>
                              <span className="font-medium">Remarks:</span>{" "}
                              {app.remarks}
                            </>
                          ) : (
                            <span>Your application has been rejected.</span>
                          )}
                        </AlertDescription>
                      </Alert>
                    )}
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Required Documents */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <FileText className="h-5 w-5" aria-hidden="true" />
            Required Documents
          </CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="space-y-2 text-sm text-muted-foreground">
            <li className="flex items-center gap-2">
              <span className="h-1.5 w-1.5 rounded-full bg-muted-foreground" />
              Birth Certificate / Form-B
            </li>
            <li className="flex items-center gap-2">
              <span className="h-1.5 w-1.5 rounded-full bg-muted-foreground" />
              Previous School Leaving Certificate
            </li>
            <li className="flex items-center gap-2">
              <span className="h-1.5 w-1.5 rounded-full bg-muted-foreground" />
              Recent Passport-size Photographs (2)
            </li>
            <li className="flex items-center gap-2">
              <span className="h-1.5 w-1.5 rounded-full bg-muted-foreground" />
              Parent/Guardian CNIC Copy
            </li>
            <li className="flex items-center gap-2">
              <span className="h-1.5 w-1.5 rounded-full bg-muted-foreground" />
              Previous Academic Record / Report Card
            </li>
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}
