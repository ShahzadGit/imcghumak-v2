// ============================================
// T089: Global test setup
// - Mocks NextAuth `auth()` with a controllable session (see helpers/auth.ts)
// - Mocks `next/cache` (revalidatePath needs a Next.js request context)
// - Disconnects Prisma after each test file
// ============================================

import { afterAll, vi } from "vitest";

vi.mock("@/lib/auth", async () => {
  const { authState } = await import("./helpers/auth");
  return {
    auth: vi.fn(async () => authState.session),
    signIn: vi.fn(),
    signOut: vi.fn(),
    handlers: {},
  };
});

vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
  revalidateTag: vi.fn(),
}));

afterAll(async () => {
  const { prisma } = await import("@/lib/prisma");
  await prisma.$disconnect();
});
