// ============================================
// T081, T109 (004-academic-setup P3b): printable period-wise timetable (US7; FR-058, SC-008)
// ?view=section|teacher|room&id=…&session=…&state=DRAFT|PUBLISHED
// Renders PeriodGrid alone on one A4 landscape page; everything else on the page is hidden when printing.
// ============================================

import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { can } from "@/lib/academic-setup/permissions";
import { prisma } from "@/lib/prisma";
import { PeriodGrid } from "@/components/timetable/PeriodGrid";
import { roomPeriodView, sectionPeriodView, teacherPeriodView } from "@/lib/timetable/views";
import { PrintButton } from "./PrintButton";

export const metadata = {
  title: "Print timetable | Schedule",
  description: "Printable timetable by period",
};

const PRINT_CSS = `
@page { size: A4 landscape; margin: 10mm; }
@media print {
  body * { visibility: hidden !important; }
  .print-area, .print-area * { visibility: visible !important; }
  .print-area { position: absolute; inset: 0 auto auto 0; width: 100%; }
  .print-area table { page-break-inside: avoid; }
}
`;

type Params = { view?: string; id?: string; session?: string; state?: string };

export default async function TimetablePrintPage({ searchParams }: { searchParams: Promise<Params> }) {
  const session = await auth();
  if (!session?.user) redirect("/login");
  if (!can(session.user.role, "timetable.print")) redirect("/dashboard");

  const { view, id, session: sessionParam, state: stateParam } = await searchParams;
  const state = stateParam === "DRAFT" ? "DRAFT" : "PUBLISHED";
  const academicSession = sessionParam
    ? await prisma.academicSession.findUnique({ where: { id: Number(sessionParam) || 0 }, select: { id: true, name: true } })
    : await prisma.academicSession.findFirst({ where: { isActive: true }, select: { id: true, name: true } });

  let grid = null;
  if (academicSession && id) {
    if (view === "section" && Number(id)) grid = await sectionPeriodView(prisma, academicSession.id, Number(id), state);
    else if (view === "teacher") grid = await teacherPeriodView(prisma, academicSession.id, id, state);
    else if (view === "room" && Number(id)) grid = await roomPeriodView(prisma, academicSession.id, Number(id), state);
  }

  if (!grid || !academicSession) {
    return (
      <p role="alert" className="text-destructive">
        Timetable not found. Open it from the Timetable page and use Print.
      </p>
    );
  }

  return (
    <div className="space-y-4">
      <style>{PRINT_CSS}</style>
      <div className="flex items-center justify-between gap-4 print:hidden">
        <p className="text-sm text-muted-foreground">
          {state === "DRAFT" ? "Draft (not yet published)" : "Published"} · Session {academicSession.name}
        </p>
        <PrintButton />
      </div>
      <div className="print-area">
        <PeriodGrid
          grid={{ ...grid, title: `${grid.title} · ${academicSession.name}${state === "DRAFT" ? " · DRAFT" : ""}` }}
          hide={view === "teacher" ? { teacher: true } : view === "section" ? { sections: true } : undefined}
        />
      </div>
    </div>
  );
}
