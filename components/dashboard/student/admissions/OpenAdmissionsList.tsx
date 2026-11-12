// ============================================
// T053: OpenAdmissionsList Component
// US3: Student Browses Open Admissions
// ============================================

"use client";

import { useState, useTransition, useCallback } from "react";
import { format } from "date-fns";
import { AlertCircle, Clock, Users, GraduationCap, ChevronDown, ChevronUp } from "lucide-react";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";

import {
  listOpenAdmissions,
  type OpenAdmissionItem,
} from "@/app/(dashboard)/dashboard/student/admissions/apply/actions";

interface OpenAdmissionsListProps {
  initialData?: OpenAdmissionItem[];
  profileComplete: boolean;
}

export function OpenAdmissionsList({
  initialData,
  profileComplete,
}: OpenAdmissionsListProps) {
  const [admissions, setAdmissions] = useState<OpenAdmissionItem[]>(
    initialData ?? []
  );
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [expandedWindow, setExpandedWindow] = useState<number | null>(null);

  const refreshData = useCallback(() => {
    startTransition(async () => {
      const result = await listOpenAdmissions();
      if (result.success) {
        setAdmissions(result.data);
        setError(null);
      } else {
        setError(result.error);
      }
    });
  }, []);

  const toggleExpand = (windowId: number) => {
    setExpandedWindow((prev) => (prev === windowId ? null : windowId));
  };

  if (admissions.length === 0 && !error) {
    return (
      <div className="text-center py-12">
        <GraduationCap className="mx-auto h-12 w-12 text-muted-foreground" />
        <h3 className="mt-4 text-lg font-semibold">No Open Admissions</h3>
        <p className="mt-2 text-sm text-muted-foreground">
          There are no admissions currently open. Please check back later.
        </p>
        <Button
          variant="outline"
          className="mt-4"
          onClick={refreshData}
          disabled={isPending}
        >
          Refresh
        </Button>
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

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {admissions.map((item) => {
          const isExpanded = expandedWindow === item.windowId;
          const daysLeft = Math.ceil(
            (new Date(item.endDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24)
          );

          return (
            <Card key={item.windowId} className="flex flex-col">
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between">
                  <div>
                    <CardTitle className="text-lg">
                      {item.program.name}
                    </CardTitle>
                    <CardDescription>
                      {item.discipline.name} ({item.discipline.code})
                    </CardDescription>
                  </div>
                  {item.existingApplications.length > 0 && (
                    <Badge variant="outline" className="bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-300">
                      {item.existingApplications.length} Applied
                    </Badge>
                  )}
                </div>
              </CardHeader>

              <CardContent className="flex-1 space-y-3">
                <div className="text-sm text-muted-foreground">
                  {item.session.name}
                </div>

                <div className="flex items-center gap-4 text-sm">
                  <div className="flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5 text-muted-foreground" />
                    <span
                      className={
                        daysLeft <= 3
                          ? "text-destructive font-medium"
                          : "text-muted-foreground"
                      }
                    >
                      {daysLeft} day{daysLeft !== 1 ? "s" : ""} left
                    </span>
                  </div>
                  <div className="flex items-center gap-1">
                    <Users className="h-3.5 w-3.5 text-muted-foreground" />
                    <span className="text-muted-foreground">
                      {item.availableSeats !== null
                        ? `${item.availableSeats} seat${item.availableSeats !== 1 ? "s" : ""} left`
                        : "Unlimited seats"}
                    </span>
                  </div>
                </div>

                <div className="text-xs text-muted-foreground">
                  Deadline: {format(new Date(item.endDate), "MMM d, yyyy")}
                </div>

                {/* Existing applications summary */}
                {item.existingApplications.length > 0 && (
                  <div className="space-y-1.5 border rounded-md p-2 bg-muted/50">
                    <p className="text-xs font-medium">Your Applications:</p>
                    {item.existingApplications.map((app) => (
                      <div key={app.id} className="text-xs text-muted-foreground flex items-start gap-1.5">
                        <Badge
                          variant="outline"
                          className={`text-[10px] px-1 py-0 shrink-0 ${
                            app.status === "APPROVED"
                              ? "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-300"
                              : app.status === "REJECTED"
                                ? "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-300"
                                : "bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-300"
                          }`}
                        >
                          #{app.preferenceOrder}
                        </Badge>
                        <span>
                          {app.electives.length > 0
                            ? app.electives.map((e) => e.code).join(", ")
                            : "No electives"}
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                {/* Expandable course info */}
                <Button
                  variant="ghost"
                  size="sm"
                  className="w-full justify-between h-auto py-1.5 px-2 text-xs"
                  onClick={() => toggleExpand(item.windowId)}
                >
                  <span>
                    {item.compulsoryCourses.length} compulsory,{" "}
                    {item.electiveCourses.length} elective course
                    {item.electiveCourses.length !== 1 ? "s" : ""}
                  </span>
                  {isExpanded ? (
                    <ChevronUp className="h-3 w-3" />
                  ) : (
                    <ChevronDown className="h-3 w-3" />
                  )}
                </Button>

                {isExpanded && (
                  <div className="space-y-2 text-xs border-t pt-2">
                    {item.compulsoryCourses.length > 0 && (
                      <div>
                        <p className="font-medium mb-1">Compulsory:</p>
                        <ul className="space-y-0.5 text-muted-foreground">
                          {item.compulsoryCourses.map((c) => (
                            <li key={c.id}>
                              {c.name} ({c.code})
                              {c.creditHours ? ` — ${c.creditHours} cr` : ""}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                    {item.electiveCourses.length > 0 && (
                      <div>
                        <p className="font-medium mb-1">
                          Electives (select {item.electiveLimits.min}–
                          {item.electiveLimits.max}):
                        </p>
                        <ul className="space-y-0.5 text-muted-foreground">
                          {item.electiveCourses.map((c) => (
                            <li key={c.id}>
                              {c.name} ({c.code})
                              {c.creditHours ? ` — ${c.creditHours} cr` : ""}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                )}
              </CardContent>

              <CardFooter className="pt-3">
                {item.canApply && profileComplete ? (
                  <Button asChild className="w-full">
                    <Link
                      href={`/dashboard/student/admissions/apply/${item.windowId}`}
                    >
                      {item.existingApplications.length > 0
                        ? "Apply Again with Different Electives"
                        : "Apply Now"}
                    </Link>
                  </Button>
                ) : item.existingApplications.length > 0 ? (
                  <div className="w-full space-y-1.5">
                    <Button variant="outline" asChild className="w-full">
                      <Link href="/dashboard/student/admissions/my-applications">
                        View Applications
                      </Link>
                    </Button>
                    {item.canApplyReason && (
                      <p className="text-xs text-muted-foreground text-center">
                        {item.canApplyReason}
                      </p>
                    )}
                  </div>
                ) : (
                  <div className="w-full">
                    <Button variant="outline" className="w-full" disabled>
                      Apply Now
                    </Button>
                    {item.canApplyReason && (
                      <p className="text-xs text-muted-foreground mt-1.5 text-center">
                        {item.canApplyReason}
                      </p>
                    )}
                    {!profileComplete && (
                      <p className="text-xs text-destructive mt-1.5 text-center">
                        Complete your profile to apply
                      </p>
                    )}
                  </div>
                )}
              </CardFooter>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
