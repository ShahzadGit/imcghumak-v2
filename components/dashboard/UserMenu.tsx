// ============================================
// T045: User Menu Component
// Following /nextjs-component-generator patterns
// Using Shadcn UI components for consistency
// ============================================

"use client";

import { useState } from "react";
import { signOut } from "next-auth/react";
import { LogOut, User, Settings, ChevronDown } from "lucide-react";
import type { Role } from "@prisma/client";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { getRoleDisplayName, getDashboardPathForRole } from "@/lib/dashboard-navigation";

interface UserMenuProps {
  /** User's role */
  role: Role;
  /** User's name for display */
  userName?: string | null;
  /** User's email */
  userEmail?: string | null;
  /** User's avatar image URL */
  userImage?: string | null;
}

/**
 * Get initials from a name string
 */
function getInitials(name?: string | null): string {
  if (!name) return "U";
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) {
    return parts[0].charAt(0).toUpperCase();
  }
  return (parts[0].charAt(0) + parts[parts.length - 1].charAt(0)).toUpperCase();
}

export function UserMenu({
  role,
  userName,
  userEmail,
  userImage,
}: UserMenuProps) {
  const [isLoading, setIsLoading] = useState(false);

  const handleSignOut = async () => {
    setIsLoading(true);
    try {
      await signOut({ callbackUrl: "/login" });
    } catch {
      // Error during sign out - reload page as fallback
      setIsLoading(false);
      window.location.href = "/login";
    }
  };

  const profilePath = `${getDashboardPathForRole(role)}/profile`;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          className="flex items-center gap-2 px-2"
          aria-label="Open user menu"
        >
          <Avatar className="h-8 w-8">
            <AvatarImage
              src={userImage || undefined}
              alt={userName || "User avatar"}
            />
            <AvatarFallback className="text-xs">
              {getInitials(userName)}
            </AvatarFallback>
          </Avatar>
          <div className="hidden flex-col items-start md:flex">
            <span className="text-sm font-medium">
              {userName || "User"}
            </span>
            <span className="text-xs text-muted-foreground">
              {getRoleDisplayName(role)}
            </span>
          </div>
          <ChevronDown className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-56" align="end" forceMount>
        <DropdownMenuLabel className="font-normal">
          <div className="flex flex-col space-y-1">
            <p className="text-sm font-medium leading-none">
              {userName || "User"}
            </p>
            <p className="text-xs leading-none text-muted-foreground">
              {userEmail || "No email"}
            </p>
          </div>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <DropdownMenuItem asChild>
            <a href={profilePath} className="cursor-pointer">
              <User className="mr-2 h-4 w-4" aria-hidden="true" />
              <span>Profile</span>
            </a>
          </DropdownMenuItem>
          {role === "ADMIN" && (
            <DropdownMenuItem asChild>
              <a href="/dashboard/admin/settings" className="cursor-pointer">
                <Settings className="mr-2 h-4 w-4" aria-hidden="true" />
                <span>Settings</span>
              </a>
            </DropdownMenuItem>
          )}
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          onClick={handleSignOut}
          disabled={isLoading}
          className="cursor-pointer text-destructive focus:text-destructive"
        >
          <LogOut className="mr-2 h-4 w-4" aria-hidden="true" />
          <span>{isLoading ? "Signing out..." : "Sign out"}</span>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
