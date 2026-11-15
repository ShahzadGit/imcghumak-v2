// ============================================
// T018-T021: Auth.js v5 Configuration
// Following /nextjs-api-generator patterns
// ============================================

import NextAuth from "next-auth";
import type { NextAuthConfig } from "next-auth";
import { PrismaAdapter } from "@auth/prisma-adapter";
import Credentials from "next-auth/providers/credentials";
import Google from "next-auth/providers/google";
import { prisma } from "@/lib/prisma";
import { verifyPassword } from "@/lib/auth-utils";
import { loginSchema } from "@/lib/validations/auth";
import type { Role } from "@prisma/client";

// Extend the built-in session types
declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      email: string;
      name?: string | null;
      image?: string | null;
      role: Role;
    };
  }

  interface User {
    role: Role;
    isActive: boolean;
  }
}

declare module "@auth/core/jwt" {
  interface JWT {
    id: string;
    role: Role;
  }
}

export const { handlers, signIn, signOut, auth } = NextAuth({
  adapter: PrismaAdapter(prisma) as NextAuthConfig["adapter"],

  // Use JWT strategy for session management
  session: {
    strategy: "jwt",
    maxAge: 30 * 24 * 60 * 60, // T067: 30 days session persistence
  },

  pages: {
    signIn: "/login",
    error: "/login", // Redirect to login page on error
  },

  providers: [
    // ============================================
    // T018: Credentials Provider (Email/Password)
    // ============================================
    Credentials({
      name: "credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        // Validate input using Zod schema
        const validatedFields = loginSchema.safeParse(credentials);

        if (!validatedFields.success) {
          return null;
        }

        const { email, password } = validatedFields.data;

        // Find user by email
        const user = await prisma.user.findUnique({
          where: { email: email.toLowerCase() },
        });

        if (!user) {
          // User not found - return null (generic error to prevent enumeration)
          return null;
        }

        // T034: Check if account is deactivated
        if (!user.isActive) {
          throw new Error("AccountDeactivated");
        }

        // Check if user has a password (might be OAuth-only user)
        if (!user.password) {
          return null;
        }

        // Verify password
        const isValidPassword = await verifyPassword(password, user.password);

        if (!isValidPassword) {
          return null;
        }

        // Return user object (without password)
        return {
          id: user.id,
          email: user.email,
          name: user.name,
          image: user.image,
          role: user.role,
          isActive: user.isActive,
        };
      },
    }),

    // ============================================
    // T019: Google OAuth Provider
    // ============================================
    Google({
      clientId: process.env.AUTH_GOOGLE_ID!,
      clientSecret: process.env.AUTH_GOOGLE_SECRET!,
      allowDangerousEmailAccountLinking: true, // T039: Link accounts with same email
    }),
  ],

  callbacks: {
    // ============================================
    // T020: JWT Callback - Include role in token
    // ============================================
    async jwt({ token, user, account, trigger, session }) {
      // Initial sign in
      if (user) {
        token.id = user.id;
        token.role = user.role;
      }

      // T041: Handle OAuth users - ensure they have a role
      if (account?.provider === "google" && user) {
        // Check if this is a new OAuth user
        const dbUser = await prisma.user.findUnique({
          where: { id: user.id },
        });

        if (dbUser) {
          token.role = dbUser.role;
        } else {
          // New user defaults to STUDENT role
          token.role = "STUDENT";
        }
      }

      // Handle session update (e.g., after role change by admin)
      if (trigger === "update" && session?.role) {
        token.role = session.role;
      }

      return token;
    },

    // ============================================
    // T021: Session Callback - Expose role to client
    // ============================================
    async session({ session, token }) {
      if (token) {
        session.user.id = token.id as string;
        session.user.role = token.role as Role;
      }
      return session;
    },

    // Handle sign in - check for deactivated accounts
    async signIn({ user, account }) {
      // For OAuth providers, check if user is deactivated
      if (account?.provider !== "credentials") {
        const dbUser = await prisma.user.findUnique({
          where: { email: user.email! },
        });

        // If user exists and is deactivated, deny sign in
        if (dbUser && !dbUser.isActive) {
          return false;
        }
      }

      return true;
    },
  },

  events: {
    // T041: Set default role for new OAuth users
    // T128: Also create Student record for new OAuth STUDENT users
    async createUser({ user }) {
      // Ensure new OAuth users have STUDENT role and create Student record
      await prisma.$transaction(async (tx) => {
        await tx.user.update({
          where: { id: user.id },
          data: { role: "STUDENT" },
        });

        await tx.student.create({
          data: {
            userId: user.id!,
            fullName: user.name ?? user.email ?? "Student",
            status: "APPLICANT",
          },
        });
      });
    },
  },

  // Trust host for deployment
  trustHost: true,
});
