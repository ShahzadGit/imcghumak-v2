// ============================================
// T064/T099/T105: ApplicationList Component — Grouped by Student
// US5: Filterable, sortable, paginated grouped applicant list
// ============================================

"use client";

import { useState, useTransition, useCallback, Fragment } from "react";
import { format } from "date-fns";
import {
  Search,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  ArrowUpDown,
  Eye,
} from "lucide-react";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Checkbox } from "@/components/ui/checkbox";

import {
  listApplications,
  type GroupedApplicantItem,
  type GroupedListResult,
  type FilterOptions,
} from "@/app/(dashboard)/dashboard/admin/admissions/applications/actions";
import type { ListApplicationsInput } from "@/lib/validations/admin-applications";
import { BulkActions } from "./BulkActions";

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

const sourceColors: Record<string, string> = {
  ONLINE: "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-300",
  MANUAL:
    "bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-300",
};

// ============================================
// Props
// ============================================

interface ApplicationListProps {
  initialData?: GroupedListResult;
  filterOptions: FilterOptions;
  initialFilters?: Partial<ListApplicationsInput>;
}

export function ApplicationList({
  initialData,
  filterOptions,
  initialFilters,
}: ApplicationListProps) {
  const [result, setResult] = useState<GroupedListResult>(
    initialData ?? { items: [], total: 0, page: 1, pageSize: 25 }
  );
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  // Filter state
  const [filters, setFilters] = useState<ListApplicationsInput>({
    windowId: initialFilters?.windowId,
    programId: initialFilters?.programId,
    disciplineId: initialFilters?.disciplineId,
    status: initialFilters?.status,
    source: initialFilters?.source,
    search: initialFilters?.search ?? "",
    courseCombinationKey: initialFilters?.courseCombinationKey,
    sortBy: initialFilters?.sortBy ?? "applicationDate",
    sortOrder: initialFilters?.sortOrder ?? "desc",
    page: initialFilters?.page ?? 1,
    pageSize: initialFilters?.pageSize ?? 25,
  });

  // Expanded rows (student IDs)
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());

  // Selection state for bulk actions — student IDs (all their choice IDs sent to bulk)
  const [selectedStudentIds, setSelectedStudentIds] = useState<Set<string>>(
    new Set()
  );

  const fetchData = useCallback(
    (newFilters: ListApplicationsInput) => {
      setError(null);
      startTransition(async () => {
        const res = await listApplications(newFilters);
        if (res.success) {
          setResult(res.data);
          setSelectedStudentIds(new Set());
          setExpandedIds(new Set());
        } else {
          setError(res.error);
        }
      });
    },
    []
  );

  const updateFilter = useCallback(
    (key: keyof ListApplicationsInput, value: unknown) => {
      const updated = { ...filters, [key]: value, page: 1 };
      setFilters(updated);
      fetchData(updated);
    },
    [filters, fetchData]
  );

  const handleSort = useCallback(
    (column: "applicationDate" | "marksObtained" | "fullName") => {
      const newOrder =
        filters.sortBy === column && filters.sortOrder === "desc"
          ? "asc"
          : "desc";
      const updated = {
        ...filters,
        sortBy: column,
        sortOrder: newOrder as "asc" | "desc",
      };
      setFilters(updated);
      fetchData(updated);
    },
    [filters, fetchData]
  );

  const handlePageChange = useCallback(
    (newPage: number) => {
      const updated = { ...filters, page: newPage };
      setFilters(updated);
      fetchData(updated);
    },
    [filters, fetchData]
  );

  const toggleExpand = useCallback((studentId: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(studentId)) next.delete(studentId);
      else next.add(studentId);
      return next;
    });
  }, []);

  // Select all PENDING students on current page
  const pendingItems = result.items.filter(
    (item) => item.derivedStatus === "PENDING"
  );

  const handleSelectAll = useCallback(
    (checked: boolean) => {
      if (checked) {
        setSelectedStudentIds(
          new Set(pendingItems.map((item) => item.studentId))
        );
      } else {
        setSelectedStudentIds(new Set());
      }
    },
    [pendingItems]
  );

  const handleSelectOne = useCallback(
    (studentId: string, checked: boolean) => {
      setSelectedStudentIds((prev) => {
        const next = new Set(prev);
        if (checked) next.add(studentId);
        else next.delete(studentId);
        return next;
      });
    },
    []
  );

  // Collect all application IDs for selected students (for bulk actions)
  const selectedApplicationIds = result.items
    .filter((item) => selectedStudentIds.has(item.studentId))
    .flatMap((item) => item.choices.map((c) => c.id));

  const handleBulkComplete = useCallback(() => {
    setSelectedStudentIds(new Set());
    fetchData(filters);
  }, [filters, fetchData]);

  const totalPages = Math.ceil(result.total / result.pageSize);
  const allSelected =
    pendingItems.length > 0 &&
    pendingItems.every((i) => selectedStudentIds.has(i.studentId));

  // Summarize choices for the main row
  const choicesSummary = (item: GroupedApplicantItem) => {
    return item.choices
      .map((c) => `${c.discipline.code} (#${c.preferenceOrder})`)
      .join(", ");
  };

  // T105: Bulk buttons disabled when no window selected
  const windowSelected = !!filters.windowId;

  return (
    <div className="space-y-4">
      {/* Filter Bar */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search name or CNIC..."
            value={filters.search ?? ""}
            onChange={(e) => {
              setFilters((prev) => ({ ...prev, search: e.target.value }));
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") updateFilter("search", filters.search);
            }}
            className="pl-8 w-[200px]"
          />
        </div>

        <Select
          value={filters.windowId?.toString() ?? "all"}
          onValueChange={(v) =>
            updateFilter("windowId", v === "all" ? undefined : Number(v))
          }
        >
          <SelectTrigger className="w-[240px]">
            <SelectValue placeholder="All Windows" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Windows</SelectItem>
            {filterOptions.windows.map((w) => (
              <SelectItem key={w.id} value={w.id.toString()}>
                {w.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select
          value={filters.status ?? "all"}
          onValueChange={(v) =>
            updateFilter("status", v === "all" ? undefined : v)
          }
        >
          <SelectTrigger className="w-[130px]">
            <SelectValue placeholder="All Statuses" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Statuses</SelectItem>
            <SelectItem value="PENDING">Pending</SelectItem>
            <SelectItem value="APPROVED">Approved</SelectItem>
            <SelectItem value="REJECTED">Rejected</SelectItem>
          </SelectContent>
        </Select>

        <Select
          value={filters.source ?? "all"}
          onValueChange={(v) =>
            updateFilter("source", v === "all" ? undefined : v)
          }
        >
          <SelectTrigger className="w-[130px]">
            <SelectValue placeholder="All Sources" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Sources</SelectItem>
            <SelectItem value="ONLINE">Online</SelectItem>
            <SelectItem value="MANUAL">Manual</SelectItem>
          </SelectContent>
        </Select>

        <Select
          value={filters.programId?.toString() ?? "all"}
          onValueChange={(v) =>
            updateFilter("programId", v === "all" ? undefined : Number(v))
          }
        >
          <SelectTrigger className="w-[160px]">
            <SelectValue placeholder="All Programs" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Programs</SelectItem>
            {filterOptions.programs.map((p) => (
              <SelectItem key={p.id} value={p.id.toString()}>
                {p.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Bulk Actions Toolbar */}
      {selectedStudentIds.size > 0 && (() => {
        const nonPendingSelected = result.items.filter(
          (item) =>
            selectedStudentIds.has(item.studentId) &&
            item.derivedStatus !== "PENDING"
        );

        if (nonPendingSelected.length > 0) {
          return (
            <Alert className="border-yellow-400 bg-yellow-50 dark:bg-yellow-950">
              <AlertDescription className="text-sm text-yellow-800 dark:text-yellow-300">
                {nonPendingSelected.length} selected applicant
                {nonPendingSelected.length > 1 ? "s are" : " is"} already{" "}
                {nonPendingSelected.map((s) => s.derivedStatus).join("/")}
                . Please deselect them before performing bulk actions.
                <span className="block mt-1 text-xs">
                  Non-pending:{" "}
                  {nonPendingSelected.map((s) => s.fullName).join(", ")}
                </span>
              </AlertDescription>
            </Alert>
          );
        }

        return (
          <BulkActions
            selectedIds={selectedApplicationIds}
            onComplete={handleBulkComplete}
            windowSelected={windowSelected}
            groupedItems={result.items}
            selectedStudentIds={selectedStudentIds}
          />
        );
      })()}

      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {/* Table — Grouped by Student */}
      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-[40px]">
                <Checkbox
                  checked={allSelected}
                  onCheckedChange={(checked) => handleSelectAll(!!checked)}
                  aria-label="Select all applicants"
                />
              </TableHead>
              <TableHead className="w-[40px]" />
              <TableHead>
                <button
                  onClick={() => handleSort("fullName")}
                  className="flex items-center gap-1 hover:text-foreground"
                >
                  Student <ArrowUpDown className="h-3 w-3" />
                </button>
              </TableHead>
              <TableHead>CNIC</TableHead>
              <TableHead>Choices</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>
                <button
                  onClick={() => handleSort("marksObtained")}
                  className="flex items-center gap-1 hover:text-foreground"
                >
                  Merit % <ArrowUpDown className="h-3 w-3" />
                </button>
              </TableHead>
              <TableHead>
                <button
                  onClick={() => handleSort("applicationDate")}
                  className="flex items-center gap-1 hover:text-foreground"
                >
                  Date <ArrowUpDown className="h-3 w-3" />
                </button>
              </TableHead>
              <TableHead className="w-[60px]">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isPending ? (
              <TableRow>
                <TableCell
                  colSpan={9}
                  className="text-center py-8 text-muted-foreground"
                >
                  Loading...
                </TableCell>
              </TableRow>
            ) : result.items.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={9}
                  className="text-center py-8 text-muted-foreground"
                >
                  No applicants found
                </TableCell>
              </TableRow>
            ) : (
              result.items.map((item) => {
                const isExpanded = expandedIds.has(item.studentId);
                const firstChoiceId = item.choices[0]?.id;

                return (
                  <Fragment key={item.studentId}>
                    {/* Main student row */}
                    <TableRow
                      className="cursor-pointer hover:bg-muted/50"
                      onClick={() => toggleExpand(item.studentId)}
                    >
                      <TableCell onClick={(e) => e.stopPropagation()}>
                        <Checkbox
                          checked={selectedStudentIds.has(item.studentId)}
                          onCheckedChange={(checked) =>
                            handleSelectOne(item.studentId, !!checked)
                          }
                          aria-label={`Select ${item.fullName}`}
                        />
                      </TableCell>
                      <TableCell>
                        {isExpanded ? (
                          <ChevronUp className="h-4 w-4 text-muted-foreground" />
                        ) : (
                          <ChevronDown className="h-4 w-4 text-muted-foreground" />
                        )}
                      </TableCell>
                      <TableCell className="font-medium">
                        {item.fullName}
                      </TableCell>
                      <TableCell className="text-muted-foreground text-sm">
                        {item.cnic ?? "—"}
                      </TableCell>
                      <TableCell className="text-sm">
                        {choicesSummary(item)}
                      </TableCell>
                      <TableCell>
                        <Badge
                          className={
                            statusColors[item.derivedStatus] ?? ""
                          }
                          variant="secondary"
                        >
                          {item.derivedStatus}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        {item.meritPercentage !== null
                          ? `${item.meritPercentage}%`
                          : "—"}
                      </TableCell>
                      <TableCell className="text-sm">
                        {format(
                          new Date(item.applicationDate),
                          "dd MMM yyyy"
                        )}
                      </TableCell>
                      <TableCell onClick={(e) => e.stopPropagation()}>
                        {firstChoiceId && (
                          <Button variant="ghost" size="icon" asChild>
                            <Link
                              href={`/dashboard/admin/admissions/applications/${firstChoiceId}`}
                            >
                              <Eye className="h-4 w-4" />
                              <span className="sr-only">View details</span>
                            </Link>
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>

                    {/* Expanded sub-rows — individual choices */}
                    {isExpanded &&
                      item.choices.map((choice) => (
                        <TableRow
                          key={choice.id}
                          className="bg-muted/30 border-l-4 border-l-muted"
                        >
                          <TableCell />
                          <TableCell />
                          <TableCell className="pl-8 text-sm text-muted-foreground">
                            Preference #{choice.preferenceOrder}
                          </TableCell>
                          <TableCell className="text-sm">
                            {choice.program.code}
                          </TableCell>
                          <TableCell className="text-sm">
                            {choice.discipline.name}
                          </TableCell>
                          <TableCell>
                            {choice.isSuperseded ? (
                              <Badge
                                className={statusColors["SUPERSEDED"]}
                                variant="secondary"
                              >
                                Superseded
                              </Badge>
                            ) : (
                              <Badge
                                className={
                                  statusColors[choice.status] ?? ""
                                }
                                variant="secondary"
                              >
                                {choice.status}
                              </Badge>
                            )}
                          </TableCell>
                          <TableCell className="text-sm">
                            <Badge
                              className={
                                sourceColors[choice.source] ?? ""
                              }
                              variant="secondary"
                            >
                              {choice.source}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-sm">
                            {format(
                              new Date(choice.applicationDate),
                              "dd MMM yyyy"
                            )}
                          </TableCell>
                          <TableCell />
                        </TableRow>
                      ))}
                  </Fragment>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between">
          <p className="text-sm text-muted-foreground">
            Showing {(result.page - 1) * result.pageSize + 1} to{" "}
            {Math.min(result.page * result.pageSize, result.total)} of{" "}
            {result.total} applicants
          </p>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => handlePageChange(result.page - 1)}
              disabled={result.page <= 1 || isPending}
            >
              <ChevronLeft className="h-4 w-4" />
              Previous
            </Button>
            <span className="text-sm">
              Page {result.page} of {totalPages}
            </span>
            <Button
              variant="outline"
              size="sm"
              onClick={() => handlePageChange(result.page + 1)}
              disabled={result.page >= totalPages || isPending}
            >
              Next
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
