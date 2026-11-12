// ============================================
// T056: CourseSelectionPanel Component
// US4: Elective Course Selection
// ============================================

"use client";

import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import type { CourseItem } from "@/app/(dashboard)/dashboard/student/admissions/apply/actions";

interface CourseSelectionPanelProps {
  compulsoryCourses: CourseItem[];
  electiveCourses: CourseItem[];
  electiveLimits: { min: number; max: number };
  selectedElectiveIds: number[];
  onElectiveToggle: (courseId: number) => void;
  disabled?: boolean;
}

export function CourseSelectionPanel({
  compulsoryCourses,
  electiveCourses,
  electiveLimits,
  selectedElectiveIds,
  onElectiveToggle,
  disabled,
}: CourseSelectionPanelProps) {
  const selectedCount = selectedElectiveIds.length;
  const isValid =
    selectedCount >= electiveLimits.min &&
    selectedCount <= electiveLimits.max;
  const showElectives = electiveCourses.length > 0 && electiveLimits.max > 0;

  return (
    <div className="space-y-4">
      {/* Compulsory Courses */}
      {compulsoryCourses.length > 0 && (
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <h4 className="text-sm font-medium">Compulsory Courses</h4>
            <Badge variant="secondary" className="text-xs">
              {compulsoryCourses.length}
            </Badge>
          </div>
          <div className="rounded-md border p-3 space-y-2 bg-muted/30">
            {compulsoryCourses.map((course) => (
              <label
                key={course.id}
                className="flex items-center gap-2 text-sm text-muted-foreground"
              >
                <Checkbox checked disabled />
                <span>
                  {course.name} ({course.code})
                  {course.creditHours ? (
                    <span className="ml-1 text-xs">
                      — {course.creditHours} credit hr
                      {course.creditHours !== 1 ? "s" : ""}
                    </span>
                  ) : null}
                </span>
              </label>
            ))}
          </div>
        </div>
      )}

      {/* Elective Courses */}
      {showElectives && (
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <h4 className="text-sm font-medium">Elective Courses</h4>
              <Badge
                variant={isValid ? "secondary" : "destructive"}
                className="text-xs"
              >
                {selectedCount} / {electiveLimits.min}–{electiveLimits.max}
              </Badge>
            </div>
          </div>

          <div className="rounded-md border p-3 space-y-2">
            {electiveCourses.map((course) => {
              const isSelected = selectedElectiveIds.includes(course.id);
              const atMax =
                selectedCount >= electiveLimits.max && !isSelected;

              return (
                <label
                  key={course.id}
                  className={`flex items-center gap-2 text-sm cursor-pointer ${
                    atMax ? "opacity-50 cursor-not-allowed" : ""
                  }`}
                >
                  <Checkbox
                    checked={isSelected}
                    onCheckedChange={() => onElectiveToggle(course.id)}
                    disabled={disabled || atMax}
                  />
                  <span>
                    {course.name} ({course.code})
                    {course.creditHours ? (
                      <span className="ml-1 text-xs text-muted-foreground">
                        — {course.creditHours} credit hr
                        {course.creditHours !== 1 ? "s" : ""}
                      </span>
                    ) : null}
                  </span>
                </label>
              );
            })}
          </div>

          {!isValid && selectedCount < electiveLimits.min && (
            <p className="text-xs text-destructive">
              Select at least {electiveLimits.min} elective
              {electiveLimits.min !== 1 ? "s" : ""}
            </p>
          )}
        </div>
      )}

      {/* No courses message */}
      {compulsoryCourses.length === 0 && electiveCourses.length === 0 && (
        <p className="text-sm text-muted-foreground">
          No courses have been configured for this discipline yet.
        </p>
      )}
    </div>
  );
}
