// ============================================
// T009 (004-academic-setup): dashboard route → allowed roles, longest-prefix match (D7)
// Pure module used by middleware.ts and unit-tested in __tests__/unit/route-access.test.ts
// ============================================

export type Role = "ADMIN" | "FACULTY" | "STUDENT" | "STAFF" | "PARENT";

export const DASHBOARD_ROLE_MAP: Readonly<Record<string, readonly Role[]>> = {
  "/dashboard/admin": ["ADMIN"],
  // 004-academic-setup: STAFF may enroll, section, number and timetable (FR-002)
  "/dashboard/admin/academic-setup": ["ADMIN", "STAFF"],
  // 004-academic-setup P3b: Schedule menu (periods & shifts, rooms, timetable) for ADMIN and STAFF (FR-063)
  "/dashboard/admin/schedule": ["ADMIN", "STAFF"],
  // 004-academic-setup: STAFF approves applications with electives (FR-017)
  "/dashboard/admin/admissions/applications": ["ADMIN", "STAFF"],
  "/dashboard/faculty": ["ADMIN", "FACULTY"],
  "/dashboard/student": ["ADMIN", "STUDENT"],
  "/dashboard/staff": ["ADMIN", "STAFF"],
  "/dashboard/parent": ["ADMIN", "PARENT"],
};

// Longest prefixes first so the most specific route wins
const ROUTES_BY_LENGTH = Object.keys(DASHBOARD_ROLE_MAP).sort((a, b) => b.length - a.length);

/** Roles allowed on the most specific mapped prefix of `pathname`, or null if none matches. */
export function resolveAllowedRoles(pathname: string): readonly Role[] | null {
  for (const route of ROUTES_BY_LENGTH) {
    if (pathname === route || pathname.startsWith(`${route}/`)) {
      return DASHBOARD_ROLE_MAP[route];
    }
  }
  return null;
}

/** True when the role may open the path. Unmapped paths are allowed (other guards apply). */
export function canAccessRoute(role: Role, pathname: string): boolean {
  const allowed = resolveAllowedRoles(pathname);
  return allowed === null || allowed.includes(role);
}
