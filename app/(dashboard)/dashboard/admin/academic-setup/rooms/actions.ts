// ============================================
// T072 (004-academic-setup P3): room and room-type actions (US6)
// FR-052, FR-056, FR-059. Contract: specs/004-academic-setup/contracts/p3-timetable.ts
// A room that holds timetable entries can be deactivated (its entries are then flagged by the engine's
// ROOM_INACTIVE warning) but not deleted.
// ============================================

"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { AUDIT_ACTIONS, writeAudit } from "@/lib/audit";
import { requirePermission } from "@/lib/academic-setup/require-permission";
import { SetupError, type ActionResult } from "@/lib/academic-setup/types";
import { failFrom, TX_OPTIONS } from "@/lib/timetable/action-utils";
import { deleteRoomSchema, roomSchema, roomTypeSchema, type RoomInput, type RoomTypeInput } from "@/lib/validations/rooms";

const ROOMS_PATH = "/dashboard/admin/academic-setup/rooms";
const TIMETABLE_PATH = "/dashboard/admin/academic-setup/timetable";

export type RoomsData = {
  roomTypes: { id: number; name: string; isActive: boolean; rooms: number }[];
  rooms: {
    id: number;
    name: string;
    building: string;
    floor: string | null;
    roomTypeId: number;
    roomType: string;
    capacity: number | null;
    isActive: boolean;
    entries: number;
  }[];
};

export async function getRoomsData(): Promise<ActionResult<RoomsData>> {
  const grant = await requirePermission("rooms.manage");
  if (!grant.ok) return { success: false, error: grant.error, code: grant.code };
  try {
    const [types, rooms] = await Promise.all([
      prisma.roomType.findMany({ select: { id: true, name: true, isActive: true, _count: { select: { rooms: true } } }, orderBy: { name: "asc" } }),
      prisma.room.findMany({
        select: {
          id: true,
          name: true,
          building: true,
          floor: true,
          roomTypeId: true,
          capacity: true,
          isActive: true,
          roomType: { select: { name: true } },
          _count: { select: { timetableEntries: true } },
        },
        orderBy: [{ building: "asc" }, { name: "asc" }],
      }),
    ]);
    return {
      success: true,
      data: {
        roomTypes: types.map((t) => ({ id: t.id, name: t.name, isActive: t.isActive, rooms: t._count.rooms })),
        rooms: rooms.map((r) => ({
          id: r.id,
          name: r.name,
          building: r.building,
          floor: r.floor,
          roomTypeId: r.roomTypeId,
          roomType: r.roomType.name,
          capacity: r.capacity,
          isActive: r.isActive,
          entries: r._count.timetableEntries,
        })),
      },
    };
  } catch (error) {
    return failFrom(error, "Failed to load rooms");
  }
}

export async function saveRoomType(input: RoomTypeInput): Promise<ActionResult<{ id: number }>> {
  const grant = await requirePermission("roomTypes.manage");
  if (!grant.ok) return { success: false, error: grant.error, code: grant.code };
  const parsed = roomTypeSchema.safeParse(input);
  if (!parsed.success) return { success: false, error: parsed.error.errors[0].message, code: "VALIDATION" };
  const { id, name, isActive } = parsed.data;
  try {
    const row = await prisma.$transaction(async (tx) => {
      const saved = id
        ? await tx.roomType.update({ where: { id }, data: { name, isActive }, select: { id: true } })
        : await tx.roomType.create({ data: { name, isActive }, select: { id: true } });
      await writeAudit(tx, {
        actorId: grant.userId,
        action: AUDIT_ACTIONS.ROOM_CHANGED,
        entityType: "RoomType",
        entityId: saved.id,
        details: { name, isActive, created: !id },
      });
      return saved;
    }, TX_OPTIONS);
    revalidatePath(ROOMS_PATH);
    return { success: true, data: { id: row.id } };
  } catch (error) {
    return failFrom(error, "Failed to save the room type", "A room type with this name already exists");
  }
}

/** Errors: CONFLICT (same name in the building, US6-AS5). Deactivation returns the entries it flags (FR-056). */
export async function saveRoom(input: RoomInput): Promise<ActionResult<{ id: number; flaggedEntries: number }>> {
  const grant = await requirePermission("rooms.manage");
  if (!grant.ok) return { success: false, error: grant.error, code: grant.code };
  const parsed = roomSchema.safeParse(input);
  if (!parsed.success) return { success: false, error: parsed.error.errors[0].message, code: "VALIDATION" };
  const { id, name, building, floor, roomTypeId, capacity, isActive } = parsed.data;
  try {
    const result = await prisma.$transaction(async (tx) => {
      const type = await tx.roomType.findUnique({ where: { id: roomTypeId }, select: { isActive: true } });
      if (!type) throw new SetupError("NOT_FOUND", "Room type not found");
      const data = { name, building, floor: floor ?? null, roomTypeId, capacity: capacity ?? null, isActive };
      let flaggedEntries = 0;
      let roomId: number;
      if (id) {
        const before = await tx.room.findUnique({ where: { id }, select: { isActive: true } });
        if (!before) throw new SetupError("NOT_FOUND", "Room not found");
        // An existing room may stay on a type that was later deactivated; only new rooms need an active type
        await tx.room.update({ where: { id }, data });
        roomId = id;
        if (before.isActive && !isActive) flaggedEntries = await tx.timetableEntry.count({ where: { roomId: id } });
      } else {
        if (!type.isActive) throw new SetupError("PRECONDITION", "That room type is inactive");
        roomId = (await tx.room.create({ data, select: { id: true } })).id;
      }
      await writeAudit(tx, {
        actorId: grant.userId,
        action: AUDIT_ACTIONS.ROOM_CHANGED,
        entityType: "Room",
        entityId: roomId,
        details: { ...data, created: !id, flaggedEntries },
      });
      return { id: roomId, flaggedEntries };
    }, TX_OPTIONS);
    revalidatePath(ROOMS_PATH);
    if (result.flaggedEntries > 0) revalidatePath(TIMETABLE_PATH);
    return { success: true, data: result };
  } catch (error) {
    return failFrom(error, "Failed to save the room", "A room with this name already exists in that building");
  }
}

/** PRECONDITION when any entry uses the room: "Deactivate instead" (US6-AS6). */
export async function deleteRoom(input: { id: number }): Promise<ActionResult<{ id: number }>> {
  const grant = await requirePermission("rooms.manage");
  if (!grant.ok) return { success: false, error: grant.error, code: grant.code };
  const parsed = deleteRoomSchema.safeParse(input);
  if (!parsed.success) return { success: false, error: parsed.error.errors[0].message, code: "VALIDATION" };
  const { id } = parsed.data;
  try {
    await prisma.$transaction(async (tx) => {
      const room = await tx.room.findUnique({ where: { id }, select: { name: true, building: true, _count: { select: { timetableEntries: true } } } });
      if (!room) throw new SetupError("NOT_FOUND", "Room not found");
      if (room._count.timetableEntries > 0) {
        throw new SetupError("PRECONDITION", `${room.name} is used in the timetable; deactivate it instead`);
      }
      await tx.room.delete({ where: { id } });
      await writeAudit(tx, {
        actorId: grant.userId,
        action: AUDIT_ACTIONS.ROOM_CHANGED,
        entityType: "Room",
        entityId: id,
        details: { name: room.name, building: room.building, deleted: true },
      });
    }, TX_OPTIONS);
    revalidatePath(ROOMS_PATH);
    return { success: true, data: { id } };
  } catch (error) {
    return failFrom(error, "Failed to delete the room");
  }
}
