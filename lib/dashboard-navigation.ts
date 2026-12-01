// ============================================
// T042: Role-Based Navigation Configuration
// Defines navigation items for each user role
// ============================================

import {
  LayoutDashboard,
  Users,
  BookOpen,
  Calendar,
  GraduationCap,
  ClipboardList,
  Settings,
  User,
  UsersRound,
  TrendingUp,
  School,
  DoorOpen,
  FileText,
  UserPlus,
  UserCheck,
  ListOrdered,
  Layers,
  type LucideIcon,
} from "lucide-react";
import type { Role, StudentStatus } from "@prisma/client";

export interface NavItem {
  title: string;
  href: string;
  icon: LucideIcon;
  description?: string;
}

export interface NavSection {
  title?: string;
  items: NavItem[];
}

// 004-academic-setup T086: only an ENROLLED student has a timetable (FR-060, FR-061)
const STUDENT_TIMETABLE_PATH = "/dashboard/student/timetable";

// Navigation configuration by role
const navigationConfig: Record<Role, NavSection[]> = {
  ADMIN: [
    {
      title: "Dashboard",
      items: [
        {
          title: "Overview",
          href: "/dashboard/admin",
          icon: LayoutDashboard,
          description: "System overview and statistics",
        },
      ],
    },
    {
      title: "User Management",
      items: [
        {
          title: "All Users",
          href: "/dashboard/admin/users",
          icon: Users,
          description: "Manage all user accounts",
        },
      ],
    },
    {
      title: "Academic",
      items: [
        {
          title: "Academic Management",
          href: "/dashboard/admin/academic/programs",
          icon: School,
          description: "Manage programs, disciplines, courses, sections, and sessions",
        },
        {
          title: "Academic Setup",
          href: "/dashboard/admin/academic-setup",
          icon: Layers,
          description: "Enrollment, sectioning, roll numbers and teachers",
        },
        {
          // 004-academic-setup P3b: periods & shifts, rooms and timetable (FR-063)
          title: "Schedule",
          href: "/dashboard/admin/schedule",
          icon: Calendar,
          description: "Periods, rooms and timetable",
        },
      ],
    },
    {
      title: "Admissions",
      items: [
        {
          title: "Admission Windows",
          href: "/dashboard/admin/admissions/windows",
          icon: DoorOpen,
          description: "Manage admission windows for programs and disciplines",
        },
        {
          title: "Applications",
          href: "/dashboard/admin/admissions/applications",
          icon: FileText,
          description: "View and process student applications",
        },
        {
          title: "Manual Entry",
          href: "/dashboard/admin/admissions/manual-entry",
          icon: UserPlus,
          description: "Create manual student application entries",
        },
        {
          title: "Profile Claims",
          href: "/dashboard/admin/admissions/claims",
          icon: UserCheck,
          description: "Review student profile claim requests",
        },
        {
          title: "Merit List",
          href: "/dashboard/admin/admissions/merit",
          icon: ListOrdered,
          description: "Generate and manage merit lists",
        },
      ],
    },
    {
      title: "System",
      items: [
        {
          title: "Settings",
          href: "/dashboard/admin/settings",
          icon: Settings,
          description: "System configuration",
        },
      ],
    },
  ],

  FACULTY: [
    {
      title: "Dashboard",
      items: [
        {
          title: "Overview",
          href: "/dashboard/faculty",
          icon: LayoutDashboard,
          description: "Your teaching dashboard",
        },
      ],
    },
    {
      title: "Teaching",
      items: [
        {
          title: "My Courses",
          href: "/dashboard/faculty/courses",
          icon: BookOpen,
          description: "Courses assigned to you",
        },
        {
          title: "Attendance",
          href: "/dashboard/faculty/attendance",
          icon: ClipboardList,
          description: "Mark and view attendance",
        },
        {
          title: "My timetable",
          href: "/dashboard/faculty/timetable",
          icon: Calendar,
          description: "Your published weekly timetable",
        },
      ],
    },
    {
      title: "Account",
      items: [
        {
          title: "Profile",
          href: "/dashboard/faculty/profile",
          icon: User,
          description: "Your profile settings",
        },
      ],
    },
  ],

  STUDENT: [
    {
      title: "Dashboard",
      items: [
        {
          title: "Overview",
          href: "/dashboard/student",
          icon: LayoutDashboard,
          description: "Your student dashboard",
        },
      ],
    },
    {
      title: "Academic",
      items: [
        {
          title: "My Courses",
          href: "/dashboard/student/courses",
          icon: BookOpen,
          description: "Your enrolled courses",
        },
        {
          title: "Results",
          href: "/dashboard/student/results",
          icon: GraduationCap,
          description: "View your grades and results",
        },
        {
          title: "My timetable",
          href: STUDENT_TIMETABLE_PATH,
          icon: Calendar,
          description: "Your published weekly timetable",
        },
      ],
    },
    {
      title: "Admissions",
      items: [
        {
          title: "Open Admissions",
          href: "/dashboard/student/admissions",
          icon: DoorOpen,
          description: "Browse and apply to open admissions",
        },
        {
          title: "My Applications",
          href: "/dashboard/student/admissions/my-applications",
          icon: FileText,
          description: "Track your application status",
        },
      ],
    },
    {
      title: "Account",
      items: [
        {
          title: "My Profile",
          href: "/dashboard/student/profile",
          icon: User,
          description: "Your personal, contact, guardian, and academic details",
        },
      ],
    },
  ],

  STAFF: [
    {
      title: "Dashboard",
      items: [
        {
          title: "Overview",
          href: "/dashboard/staff",
          icon: LayoutDashboard,
          description: "Your staff dashboard",
        },
      ],
    },
    {
      // 004-academic-setup: STAFF processes applications and runs academic setup (FR-002, FR-017)
      title: "Academic",
      items: [
        {
          title: "Applications",
          href: "/dashboard/admin/admissions/applications",
          icon: FileText,
          description: "Approve applications and their electives",
        },
        {
          title: "Academic Setup",
          href: "/dashboard/admin/academic-setup",
          icon: Layers,
          description: "Enrollment, sectioning and roll numbers",
        },
        {
          // 004-academic-setup P3b: STAFF builds and publishes timetables (FR-063)
          title: "Schedule",
          href: "/dashboard/admin/schedule",
          icon: Calendar,
          description: "Periods, rooms and timetable",
        },
      ],
    },
    {
      title: "Work",
      items: [
        {
          title: "Tasks",
          href: "/dashboard/staff/tasks",
          icon: ClipboardList,
          description: "Your assigned tasks",
        },
      ],
    },
    {
      title: "Account",
      items: [
        {
          title: "Profile",
          href: "/dashboard/staff/profile",
          icon: User,
          description: "Your profile settings",
        },
      ],
    },
  ],

  PARENT: [
    {
      title: "Dashboard",
      items: [
        {
          title: "Overview",
          href: "/dashboard/parent",
          icon: LayoutDashboard,
          description: "Your parent dashboard",
        },
      ],
    },
    {
      title: "Children",
      items: [
        {
          title: "My Children",
          href: "/dashboard/parent/children",
          icon: UsersRound,
          description: "View your children's profiles",
        },
        {
          title: "Progress",
          href: "/dashboard/parent/progress",
          icon: TrendingUp,
          description: "Academic progress reports",
        },
      ],
    },
    {
      title: "Account",
      items: [
        {
          title: "Profile",
          href: "/dashboard/parent/profile",
          icon: User,
          description: "Your profile settings",
        },
      ],
    },
  ],
};

// T146: Student statuses that have access to academic nav links
const academicAccessStatuses: StudentStatus[] = ["ENROLLED", "GRADUATED"];

/**
 * Get navigation sections for a specific role
 * T146: For STUDENT role, filters academic nav based on student status
 */
export function getNavigationForRole(
  role: Role,
  studentStatus?: StudentStatus | null
): NavSection[] {
  const sections = navigationConfig[role] || navigationConfig.STUDENT;

  // T146: Filter student navigation based on status
  if (role === "STUDENT" && studentStatus && !academicAccessStatuses.includes(studentStatus)) {
    return sections.filter((section) => section.title !== "Academic");
  }
  // T086: "My timetable" only for ENROLLED students (e.g. not for GRADUATED, or when the status is unknown)
  if (role === "STUDENT" && studentStatus !== "ENROLLED") {
    return sections.map((section) => ({
      ...section,
      items: section.items.filter((item) => item.href !== STUDENT_TIMETABLE_PATH),
    }));
  }

  return sections;
}

/**
 * Get the default dashboard path for a role
 */
export function getDashboardPathForRole(role: Role): string {
  const roleToPath: Record<Role, string> = {
    ADMIN: "/dashboard/admin",
    FACULTY: "/dashboard/faculty",
    STUDENT: "/dashboard/student",
    STAFF: "/dashboard/staff",
    PARENT: "/dashboard/parent",
  };
  return roleToPath[role] || "/dashboard/student";
}

/**
 * Check if a user with the given role can access a specific path
 */
export function canAccessPath(role: Role, path: string): boolean {
  // Admin can access everything
  if (role === "ADMIN") return true;

  // Check if path matches the role
  const rolePrefix = `/dashboard/${role.toLowerCase()}`;
  return path.startsWith(rolePrefix);
}

/**
 * Get role display name
 */
export function getRoleDisplayName(role: Role): string {
  const displayNames: Record<Role, string> = {
    ADMIN: "Administrator",
    FACULTY: "Faculty Member",
    STUDENT: "Student",
    STAFF: "Staff Member",
    PARENT: "Parent/Guardian",
  };
  return displayNames[role] || role;
}
