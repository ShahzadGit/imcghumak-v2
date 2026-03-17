// ============================================
// T044: Dashboard Header Component
// Following /nextjs-component-generator patterns
// Using Shadcn UI components for consistency
// ============================================

"use client";

import { Bell } from "lucide-react";
import type { Role, StudentStatus } from "@prisma/client";

import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { MobileSidebarTrigger } from "@/components/dashboard/DashboardSidebar";
import { UserMenu } from "@/components/dashboard/UserMenu";

interface DashboardHeaderProps {
  /** User's role */
  role: Role;
  /** User's name for display */
  userName?: string | null;
  /** User's email */
  userEmail?: string | null;
  /** User's avatar image URL */
  userImage?: string | null;
  /** T146: Student status for nav filtering */
  studentStatus?: StudentStatus | null;
}

export function DashboardHeader({
  role,
  userName,
  userEmail,
  userImage,
  studentStatus,
}: DashboardHeaderProps) {
  return (
    <header className="sticky top-0 z-40 flex h-16 items-center gap-4 border-b bg-background px-4 md:px-6">
      {/* Mobile Menu Trigger */}
      <MobileSidebarTrigger role={role} studentStatus={studentStatus} />

      {/* Spacer - pushes content to the right */}
      <div className="flex-1" />

      {/* Right side actions */}
      <div className="flex items-center gap-2">
        {/* Notifications (placeholder for future) */}
        <Button
          variant="ghost"
          size="icon"
          className="relative"
          aria-label="View notifications"
        >
          <Bell className="h-5 w-5" />
          {/* Notification badge placeholder */}
          {/* <span className="absolute -top-1 -right-1 h-4 w-4 rounded-full bg-destructive text-[10px] font-medium text-destructive-foreground flex items-center justify-center">
            3
          </span> */}
        </Button>

        <Separator orientation="vertical" className="h-6" />

        {/* User Menu */}
        <UserMenu
          role={role}
          userName={userName}
          userEmail={userEmail}
          userImage={userImage}
        />
      </div>
    </header>
  );
}
