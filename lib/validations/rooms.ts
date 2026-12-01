// ============================================
// T069 (004-academic-setup P3): room and room-type schemas (FR-052)
// Contract: specs/004-academic-setup/contracts/p3-timetable.ts
// ============================================

import { z } from "zod";

export const roomTypeSchema = z.object({
  id: z.coerce.number().int().positive().optional(),
  name: z.string().trim().min(1, "Name is required").max(40, "Name is too long"),
  isActive: z.boolean().default(true),
});
export type RoomTypeInput = z.input<typeof roomTypeSchema>;

const optionalText = (max: number) =>
  z.preprocess((v) => (typeof v === "string" && v.trim() === "" ? undefined : v), z.string().trim().max(max).optional());

export const roomSchema = z.object({
  id: z.coerce.number().int().positive().optional(),
  name: z.string().trim().min(1, "Name is required").max(40, "Name is too long"),
  building: z.string().trim().min(1, "Building is required").max(60, "Building is too long"),
  floor: optionalText(20),
  roomTypeId: z.coerce.number().int().positive("Choose a room type"),
  capacity: z.preprocess(
    (v) => (v === "" || v === null || v === undefined ? undefined : v),
    z.coerce.number().int("Capacity must be a whole number").min(1, "Capacity must be at least 1").max(1000).optional()
  ),
  isActive: z.boolean().default(true),
});
export type RoomInput = z.input<typeof roomSchema>;
export type RoomValues = z.output<typeof roomSchema>;

export const deleteRoomSchema = z.object({ id: z.coerce.number().int().positive("Room is required") });
