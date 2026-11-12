// ============================================
// T080: Merit List Page
// US7: Window selector (CLOSED only), renders MeritList, summary stats
// ============================================

import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { MeritListPageClient } from "./MeritListPageClient";
import { getClosedWindows } from "./actions";

export const metadata = {
  title: "Merit List | Admin",
};

export default async function MeritListPage() {
  const session = await auth();
  if (
    !session?.user ||
    (session.user.role !== "ADMIN" && session.user.role !== "STAFF")
  ) {
    redirect("/dashboard");
  }

  const windowsResult = await getClosedWindows();
  const closedWindows = windowsResult.success ? windowsResult.data : [];

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Merit List</h1>
        <p className="text-muted-foreground">
          Generate merit-ranked lists for closed admission windows and approve
          top applicants
        </p>
      </div>

      <MeritListPageClient closedWindows={closedWindows} />
    </div>
  );
}
