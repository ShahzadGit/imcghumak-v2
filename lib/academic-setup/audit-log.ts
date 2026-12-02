// ============================================
// 004-academic-setup T090: read-only audit-log query (FR-070, research D6)
// Server only. Uses the AuditLog indexes [entityType, entityId] and [createdAt]; newest first, 50 per page.
// The caller checks the "audit.view" permission.
// ============================================

import type { Prisma, PrismaClient } from "@prisma/client";
import type { AuditFilters } from "./audit-filters";

export const AUDIT_PAGE_SIZE = 50;

export type AuditRow = {
  id: number;
  createdAt: Date;
  actor: string | null;
  action: string;
  entityType: string;
  entityId: string;
  session: string | null;
  reason: string | null;
  details: string | null;
};

export type AuditPage = { rows: AuditRow[]; total: number; page: number; pageCount: number; entityTypes: string[] };

export async function getAuditLog(db: PrismaClient, f: AuditFilters): Promise<AuditPage> {
  const createdAt: Prisma.DateTimeFilter = {};
  if (f.from) createdAt.gte = f.from;
  if (f.to) createdAt.lt = f.to;
  const where: Prisma.AuditLogWhereInput = {
    ...(f.entityType ? { entityType: f.entityType } : {}),
    ...(f.from || f.to ? { createdAt } : {}),
  };

  const [total, types] = await Promise.all([
    db.auditLog.count({ where }),
    db.auditLog.findMany({ distinct: ["entityType"], select: { entityType: true }, orderBy: { entityType: "asc" } }),
  ]);
  const pageCount = Math.max(1, Math.ceil(total / AUDIT_PAGE_SIZE));
  const page = Math.min(f.page, pageCount);

  const rows = await db.auditLog.findMany({
    where,
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    skip: (page - 1) * AUDIT_PAGE_SIZE,
    take: AUDIT_PAGE_SIZE,
    select: {
      id: true,
      createdAt: true,
      action: true,
      entityType: true,
      entityId: true,
      reason: true,
      details: true,
      actor: { select: { name: true, email: true } },
      session: { select: { name: true } },
    },
  });

  return {
    rows: rows.map((r) => ({
      id: r.id,
      createdAt: r.createdAt,
      actor: r.actor ? (r.actor.name ?? r.actor.email) : null,
      action: r.action,
      entityType: r.entityType,
      entityId: r.entityId,
      session: r.session?.name ?? null,
      reason: r.reason,
      details: r.details == null ? null : JSON.stringify(r.details, null, 2),
    })),
    total,
    page,
    pageCount,
    entityTypes: types.map((t) => t.entityType),
  };
}
