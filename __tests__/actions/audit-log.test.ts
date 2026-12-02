// ============================================
// 004-academic-setup T090: audit-log viewer query (FR-070) — read-only, newest first, filtered by entity and date
// ============================================

import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { cleanupTag, createUser, TAG } from "../helpers/factories";
import { AUDIT_PAGE_SIZE, getAuditLog } from "@/lib/academic-setup/audit-log";

// Entity types made unique to this run, so other rows in the shared DB never match
const ENTITY_A = `${TAG}Room`;
const ENTITY_B = `${TAG}Shift`;
let actorName = "";

beforeAll(async () => {
  const actor = await createUser("ADMIN", "auditor");
  actorName = actor.name ?? "";
  const base = new Date(2026, 10, 10, 9, 0);
  await prisma.auditLog.createMany({
    data: [
      ...Array.from({ length: AUDIT_PAGE_SIZE + 2 }, (_, i) => ({
        actorId: actor.id,
        action: "ROOM_CHANGED",
        entityType: ENTITY_A,
        entityId: String(i),
        createdAt: new Date(base.getTime() + i * 60_000),
      })),
      { actorId: actor.id, action: "SHIFT_CHANGED", entityType: ENTITY_B, entityId: "1", createdAt: new Date(2026, 10, 12, 8, 0), reason: "Evening moved" },
      { actorId: null, action: "SHIFT_CHANGED", entityType: ENTITY_B, entityId: "2", createdAt: new Date(2026, 10, 13, 23, 59) },
    ],
  });
});

afterAll(async () => {
  await prisma.auditLog.deleteMany({ where: { entityType: { in: [ENTITY_A, ENTITY_B] } } });
  await cleanupTag();
});

describe("getAuditLog", () => {
  it("filters by entity, newest first, and pages", async () => {
    const first = await getAuditLog(prisma, { entityType: ENTITY_A, from: null, to: null, page: 1 });
    expect(first.total).toBe(AUDIT_PAGE_SIZE + 2);
    expect(first.rows).toHaveLength(AUDIT_PAGE_SIZE);
    expect(first.rows[0].entityId).toBe(String(AUDIT_PAGE_SIZE + 1));
    expect(first.rows[0].actor).toBe(actorName);
    const second = await getAuditLog(prisma, { entityType: ENTITY_A, from: null, to: null, page: 2 });
    expect(second.rows.map((r) => r.entityId)).toEqual(["1", "0"]);
  });

  it("filters by a date range (from inclusive, to exclusive)", async () => {
    const out = await getAuditLog(prisma, {
      entityType: ENTITY_B,
      from: new Date(2026, 10, 13),
      to: new Date(2026, 10, 14),
      page: 1,
    });
    expect(out.rows.map((r) => r.entityId)).toEqual(["2"]);
    expect(out.rows[0].actor).toBeNull();
  });

  it("returns the reason and lists the entity types for the filter", async () => {
    const out = await getAuditLog(prisma, { entityType: ENTITY_B, from: null, to: null, page: 1 });
    expect(out.rows.find((r) => r.entityId === "1")?.reason).toBe("Evening moved");
    expect(out.entityTypes).toEqual(expect.arrayContaining([ENTITY_A, ENTITY_B]));
  });

  it("clamps a page past the end to the last page", async () => {
    const out = await getAuditLog(prisma, { entityType: ENTITY_A, from: null, to: null, page: 99 });
    expect(out.page).toBe(2);
    expect(out.rows).toHaveLength(2);
  });
});
