// ============================================
// T137: ApplicationView Component
// Displays application info for APPLICANT/REJECTED students
// ============================================

import {
  FileText,
  Calendar,
  AlertCircle,
  CheckCircle2,
  XCircle,
  Clock,
  RotateCcw,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

interface AdmissionApplication {
  id: string;
  appliedClass: string | null;
  applicationDate: Date;
  decisionDate: Date | null;
  status: "PENDING" | "APPROVED" | "REJECTED";
  documents: string | null;
  remarks: string | null;
}

interface ApplicationViewProps {
  studentStatus: "APPLICANT" | "REJECTED";
  applicationDate: Date | null;
  applications: AdmissionApplication[];
}

const applicationStatusConfig: Record<
  AdmissionApplication["status"],
  { label: string; variant: "default" | "secondary" | "destructive" | "outline"; icon: React.ReactNode }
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
}: ApplicationViewProps) {
  const isRejected = studentStatus === "REJECTED";

  return (
    <div className="space-y-6">
      {/* Status Banner */}
      <Card className={isRejected ? "border-destructive/50" : "border-blue-200"}>
        <CardContent className="pt-6">
          <div className="flex items-start gap-4">
            <div
              className={`rounded-full p-2 ${
                isRejected ? "bg-destructive/10" : "bg-blue-50"
              }`}
            >
              {isRejected ? (
                <XCircle className="h-6 w-6 text-destructive" aria-hidden="true" />
              ) : (
                <FileText className="h-6 w-6 text-blue-600" aria-hidden="true" />
              )}
            </div>
            <div className="flex-1">
              <h2 className="text-lg font-semibold">
                {isRejected
                  ? "Application Not Accepted"
                  : "Application Under Review"}
              </h2>
              <p className="text-sm text-muted-foreground mt-1">
                {isRejected
                  ? "Your application was not accepted. You may contact the administration for more details or re-apply."
                  : "Your application has been submitted and is being reviewed by the admissions committee."}
              </p>
              {applicationDate && (
                <p className="text-xs text-muted-foreground mt-2 flex items-center gap-1">
                  <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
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

      {/* Re-apply Guidance (REJECTED only) */}
      {isRejected && (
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
                Contact the admissions office for feedback on your previous application.
              </li>
              <li className="flex items-start gap-2">
                <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-muted-foreground" />
                Ensure all required documents are updated and complete before re-applying.
              </li>
              <li className="flex items-start gap-2">
                <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-muted-foreground" />
                The admissions committee will review your re-application independently.
              </li>
            </ul>
          </CardContent>
        </Card>
      )}

      {/* Applications List */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <FileText className="h-5 w-5" aria-hidden="true" />
            Admission Applications
          </CardTitle>
        </CardHeader>
        <CardContent>
          {applications.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-8 text-muted-foreground">
              <AlertCircle className="h-8 w-8 mb-2" aria-hidden="true" />
              <p className="text-sm">No application records found.</p>
            </div>
          ) : (
            <div className="space-y-4">
              {applications.map((app) => {
                const statusConfig = applicationStatusConfig[app.status];
                return (
                  <div
                    key={app.id}
                    className="flex items-start justify-between rounded-lg border p-4"
                  >
                    <div className="space-y-1">
                      {app.appliedClass && (
                        <p className="text-sm font-medium">
                          Applied for: Class {app.appliedClass}
                        </p>
                      )}
                      <p className="text-xs text-muted-foreground flex items-center gap-1">
                        <Calendar className="h-3 w-3" aria-hidden="true" />
                        Submitted:{" "}
                        {new Date(app.applicationDate).toLocaleDateString(
                          "en-PK",
                          {
                            year: "numeric",
                            month: "short",
                            day: "numeric",
                          }
                        )}
                      </p>
                      {app.decisionDate && (
                        <p className="text-xs text-muted-foreground flex items-center gap-1">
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
                        </p>
                      )}
                      {app.remarks && (
                        <p className="text-xs text-muted-foreground mt-1 italic">
                          {app.remarks}
                        </p>
                      )}
                    </div>
                    <Badge
                      variant={statusConfig.variant}
                      className="flex items-center gap-1"
                    >
                      {statusConfig.icon}
                      {statusConfig.label}
                    </Badge>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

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
