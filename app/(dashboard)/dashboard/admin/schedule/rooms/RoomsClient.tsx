"use client";

// ============================================
// T073 (004-academic-setup P3): rooms screen (US6; FR-052)
// Room types (add, activate/deactivate) and a rooms table filterable by building and type.
// A room used by the timetable can only be deactivated (US6-AS6).
// ============================================

import { useId, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { deleteRoom, saveRoomType, type RoomsData } from "./actions";
import { RoomForm } from "./RoomForm";

const ALL = "all";

export function RoomsClient({ data }: { data: RoomsData }) {
  const router = useRouter();
  const ids = useId();
  const [status, setStatus] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<RoomsData["rooms"][number] | "new" | null>(null);
  const [building, setBuilding] = useState(ALL);
  const [typeId, setTypeId] = useState(ALL);
  const [newType, setNewType] = useState("");
  const [isPending, startTransition] = useTransition();

  const buildings = useMemo(() => [...new Set(data.rooms.map((r) => r.building))].sort(), [data.rooms]);
  const rooms = data.rooms.filter(
    (r) => (building === ALL || r.building === building) && (typeId === ALL || r.roomTypeId === Number(typeId))
  );

  function done(message: string) {
    setError(null);
    setStatus(message);
    router.refresh();
  }

  function run(action: () => Promise<{ success: boolean; error?: string }>, message: string) {
    startTransition(async () => {
      const res = await action();
      if (res.success) done(message);
      else setError(res.error ?? "Something went wrong");
    });
  }

  return (
    <div className="space-y-8">
      <p role="status" aria-live="polite" className="text-sm">
        {status}
      </p>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}

      <section aria-labelledby={`${ids}-types`} className="space-y-3">
        <h3 id={`${ids}-types`} className="text-lg font-semibold">
          Room types
        </h3>
        <ul className="flex flex-wrap gap-2">
          {data.roomTypes.map((t) => (
            <li key={t.id} className="flex items-center gap-2 rounded-md border px-3 py-1.5 text-sm">
              <span className={t.isActive ? undefined : "text-muted-foreground line-through"}>{t.name}</span>
              <span className="text-muted-foreground">({t.rooms})</span>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={isPending}
                onClick={() =>
                  run(() => saveRoomType({ id: t.id, name: t.name, isActive: !t.isActive }), `${t.name} ${t.isActive ? "deactivated" : "activated"}.`)
                }
              >
                {t.isActive ? "Deactivate" : "Activate"}
                <span className="sr-only"> {t.name}</span>
              </Button>
            </li>
          ))}
        </ul>
        <form
          className="flex flex-wrap items-end gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            const name = newType.trim();
            if (!name) {
              setError("Room type name is required");
              return;
            }
            run(async () => {
              const r = await saveRoomType({ name, isActive: true });
              if (r.success) setNewType("");
              return r;
            }, `Room type ${name} added.`);
          }}
        >
          <div className="space-y-1.5">
            <Label htmlFor={`${ids}-new-type`}>New room type</Label>
            <Input id={`${ids}-new-type`} className="w-48" value={newType} onChange={(e) => setNewType(e.target.value)} />
          </div>
          <Button type="submit" variant="outline" disabled={isPending}>
            Add type
          </Button>
        </form>
      </section>

      <section aria-labelledby={`${ids}-rooms`} className="space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <h3 id={`${ids}-rooms`} className="text-lg font-semibold">
            Rooms
          </h3>
          {editing === null && (
            <Button type="button" onClick={() => setEditing("new")}>
              New room
            </Button>
          )}
        </div>
        {editing !== null && (
          <RoomForm
            key={editing === "new" ? "new" : editing.id}
            room={editing === "new" ? null : editing}
            roomTypes={data.roomTypes}
            onDone={(message) => {
              setEditing(null);
              if (message) done(message);
            }}
          />
        )}

        <div className="flex flex-wrap gap-4">
          <div className="space-y-1.5">
            <Label htmlFor={`${ids}-building`}>Building</Label>
            <Select value={building} onValueChange={setBuilding}>
              <SelectTrigger id={`${ids}-building`} className="w-44">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>All buildings</SelectItem>
                {buildings.map((b) => (
                  <SelectItem key={b} value={b}>
                    {b}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor={`${ids}-type`}>Type</Label>
            <Select value={typeId} onValueChange={setTypeId}>
              <SelectTrigger id={`${ids}-type`} className="w-44">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>All types</SelectItem>
                {data.roomTypes.map((t) => (
                  <SelectItem key={t.id} value={String(t.id)}>
                    {t.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        {rooms.length === 0 ? (
          <p className="text-sm text-muted-foreground">No rooms match.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <caption className="sr-only">Rooms ({rooms.length})</caption>
              <thead>
                <tr className="border-b text-left">
                  <th scope="col" className="py-2 pr-4">Room</th>
                  <th scope="col" className="py-2 pr-4">Building</th>
                  <th scope="col" className="py-2 pr-4">Floor</th>
                  <th scope="col" className="py-2 pr-4">Type</th>
                  <th scope="col" className="py-2 pr-4">Capacity</th>
                  <th scope="col" className="py-2 pr-4">Timetable entries</th>
                  <th scope="col" className="py-2"><span className="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody>
                {rooms.map((r) => (
                  <tr key={r.id} className="border-b">
                    <th scope="row" className="py-2 pr-4 text-left font-medium">
                      {r.name} {!r.isActive && <Badge variant="secondary">Inactive</Badge>}
                    </th>
                    <td className="py-2 pr-4">{r.building}</td>
                    <td className="py-2 pr-4">{r.floor ?? "—"}</td>
                    <td className="py-2 pr-4">{r.roomType}</td>
                    <td className="py-2 pr-4">{r.capacity ?? "—"}</td>
                    <td className="py-2 pr-4">{r.entries}</td>
                    <td className="py-2">
                      <div className="flex gap-1">
                        <Button type="button" variant="outline" size="sm" onClick={() => setEditing(r)}>
                          Edit<span className="sr-only"> {r.name}</span>
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={isPending}
                          onClick={() => run(() => deleteRoom({ id: r.id }), `Room ${r.name} deleted.`)}
                        >
                          Delete<span className="sr-only"> {r.name}</span>
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
