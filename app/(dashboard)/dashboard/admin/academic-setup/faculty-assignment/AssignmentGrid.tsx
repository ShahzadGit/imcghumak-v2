"use client";

// ============================================
// T056 (004-academic-setup P2): sections × courses assignment grid (US5; FR-040–FR-045, SC-004)
// ARIA grid with one tab stop: arrow keys, Home/End and Ctrl+Home/End move between cells;
// Enter or Space opens the cell (teacher picker for ADMIN, history for everyone).
// Flagged teachers (deactivated) and combined classes are shown with text, not colour alone.
// ============================================

import { memo, useCallback, useRef, useState } from "react";
import { AlertTriangle, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { AssignmentGrid as GridData, GridCell } from "./actions";
import type { AssignmentPermissions } from "./FacultyAssignmentClient";
import { CellDialog, type CellTarget } from "./CellDialog";
import { CourseTargetDialog } from "./CourseTargetDialog";

interface AssignmentGridProps {
  grid: GridData;
  sessionId: number;
  permissions: AssignmentPermissions;
  onChanged: (message: string) => void;
  onEditCombined: (classGroupId: number, courseId: number, sectionIds: number[]) => void;
}

type Pos = { row: number; col: number };

export function AssignmentGrid({ grid, sessionId, permissions, onChanged, onEditCombined }: AssignmentGridProps) {
  const [focus, setFocus] = useState<Pos>({ row: 0, col: 0 });
  const [open, setOpen] = useState<CellTarget | null>(null);
  const [targetCourseId, setTargetCourseId] = useState<number | null>(null);
  const cellRefs = useRef(new Map<string, HTMLTableCellElement>());

  const rows = grid.sections.length;
  const cols = grid.courses.length;

  const moveTo = useCallback((pos: Pos) => {
    setFocus(pos);
    cellRefs.current.get(`${pos.row}:${pos.col}`)?.focus();
  }, []);

  function onKeyDown(event: React.KeyboardEvent, pos: Pos) {
    const last = { row: rows - 1, col: cols - 1 };
    let next: Pos | null = null;
    switch (event.key) {
      case "ArrowRight":
        next = { row: pos.row, col: Math.min(pos.col + 1, last.col) };
        break;
      case "ArrowLeft":
        next = { row: pos.row, col: Math.max(pos.col - 1, 0) };
        break;
      case "ArrowDown":
        next = { row: Math.min(pos.row + 1, last.row), col: pos.col };
        break;
      case "ArrowUp":
        next = { row: Math.max(pos.row - 1, 0), col: pos.col };
        break;
      case "Home":
        next = event.ctrlKey ? { row: 0, col: 0 } : { row: pos.row, col: 0 };
        break;
      case "End":
        next = event.ctrlKey ? last : { row: pos.row, col: last.col };
        break;
      case "Enter":
      case " ":
        event.preventDefault();
        openCell(pos);
        return;
      default:
        return;
    }
    event.preventDefault();
    moveTo(next);
  }

  function openCell(pos: Pos) {
    const section = grid.sections[pos.row];
    const course = grid.courses[pos.col];
    const cell = grid.cells[`${section.id}:${course.id}`];
    if (!cell) return;
    setFocus(pos);
    setOpen({ section, course, cell });
  }

  const targetCourse = grid.courses.find((c) => c.id === targetCourseId) ?? null;

  return (
    <div className="space-y-2">
      <p id="assignment-grid-help" className="text-sm text-muted-foreground">
        Use the arrow keys to move between cells and Enter to open one.
        {permissions.canEdit ? " Open a cell to choose or change its teacher." : " Open a cell to see its history."}
      </p>
      <div className="overflow-x-auto rounded-md border">
        <table role="grid" aria-label="Teachers by section and course" aria-describedby="assignment-grid-help" className="w-full text-sm">
          <thead>
            <tr>
              <th scope="col" className="sticky left-0 z-10 bg-background p-2 text-left font-medium">
                Section
              </th>
              {grid.courses.map((course) => (
                <th key={course.id} scope="col" className="min-w-40 p-2 text-left align-top font-medium">
                  <div>{course.code}</div>
                  <div className="font-normal text-muted-foreground">{course.name}</div>
                  <div className="font-normal text-muted-foreground">
                    {course.isCompulsory ? "Compulsory" : "Elective"} ·{" "}
                    {course.weeklyPeriods ? `${course.weeklyPeriods}/week` : "no target"}
                  </div>
                  {permissions.canEditTargets && (
                    <Button
                      type="button"
                      size="sm"
                      variant="link"
                      className="h-auto p-0"
                      onClick={() => setTargetCourseId(course.id)}
                      aria-label={`Set weekly target for ${course.code}`}
                    >
                      Set target
                    </Button>
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {grid.sections.map((section, row) => (
              <tr key={section.id} className="border-t">
                <th scope="row" className="sticky left-0 z-10 bg-background p-2 text-left font-medium">
                  {section.name}
                  <div className="font-normal text-muted-foreground">{section.discipline}</div>
                </th>
                {grid.courses.map((course, col) => {
                  const cell = grid.cells[`${section.id}:${course.id}`];
                  const isFocus = focus.row === row && focus.col === col;
                  return (
                    <td
                      key={course.id}
                      role="gridcell"
                      tabIndex={isFocus ? 0 : -1}
                      ref={(el) => {
                        if (el) cellRefs.current.set(`${row}:${col}`, el);
                        else cellRefs.current.delete(`${row}:${col}`);
                      }}
                      aria-disabled={cell ? undefined : true}
                      onKeyDown={(e) => onKeyDown(e, { row, col })}
                      onClick={() => openCell({ row, col })}
                      onFocus={() => setFocus({ row, col })}
                      className={`p-2 align-top outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                        cell ? "cursor-pointer hover:bg-muted/50" : "bg-muted/30 text-muted-foreground"
                      }`}
                    >
                      {cell ? <CellContent cell={cell} /> : <span>Not taken</span>}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {open && (
        <CellDialog
          target={open}
          sessionId={sessionId}
          faculty={grid.faculty}
          permissions={permissions}
          onClose={(message) => {
            setOpen(null);
            moveTo(focus);
            if (message) onChanged(message);
          }}
          onEditCombined={(classGroupId, sectionIds) => {
            setOpen(null);
            onEditCombined(classGroupId, open.course.id, sectionIds);
          }}
        />
      )}
      {targetCourse && (
        <CourseTargetDialog
          course={targetCourse}
          onClose={(message) => {
            setTargetCourseId(null);
            if (message) onChanged(message);
          }}
        />
      )}
    </div>
  );
}

const CellContent = memo(function CellContent({ cell }: { cell: GridCell }) {
  return (
    <div className="space-y-1">
      {cell.teacher ? (
        <div className={cell.teacher.flagged ? "font-medium text-destructive" : "font-medium"}>
          {cell.teacher.name}
          {cell.teacher.flagged && (
            <span className="mt-0.5 flex items-center gap-1 text-xs">
              <AlertTriangle className="size-3.5" aria-hidden="true" />
              Deactivated, needs a new teacher
            </span>
          )}
        </div>
      ) : (
        <div className="italic text-muted-foreground">No teacher</div>
      )}
      <div className="text-xs text-muted-foreground">{cell.studentCount} students</div>
      {cell.isCombined && (
        <Badge variant="secondary" className="gap-1 font-normal">
          <Users className="size-3" aria-hidden="true" />
          Combined with {cell.combinedWith.join(", ")}
        </Badge>
      )}
    </div>
  );
});
