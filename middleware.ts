// ============================================
// T025-T028: Route Protection Middleware
// Following /vercel-react-best-practices patterns:
// - js-early-exit: Return early for public routes
// - js-set-map-lookups: Use Set for O(1) route lookups
// ============================================

import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { auth } from "@/lib/auth";

// ============================================
// T026: Public Routes Configuration
// Routes that don't require authentication
// ============================================
const PUBLIC_ROUTES = new Set([
  "/",
  "/about",
  "/admissions",
  "/contact",
  "/facilities",
  "/faculty",
  "/programs",
]);

// ============================================
// T027: Auth Routes Configuration
// Routes for authentication (redirect if already logged in)
// ============================================
const AUTH_ROUTES = new Set(["/login", "/signup"]);

// ============================================
// T028: Role-Based Dashboard Routes
// Maps dashboard paths to required roles
// ADMIN can access all dashboards
// ============================================
type Role = "ADMIN" | "FACULTY" | "STUDENT" | "STAFF" | "PARENT";

const DASHBOARD_ROLE_MAP: Record<string, Role[]> = {
  "/dashboard/admin": ["ADMIN"],
  "/dashboard/faculty": ["ADMIN", "FACULTY"],
  "/dashboard/student": ["ADMIN", "STUDENT"],
  "/dashboard/staff": ["ADMIN", "STAFF"],
  "/dashboard/parent": ["ADMIN", "PARENT"],
};

// Role to default dashboard mapping
const ROLE_DASHBOARD_MAP: Record<Role, string> = {
  ADMIN: "/dashboard/admin",
  FACULTY: "/dashboard/faculty",
  STUDENT: "/dashboard/student",
  STAFF: "/dashboard/staff",
  PARENT: "/dashboard/parent",
};

// ============================================
// Helper: Check if path starts with any dashboard route
// ============================================
function getDashboardRoute(pathname: string): string | null {
  for (const route of Object.keys(DASHBOARD_ROLE_MAP)) {
    if (pathname === route || pathname.startsWith(`${route}/`)) {
      return route;
    }
  }
  return null;
}

// ============================================
// Helper: Check if user role can access dashboard
// ============================================
function canAccessDashboard(userRole: Role, dashboardRoute: string): boolean {
  const allowedRoles = DASHBOARD_ROLE_MAP[dashboardRoute];
  return allowedRoles ? allowedRoles.includes(userRole) : false;
}

// ============================================
// T025: Main Middleware Function
// ============================================
export default auth((request) => {
  const { pathname } = request.nextUrl;
  const session = request.auth;

  // ============================================
  // Early exit for public routes (js-early-exit)
  // ============================================
  if (PUBLIC_ROUTES.has(pathname)) {
    return NextResponse.next();
  }

  // Allow static files and API routes (except auth which is handled by Auth.js)
  if (
    pathname.startsWith("/_next") ||
    pathname.startsWith("/api") ||
    pathname.includes(".")
  ) {
    return NextResponse.next();
  }

  // ============================================
  // T027: Handle auth routes (login/signup)
  // Redirect to dashboard if already authenticated
  // ============================================
  if (AUTH_ROUTES.has(pathname)) {
    if (session?.user) {
      const userRole = session.user.role as Role;
      const dashboardUrl = ROLE_DASHBOARD_MAP[userRole] || "/dashboard";
      return NextResponse.redirect(new URL(dashboardUrl, request.url));
    }
    return NextResponse.next();
  }

  // ============================================
  // T028: Handle dashboard routes
  // Require authentication and proper role
  // ============================================
  if (pathname.startsWith("/dashboard")) {
    // Not authenticated - redirect to login
    if (!session?.user) {
      const loginUrl = new URL("/login", request.url);
      // Only set callbackUrl for internal paths (prevent open redirect)
      if (pathname.startsWith("/")) {
        loginUrl.searchParams.set("callbackUrl", pathname);
      }
      return NextResponse.redirect(loginUrl);
    }

    const userRole = session.user.role as Role;

    // Generic /dashboard - redirect to role-specific dashboard
    if (pathname === "/dashboard") {
      const dashboardUrl = ROLE_DASHBOARD_MAP[userRole] || "/dashboard/student";
      return NextResponse.redirect(new URL(dashboardUrl, request.url));
    }

    // Check role-based access for specific dashboard routes
    const dashboardRoute = getDashboardRoute(pathname);
    if (dashboardRoute) {
      if (!canAccessDashboard(userRole, dashboardRoute)) {
        // User doesn't have permission - redirect to their own dashboard
        const correctDashboard = ROLE_DASHBOARD_MAP[userRole];
        return NextResponse.redirect(new URL(correctDashboard, request.url));
      }
    }

    return NextResponse.next();
  }

  // ============================================
  // Default: Allow the request
  // ============================================
  return NextResponse.next();
});

// ============================================
// Middleware Matcher Configuration
// Only run middleware on specific routes for performance
// ============================================
export const config = {
  matcher: [
    /*
     * Match all request paths except:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     * - public files (public folder)
     */
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
