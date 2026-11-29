// ============================================
// T007 (004-academic-setup): server-side permission guard (FR-003, Art. VI 6.3)
// Kept apart from ./permissions so client components can import `can()`
// without pulling auth() into the browser bundle.
// ============================================

import type { Role } from "@prisma/client";
import { auth } from "@/lib/auth";
import { can, type PermissionKey } from "./permissions";
import type { ErrorCode } from "./types";

export type PermissionGrant = { ok: true; userId: string; role: Role };
export type PermissionDenial = { ok: false; success: false; error: string; code: ErrorCode };

/** Call first in every academic-setup server action. */
export async function requirePermission(key: PermissionKey): Promise<PermissionGrant | PermissionDenial> {
  const session = await auth();
  if (!session?.user?.id) {
    return { ok: false, success: false, error: "Unauthorized: please sign in", code: "UNAUTHORIZED" };
  }
  const role = session.user.role as Role;
  if (!can(role, key)) {
    return {
      ok: false,
      success: false,
      error: "Forbidden: you do not have permission for this action",
      code: "FORBIDDEN",
    };
  }
  return { ok: true, userId: session.user.id, role };
}
