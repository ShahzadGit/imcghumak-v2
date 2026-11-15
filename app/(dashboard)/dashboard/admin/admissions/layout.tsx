// ============================================
// T084: Admissions Management Layout with Sub-Navigation
// Pages render their own headings; this layout only adds the tab bar.
// ============================================

"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const admissionsNavItems = [
  { href: "/dashboard/admin/admissions/windows", label: "Windows" },
  { href: "/dashboard/admin/admissions/applications", label: "Applications" },
  { href: "/dashboard/admin/admissions/manual-entry", label: "Manual Entry" },
  { href: "/dashboard/admin/admissions/claims", label: "Claims" },
  { href: "/dashboard/admin/admissions/merit", label: "Merit" },
];

export default function AdmissionsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();

  return (
    <div className="space-y-6">
      <nav
        className="flex overflow-x-auto border-b"
        aria-label="Admissions management navigation"
      >
        {admissionsNavItems.map((item) => {
          const isActive = pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={isActive ? "page" : undefined}
              className={cn(
                "whitespace-nowrap px-4 py-2 text-sm font-medium border-b-2 -mb-px transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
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
