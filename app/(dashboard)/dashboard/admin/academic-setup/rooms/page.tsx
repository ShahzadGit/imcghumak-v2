// ============================================
// T073 (004-academic-setup P3): rooms page (US6; FR-052). ADMIN and STAFF.
// ============================================

import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { can } from "@/lib/academic-setup/permissions";
import { getRoomsData } from "./actions";
import { RoomsClient } from "./RoomsClient";

export const metadata = {
  title: "Rooms | Academic Setup",
  description: "Room register: buildings, room types and capacity",
};

export default async function RoomsPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");
  if (!can(session.user.role, "rooms.manage")) redirect("/dashboard");

  const data = await getRoomsData();
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">Rooms</h2>
        <p className="text-muted-foreground">
          Every timetable entry needs a room. A room that is used in the timetable can be deactivated but not deleted.
        </p>
      </div>
      {data.success ? (
        <RoomsClient data={data.data} />
      ) : (
        <p role="alert" className="text-destructive">
          {data.error}
        </p>
      )}
    </div>
  );
}
