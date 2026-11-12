// ============================================
// T038: Academic Management Layout with Sub-Navigation
// US1: Admin Manages Lookup Data
// ============================================

"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const academicNavItems = [
  { href: "/dashboard/admin/academic/programs", label: "Programs" },
  { href: "/dashboard/admin/academic/disciplines", label: "Disciplines" },
  { href: "/dashboard/admin/academic/courses", label: "Courses" },
  { href: "/dashboard/admin/academic/sections", label: "Sections" },
  { href: "/dashboard/admin/academic/sessions", label: "Sessions" },
];

export default function AcademicLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();

  return (
    <div className="space-y-6 p-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Academic Management</h1>
        <p className="text-muted-foreground">
          Manage programs, disciplines, courses, sections, and academic sessions.
        </p>
      </div>

      <nav className="flex border-b" aria-label="Academic management navigation">
        {academicNavItems.map((item) => {
          const isActive = pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "px-4 py-2 text-sm font-medium border-b-2 -mb-px transition-colors",
                isActive
                  ? "border-primary text-primary"
                  : "border-transparent text-muted-foreground hover:text-foreground hover:border-border"
              )}
            >
              {item.label}
            </Link>
          );
        })}
      </nav>

      <div>{children}</div>
    </div>
  );
}
