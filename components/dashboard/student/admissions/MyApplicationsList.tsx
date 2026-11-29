// ============================================
// T060: MyApplicationsList Component
// US8: Student Views Application Outcomes
// ============================================

"use client";

import { useState, useTransition, useCallback } from "react";
import { format } from "date-fns";
import { AlertCircle, FileText, ChevronDown, ChevronUp } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  listMyApplications,
  type MyApplicationItem,
} from "@/app/(dashboard)/dashboard/student/admissions/apply/actions";

const statusStyles: Record<string, string> = {
  PENDING:
    "bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-300",
  APPROVED:
    "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-300",
  REJECTED: "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-300",
  SUPERSEDED:
    "bg-gray-100 text-gray-500 dark:bg-gray-800 dark:text-gray-400",
};

interface MyApplicationsListProps {
  initialData?: MyApplicationItem[];
}

export function MyApplicationsList({
  initialData,
}: MyApplicationsListProps) {
  const [applications, setApplications] = useState<MyApplicationItem[]>(
    initialData ?? []
  );
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [expandedApp, setExpandedApp] = useState<string | null>(null);

  const refreshData = useCallback(() => {
    startTransition(async () => {
      const result = await listMyApplications();
      if (result.success) {
        setApplications(result.data);
        setError(null);
      } else {
        setError(result.error);
      }
    });
  }, []);

  const toggleExpand = (appId: string) => {
    setExpandedApp((prev) => (prev === appId ? null : appId));
  };

  if (applications.length === 0 && !error) {
    return (
      <div className="text-center py-12">
        <FileText className="mx-auto h-12 w-12 text-muted-foreground" />
        <h3 className="mt-4 text-lg font-semibold">No Applications</h3>
        <p className="mt-2 text-sm text-muted-foreground">
          You have not submitted any applications yet.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {error && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <div className="flex justify-end">
        <Button
          variant="outline"
          size="sm"
          onClick={refreshData}
          disabled={isPending}
        >
          Refresh
        </Button>
      </div>

      <div className="space-y-4">
        {applications.map((app) => {
          const isExpanded = expandedApp === app.id;

          return (
            <Card key={app.id}>
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between">
                  <div>
                    <CardTitle className="text-base">
                      {app.admissionWindow.program.name} —{" "}
                      {app.admissionWindow.discipline.name}
                    </CardTitle>
                    <CardDescription>
                      {app.admissionWindow.session.name} | Preference #{app.preferenceOrder}
                    </CardDescription>
                  </div>
                  <Badge
                    variant="outline"
                    className={
                      app.isSuperseded
                        ? statusStyles["SUPERSEDED"]
                        : (statusStyles[app.status] ?? "")
                    }
                  >
                    {app.isSuperseded ? "Superseded" : app.status}
                  </Badge>
                </div>
              </CardHeader>

              <CardContent className="space-y-2">
                <div className="flex items-center gap-4 text-sm text-muted-foreground">
                  <span>
                    Applied:{" "}
                    {format(new Date(app.applicationDate), "MMM d, yyyy")}
                  </span>
                  {app.source === "MANUAL" && (
                    <Badge variant="secondary" className="text-xs">
                      Manual Entry
                    </Badge>
                  )}
                </div>

                {app.status === "APPROVED" && (
                  <Alert className="border-green-200 bg-green-50 dark:border-green-800 dark:bg-green-950">
                    <AlertDescription className="text-green-800 dark:text-green-300 text-sm">
                      Congratulations! Your application has been approved.
                      {app.decisionDate && (
                        <span>
                          {" "}
                          Decision date:{" "}
                          {format(
                            new Date(app.decisionDate),
                            "MMM d, yyyy"
                          )}
                        </span>
                      )}
                      <span className="block mt-1 text-xs">
                        Please visit the admissions office for further enrollment instructions.
                      </span>
                    </AlertDescription>
                  </Alert>
                )}

                {app.isSuperseded && (
                  <Alert className="border-gray-200 bg-gray-50 dark:border-gray-700 dark:bg-gray-900">
                    <AlertDescription className="text-gray-600 dark:text-gray-400 text-sm">
                      This choice is superseded — you have been approved for another discipline in this session.
                    </AlertDescription>
                  </Alert>
                )}

                {app.status === "REJECTED" && (
                  <Alert variant="destructive">
                    <AlertDescription className="text-sm">
                      {/* 004-academic-setup (FR-017): approved subjects */}
                {app.approvedElectives && app.approvedElectives.length > 0 && (
                  <div className="mt-3">
                    <p className="text-xs font-medium text-muted-foreground mb-1.5">
                      Approved subjects
                    </p>
                    <ul className="flex flex-wrap gap-1.5" aria-label="Approved subjects">
                      {app.approvedElectives.map((course) => (
                        <li key={course.courseId}>
                          <Badge variant="default" className="text-xs font-normal">
                            {course.name}
                          </Badge>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {app.remarks && (
                        <>
                          <span className="font-medium">Remarks:</span>{" "}
                          {app.remarks}
                        </>
                      )}
                      {!app.remarks && (
                        <span>Your application has been rejected.</span>
                      )}
                      {app.decisionDate && (
                        <span className="block mt-1 text-xs">
                          Decision date:{" "}
                          {format(
                            new Date(app.decisionDate),
                            "MMM d, yyyy"
                          )}
                        </span>
                      )}
                    </AlertDescription>
                  </Alert>
                )}

                {/* Course Selections (expandable) */}
                {app.courseSelections.length > 0 && (
                  <>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="w-full justify-between h-auto py-1.5 px-2 text-xs"
                      onClick={() => toggleExpand(app.id)}
                    >
                      <span>
                        {app.courseSelections.length} course
                        {app.courseSelections.length !== 1 ? "s" : ""} selected
                      </span>
                      {isExpanded ? (
                        <ChevronUp className="h-3 w-3" />
                      ) : (
                        <ChevronDown className="h-3 w-3" />
                      )}
                    </Button>

                    {isExpanded && (
                      <div className="space-y-1 border-t pt-2">
                        {app.courseSelections.map((cs, i) => (
                          <div
                            key={i}
                            className="flex items-center gap-2 text-xs"
                          >
                            <Badge
                              variant={
                                cs.isCompulsory ? "secondary" : "outline"
                              }
                              className="text-[10px] px-1.5"
                            >
                              {cs.isCompulsory ? "Compulsory" : "Elective"}
                            </Badge>
                            <span className="text-muted-foreground">
                              {cs.course.name} ({cs.course.code})
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
