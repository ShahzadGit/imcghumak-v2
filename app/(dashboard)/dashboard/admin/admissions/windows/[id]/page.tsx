// ============================================
// T051: Admission Window Detail Page
// US2: Admin Opens Admission Window
// Stats, status controls, link to applications
// ============================================

import { redirect, notFound } from "next/navigation";
import { format } from "date-fns";
import { auth } from "@/lib/auth";
import { getWindowDetail } from "../actions";
import { WindowDetailClient } from "./WindowDetailClient";

export const metadata = {
  title: "Window Details | Admissions Management",
  description: "View admission window details, stats, and status controls",
};

export default async function WindowDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await auth();

  if (!session?.user) {
    redirect("/login");
  }

  if (session.user.role !== "ADMIN") {
    redirect("/dashboard");
  }

  const { id } = await params;
  const windowId = parseInt(id, 10);

  if (isNaN(windowId) || windowId <= 0) {
    notFound();
  }

  const result = await getWindowDetail(windowId);

  if (!result.success) {
    notFound();
  }

  return <WindowDetailClient window={result.data} />;
}
