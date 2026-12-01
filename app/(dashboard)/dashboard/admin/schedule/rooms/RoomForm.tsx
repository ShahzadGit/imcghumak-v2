"use client";

// ============================================
// T073 (004-academic-setup P3): room form (US6; FR-052). react-hook-form + the shared roomSchema.
// ============================================

import { useId, useState, useTransition } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { roomSchema, type RoomInput, type RoomValues } from "@/lib/validations/rooms";
import { saveRoom, type RoomsData } from "./actions";

interface RoomFormProps {
  room: RoomsData["rooms"][number] | null;
  roomTypes: RoomsData["roomTypes"];
  onDone: (message: string | null) => void;
}

export function RoomForm({ room, roomTypes, onDone }: RoomFormProps) {
  const ids = useId();
  const [serverError, setServerError] = useState<string | null>(null);
  const [isSaving, startSaving] = useTransition();
  const form = useForm<RoomInput, unknown, RoomValues>({
    resolver: zodResolver(roomSchema),
    defaultValues: room
      ? {
          id: room.id,
          name: room.name,
          building: room.building,
          floor: room.floor ?? "",
          roomTypeId: room.roomTypeId,
          capacity: room.capacity ?? undefined,
          isActive: room.isActive,
        }
      : { name: "", building: "", floor: "", roomTypeId: undefined as unknown as number, capacity: undefined, isActive: true },
  });
  const errors = form.formState.errors;

  function submit(values: RoomValues) {
    setServerError(null);
    startSaving(async () => {
      const res = await saveRoom(values);
      if (!res.success) {
        setServerError(res.error);
        return;
      }
      const flagged =
        res.data.flaggedEntries > 0
          ? ` ${res.data.flaggedEntries} timetable ${res.data.flaggedEntries === 1 ? "entry uses" : "entries use"} it and now show a warning.`
          : "";
      onDone(`Room ${values.name} saved.${flagged}`);
    });
  }

  const field = (name: "name" | "building" | "floor" | "capacity", label: string, opts: { type?: string; required?: boolean } = {}) => {
    const err = errors[name]?.message;
    return (
      <div className="space-y-1.5">
        <Label htmlFor={`${ids}-${name}`}>
          {label}
          {opts.required && <span aria-hidden="true"> *</span>}
        </Label>
        <Input
          id={`${ids}-${name}`}
          type={opts.type ?? "text"}
          className="w-44"
          aria-required={opts.required}
          aria-invalid={!!err}
          aria-describedby={err ? `${ids}-${name}-error` : undefined}
          {...form.register(name)}
        />
        {err && (
          <p id={`${ids}-${name}-error`} className="text-sm text-destructive">
            {err}
          </p>
        )}
      </div>
    );
  };

  const typeError = errors.roomTypeId?.message;

  return (
    <form onSubmit={form.handleSubmit(submit)} className="space-y-4 rounded-md border p-4" noValidate aria-label={room ? `Edit room ${room.name}` : "New room"}>
      <div className="flex flex-wrap items-start gap-4">
        {field("name", "Name", { required: true })}
        {field("building", "Building", { required: true })}
        {field("floor", "Floor")}
        <div className="space-y-1.5">
          <Label htmlFor={`${ids}-type`}>
            Type<span aria-hidden="true"> *</span>
          </Label>
          <Controller
            control={form.control}
            name="roomTypeId"
            render={({ field: f }) => (
              <Select value={f.value ? String(f.value) : ""} onValueChange={(v) => f.onChange(Number(v))}>
                <SelectTrigger
                  id={`${ids}-type`}
                  className="w-44"
                  aria-invalid={!!typeError}
                  aria-describedby={typeError ? `${ids}-type-error` : undefined}
                >
                  <SelectValue placeholder="Choose a type" />
                </SelectTrigger>
                <SelectContent>
                  {roomTypes
                    .filter((t) => t.isActive || t.id === room?.roomTypeId)
                    .map((t) => (
                      <SelectItem key={t.id} value={String(t.id)}>
                        {t.name}
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
            )}
          />
          {typeError && (
            <p id={`${ids}-type-error`} className="text-sm text-destructive">
              {typeError}
            </p>
          )}
        </div>
        {field("capacity", "Capacity", { type: "number" })}
        <div className="flex items-center gap-2 pt-8">
          <Checkbox
            id={`${ids}-active`}
            checked={form.watch("isActive") ?? true}
            onCheckedChange={(v) => form.setValue("isActive", v === true)}
          />
          <Label htmlFor={`${ids}-active`}>Active</Label>
        </div>
      </div>
      {serverError && (
        <p role="alert" className="text-sm text-destructive">
          {serverError}
        </p>
      )}
      <div className="flex gap-2">
        <Button type="submit" disabled={isSaving}>
          {isSaving ? "Saving…" : "Save room"}
        </Button>
        <Button type="button" variant="outline" onClick={() => onDone(null)}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
