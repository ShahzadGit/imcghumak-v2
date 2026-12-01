"use client";

// ============================================
// T013 (004-academic-setup): Academic Setup tab bar (same pattern as the admissions tabs)
// ============================================

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

export function AcademicSetupTabs({
  tabs,
  label = "Academic setup navigation",
}: {
  tabs: { href: string; label: string }[];
  /** Accessible name of the tab bar (the Schedule menu reuses this component) */
  label?: string;
}) {
  const pathname = usePathname();

  return (
    <nav className="flex overflow-x-auto border-b" aria-label={label}>
      {tabs.map((tab) => {
        const isActive = pathname.startsWith(tab.href);
        return (
          <Link
            key={tab.href}
            href={tab.href}
            aria-current={isActive ? "page" : undefined}
            className={cn(
              "whitespace-nowrap px-4 py-2 text-sm font-medium border-b-2 -mb-px transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              isActive
                ? "border-primary text-primary"
                : "border-transparent text-muted-foreground hover:text-foreground hover:border-border"
            )}
          >
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}
