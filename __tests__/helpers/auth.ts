// ============================================
// T089: Auth session mocking helper
// `auth()` from "@/lib/auth" is mocked in setup.ts to return authState.session.
// ============================================

import type { Role } from "@prisma/client";

export type MockSession = {
  user: { id: string; role: Role; name?: string | null; email?: string | null };
  expires: string;
};

export const authState: { session: MockSession | null } = { session: null };

export function signInAs(user: {
  id: string;
  role: Role;
  name?: string | null;
  email?: string | null;
}): void {
  authState.session = {
    user: { id: user.id, role: user.role, name: user.name ?? null, email: user.email ?? null },
    expires: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
  };
}

export function signOutUser(): void {
  authState.session = null;
}
