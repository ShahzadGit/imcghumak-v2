// ============================================
// T043: Dashboard Sidebar Component
// Following /nextjs-component-generator patterns
// Using Shadcn UI components for consistency
// ============================================

"use client";

import { useState, useRef, useCallback, KeyboardEvent } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { Menu } from "lucide-react";
import type { Role, StudentStatus } from "@prisma/client";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { Separator } from "@/components/ui/separator";
import {
  getNavigationForRole,
  getRoleDisplayName,
  type NavSection,
} from "@/lib/dashboard-navigation";

interface DashboardSidebarProps {
  /** User's role for navigation filtering */
  role: Role;
  /** T146: Student status for nav filtering (STUDENT role only) */
  studentStatus?: StudentStatus | null;
}

function SidebarContent({
  sections,
  pathname,
  role,
}: {
  sections: NavSection[];
  pathname: string;
  role: Role;
}) {
  // T078: Keyboard navigation support
  const navRef = useRef<HTMLElement>(null);

  // Get all navigation links as a flat array for keyboard navigation
  const getAllLinks = useCallback(() => {
    if (!navRef.current) return [];
    return Array.from(navRef.current.querySelectorAll<HTMLAnchorElement>('a[role="menuitem"]'));
  }, []);

  // Handle keyboard navigation with arrow keys
  const handleKeyDown = useCallback(
    (e: KeyboardEvent<HTMLElement>) => {
      const links = getAllLinks();
      if (links.length === 0) return;

      const currentIndex = links.findIndex((link) => link === document.activeElement);

      let nextIndex: number;

      switch (e.key) {
        case "ArrowDown":
          e.preventDefault();
          nextIndex = currentIndex < links.length - 1 ? currentIndex + 1 : 0;
          links[nextIndex]?.focus();
          break;
        case "ArrowUp":
          e.preventDefault();
          nextIndex = currentIndex > 0 ? currentIndex - 1 : links.length - 1;
          links[nextIndex]?.focus();
          break;
        case "Home":
          e.preventDefault();
          links[0]?.focus();
          break;
        case "End":
          e.preventDefault();
          links[links.length - 1]?.focus();
          break;
      }
    },
    [getAllLinks]
  );

  return (
    <div className="flex h-full flex-col">
      {/* Logo/Brand */}
      <div className="flex h-16 items-center gap-2 border-b px-4">
        <Image
          src="/logo.png"
          alt=""
          width={24}
          height={24}
          className="h-6 w-6"
          aria-hidden="true"
        />
        <div className="flex flex-col">
          <span className="text-sm font-semibold">IMCG Humak</span>
          <span className="text-xs text-muted-foreground">
            {getRoleDisplayName(role)}
          </span>
        </div>
      </div>

      {/* Navigation - T078: Enhanced keyboard navigation */}
      <nav
        ref={navRef}
        className="flex-1 overflow-y-auto p-4"
        aria-label="Dashboard navigation"
        onKeyDown={handleKeyDown}
      >
        <div className="space-y-6">
          {sections.map((section, sectionIndex) => (
            <div key={sectionIndex} role="group" aria-labelledby={section.title ? `nav-section-${sectionIndex}` : undefined}>
              {section.title && (
                <h3
                  id={`nav-section-${sectionIndex}`}
                  className="mb-2 px-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground"
                >
                  {section.title}
                </h3>
              )}
              <ul className="space-y-1" role="menu">
                {section.items.map((item) => {
                  const isActive = pathname === item.href;
                  const Icon = item.icon;

                  return (
                    <li key={item.href} role="none">
                      <Link
                        href={item.href}
                        role="menuitem"
                        tabIndex={0}
                        className={cn(
                          "flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors",
                          "hover:bg-accent hover:text-accent-foreground",
                          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
                          isActive
                            ? "bg-accent text-accent-foreground"
                            : "text-muted-foreground"
                        )}
                        aria-current={isActive ? "page" : undefined}
                      >
                        <Icon className="h-4 w-4" aria-hidden="true" />
                        {item.title}
                      </Link>
                    </li>
                  );
                })}
              </ul>
              {sectionIndex < sections.length - 1 && (
                <Separator className="mt-4" />
              )}
            </div>
          ))}
        </div>
      </nav>
    </div>
  );
}

export function DashboardSidebar({ role, studentStatus }: DashboardSidebarProps) {
  const pathname = usePathname();
  const [isOpen, setIsOpen] = useState(false);
  const sections = getNavigationForRole(role, studentStatus);

  return (
    <>
      {/* Mobile Sidebar (Sheet) */}
      <Sheet open={isOpen} onOpenChange={setIsOpen}>
        <SheetTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            className="md:hidden"
            aria-label="Open navigation menu"
          >
            <Menu className="h-5 w-5" />
          </Button>
        </SheetTrigger>
        <SheetContent side="left" className="w-64 p-0">
          <SidebarContent sections={sections} pathname={pathname} role={role} />
        </SheetContent>
      </Sheet>

      {/* Desktop Sidebar */}
      <aside
        className="hidden h-screen w-64 flex-shrink-0 border-r bg-background md:block"
        aria-label="Main navigation"
      >
        <SidebarContent sections={sections} pathname={pathname} role={role} />
      </aside>
    </>
  );
}

/**
 * Mobile sidebar trigger button - use in header on mobile
 */
export function MobileSidebarTrigger({ role, studentStatus }: { role: Role; studentStatus?: StudentStatus | null }) {
  const [isOpen, setIsOpen] = useState(false);
  const pathname = usePathname();
  const sections = getNavigationForRole(role, studentStatus);

  return (
    <Sheet open={isOpen} onOpenChange={setIsOpen}>
      <SheetTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="md:hidden"
          aria-label="Open navigation menu"
        >
          <Menu className="h-5 w-5" />
        </Button>
      </SheetTrigger>
      <SheetContent side="left" className="w-64 p-0">
        <SidebarContent sections={sections} pathname={pathname} role={role} />
      </SheetContent>
    </Sheet>
  );
}
