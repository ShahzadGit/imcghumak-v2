// ============================================
// T063: ApplicationDashboard Component
// US5: Dashboard Stats with Program→Discipline→CourseCombination tree
// ============================================

"use client";

import { useState } from "react";
import { ChevronDown, ChevronRight, FileText, Clock, CheckCircle, XCircle } from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

import type {
  DashboardStats,
  ProgramStats,
  DisciplineStats,
  CourseCombinationStats,
} from "@/app/(dashboard)/dashboard/admin/admissions/applications/actions";

interface ApplicationDashboardProps {
  stats: DashboardStats;
  onFilterByCombo?: (programId: number, disciplineId: number, comboKey: string) => void;
}

export function ApplicationDashboard({ stats, onFilterByCombo }: ApplicationDashboardProps) {
  return (
    <div className="space-y-6">
      {/* Summary Cards */}
      <div className="grid gap-4 md:grid-cols-4">
        <StatCard
          title="Total Applicants"
          value={stats.totalApplications}
          icon={<FileText className="h-4 w-4 text-muted-foreground" />}
        />
        <StatCard
          title="Pending Applicants"
          value={stats.pending}
          icon={<Clock className="h-4 w-4 text-yellow-600" />}
          className="border-yellow-200 dark:border-yellow-900"
        />
        <StatCard
          title="Approved Applicants"
          value={stats.approved}
          icon={<CheckCircle className="h-4 w-4 text-green-600" />}
          className="border-green-200 dark:border-green-900"
        />
        <StatCard
          title="Rejected Applicants"
          value={stats.rejected}
          icon={<XCircle className="h-4 w-4 text-red-600" />}
          className="border-red-200 dark:border-red-900"
        />
      </div>

      {/* Collapsible Tree */}
      {stats.byProgram.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Breakdown by Program</CardTitle>
          </CardHeader>
          <CardContent className="space-y-1">
            {stats.byProgram.map((p) => (
              <ProgramNode key={p.program.id} program={p} onFilterByCombo={onFilterByCombo} />
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}

// ============================================
// Stat Card
// ============================================

function StatCard({
  title,
  value,
  icon,
  className,
}: {
  title: string;
  value: number;
  icon: React.ReactNode;
  className?: string;
}) {
  return (
    <Card className={className}>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium">{title}</CardTitle>
        {icon}
      </CardHeader>
      <CardContent>
        <div className="text-2xl font-bold">{value}</div>
      </CardContent>
    </Card>
  );
}

// ============================================
// Program Node
// ============================================

function ProgramNode({
  program,
  onFilterByCombo,
}: {
  program: ProgramStats;
  onFilterByCombo?: (programId: number, disciplineId: number, comboKey: string) => void;
}) {
  const [expanded, setExpanded] = useState(false);

  return (
    <div>
      <button
        onClick={() => setExpanded(!expanded)}
        className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm hover:bg-muted/50"
      >
        {expanded ? (
          <ChevronDown className="h-4 w-4 shrink-0" />
        ) : (
          <ChevronRight className="h-4 w-4 shrink-0" />
        )}
        <span className="font-medium">
          {program.program.name} ({program.program.code})
        </span>
        <StatusBadges
          total={program.total}
          pending={program.pending}
          approved={program.approved}
          rejected={program.rejected}
        />
      </button>
      {expanded && (
        <div className="ml-6 space-y-1">
          {program.disciplines.map((d) => (
            <DisciplineNode
              key={d.discipline.id}
              discipline={d}
              programId={program.program.id}
              onFilterByCombo={onFilterByCombo}
            />
          ))}
        </div>
      )}
    </div>
  );
}

// ============================================
// Discipline Node
// ============================================

function DisciplineNode({
  discipline,
  programId,
  onFilterByCombo,
}: {
  discipline: DisciplineStats;
  programId: number;
  onFilterByCombo?: (programId: number, disciplineId: number, comboKey: string) => void;
}) {
  const [expanded, setExpanded] = useState(false);

  return (
    <div>
      <button
        onClick={() => setExpanded(!expanded)}
        className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm hover:bg-muted/50"
      >
        {expanded ? (
          <ChevronDown className="h-4 w-4 shrink-0" />
        ) : (
          <ChevronRight className="h-4 w-4 shrink-0" />
        )}
        <span className="font-medium">
          {discipline.discipline.name} ({discipline.discipline.code})
        </span>
        <StatusBadges
          total={discipline.total}
          pending={discipline.pending}
          approved={discipline.approved}
          rejected={discipline.rejected}
        />
      </button>
      {expanded && (
        <div className="ml-6 space-y-0.5">
          {discipline.courseCombinations.map((combo) => (
            <ComboNode
              key={combo.electiveKey}
              combo={combo}
              programId={programId}
              disciplineId={discipline.discipline.id}
              onFilterByCombo={onFilterByCombo}
            />
          ))}
        </div>
      )}
    </div>
  );
}

// ============================================
// Course Combination Node (leaf)
// ============================================

function ComboNode({
  combo,
  programId,
  disciplineId,
  onFilterByCombo,
}: {
  combo: CourseCombinationStats;
  programId: number;
  disciplineId: number;
  onFilterByCombo?: (programId: number, disciplineId: number, comboKey: string) => void;
}) {
  return (
    <button
      onClick={() => onFilterByCombo?.(programId, disciplineId, combo.electiveKey)}
      className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm hover:bg-muted/50"
    >
      <span className="ml-4 text-muted-foreground">{combo.electiveKey}</span>
      <StatusBadges
        total={combo.total}
        pending={combo.pending}
        approved={combo.approved}
        rejected={combo.rejected}
      />
    </button>
  );
}

// ============================================
// Status Badges (inline)
// ============================================

function StatusBadges({
  total,
  pending,
  approved,
  rejected,
}: {
  total: number;
  pending: number;
  approved: number;
  rejected: number;
}) {
  return (
    <span className="ml-auto flex items-center gap-1.5">
      <Badge variant="secondary" className="text-xs px-1.5 py-0">
        {total}
      </Badge>
      {pending > 0 && (
        <Badge variant="outline" className="text-xs px-1.5 py-0 border-yellow-400 text-yellow-700 dark:text-yellow-400">
          {pending}
        </Badge>
      )}
      {approved > 0 && (
        <Badge variant="outline" className="text-xs px-1.5 py-0 border-green-400 text-green-700 dark:text-green-400">
          {approved}
        </Badge>
      )}
      {rejected > 0 && (
        <Badge variant="outline" className="text-xs px-1.5 py-0 border-red-400 text-red-700 dark:text-red-400">
          {rejected}
        </Badge>
      )}
    </span>
  );
}
