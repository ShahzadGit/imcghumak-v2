# Role-Based Authentication Implementation Plan

**Feature**: Role-Based Authentication with NextAuth v5 (Auth.js)
**Date**: 2026-01-25
**Status**: Planned

---

## Requirements

| Requirement  | Decision                                    |
| ------------ | ------------------------------------------- |
| Auth Library | NextAuth v5 (Auth.js) with JWT sessions     |
| Providers    | Credentials (email/password) + Google OAuth |
| Roles        | Admin, Teacher, Student, Staff, Parent      |
| Database     | PostgreSQL (self-hosted) + Prisma ORM       |
| Protection   | Dashboard + some public pages               |

---

## Phase 1: Database Setup (Foundation)

**Goal**: Set up Prisma schema with auth models

### Tasks

| Task                                                   | File                     |
| ------------------------------------------------------ | ------------------------ |
| Install auth dependencies                              | `package.json`           |
| Create Prisma schema with User, Account, Session, Role | `prisma/schema.prisma`   |
| Create Prisma client singleton                         | `lib/prisma.ts`          |
| Set up environment variables                           | `.env`, `.env.example`   |
| Run migration                                          | `npx prisma migrate dev` |
| Create seed script with admin user                     | `prisma/seed.ts`         |

### Key Schema Models

```prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

enum Role {
  ADMIN
  FACULTY
  STUDENT
  STAFF
  PARENT
}

model User {
  id            String    @id @default(cuid())
  name          String?
  email         String    @unique
  emailVerified DateTime?
  image         String?
  password      String?   // For credentials (bcrypt hashed)
  role          Role      @default(STUDENT)
  isActive      Boolean   @default(true)
  createdAt     DateTime  @default(now())
  updatedAt     DateTime  @updatedAt

  accounts      Account[]
  sessions      Session[]

  // Educational profile relations
  facultyProfile  FacultyProfile?
  studentProfile  StudentProfile?
  parentProfile   ParentProfile?
  staffProfile    StaffProfile?

  @@index([email])
  @@index([role])
}

model Account {
  id                String  @id @default(cuid())
  userId            String
  type              String
  provider          String
  providerAccountId String
  refresh_token     String? @db.Text
  access_token      String? @db.Text
  expires_at        Int?
  token_type        String?
  scope             String?
  id_token          String? @db.Text
  session_state     String?

  user User @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@unique([provider, providerAccountId])
  @@index([userId])
}

model Session {
  id           String   @id @default(cuid())
  sessionToken String   @unique
  userId       String
  expires      DateTime
  user         User     @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@index([userId])
}

model VerificationToken {
  identifier String
  token      String   @unique
  expires    DateTime

  @@unique([identifier, token])
}

model PasswordResetToken {
  id        String   @id @default(cuid())
  email     String
  token     String   @unique
  expires   DateTime
  createdAt DateTime @default(now())

  @@index([email])
}

// Educational Profile Models

model FacultyProfile {
  id           String   @id @default(cuid())
  userId       String   @unique
  employeeId   String?  @unique
  department   String?
  designation  String?
  qualification String?
  joiningDate  DateTime?
  user         User     @relation(fields: [userId], references: [id], onDelete: Cascade)
}

model StudentProfile {
  id              String   @id @default(cuid())
  userId          String   @unique
  rollNumber      String?  @unique
  class           String?
  section         String?
  admissionDate   DateTime?
  parentId        String?
  user            User     @relation(fields: [userId], references: [id], onDelete: Cascade)
}

model ParentProfile {
  id            String   @id @default(cuid())
  userId        String   @unique
  cnic          String?
  occupation    String?
  phone         String?
  address       String?
  user          User     @relation(fields: [userId], references: [id], onDelete: Cascade)
}

model StaffProfile {
  id           String   @id @default(cuid())
  userId       String   @unique
  employeeId   String?  @unique
  department   String?
  designation  String?
  joiningDate  DateTime?
  user         User     @relation(fields: [userId], references: [id], onDelete: Cascade)
}
```

### Prisma Client Singleton (`lib/prisma.ts`)

```typescript
import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log:
      process.env.NODE_ENV === "development"
        ? ["query", "error", "warn"]
        : ["error"],
  });

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
```

### Verification

- [ ] `npx prisma generate` runs successfully
- [ ] `npx prisma db push` creates tables
- [ ] Seed script creates initial admin user

---

## Phase 2: Auth Configuration

**Goal**: Configure Auth.js v5 with providers and JWT

### Tasks

| Task                                   | File                                  |
| -------------------------------------- | ------------------------------------- |
| Configure Auth.js with providers       | `lib/auth.ts`                         |
| Create route handlers                  | `app/api/auth/[...nextauth]/route.ts` |
| Create auth utility functions          | `lib/auth-utils.ts`                   |
| Set up middleware for route protection | `middleware.ts`                       |

### Auth Configuration (`lib/auth.ts`)

```typescript
import NextAuth from "next-auth";
import { PrismaAdapter } from "@auth/prisma-adapter";
import Credentials from "next-auth/providers/credentials";
import Google from "next-auth/providers/google";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { Role } from "@prisma/client";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      email: string;
      name: string | null;
      image: string | null;
      role: Role;
    };
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    id: string;
    role: Role;
  }
}

export const { handlers, signIn, signOut, auth } = NextAuth({
  adapter: PrismaAdapter(prisma),
  session: { strategy: "jwt" },
  pages: {
    signIn: "/login",
    error: "/login",
  },
  providers: [
    Google({
      clientId: process.env.AUTH_GOOGLE_ID!,
      clientSecret: process.env.AUTH_GOOGLE_SECRET!,
      profile(profile) {
        return {
          id: profile.sub,
          name: profile.name,
          email: profile.email,
          image: profile.picture,
          role: "STUDENT" as Role,
        };
      },
    }),
    Credentials({
      name: "credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) {
          return null;
        }

        const user = await prisma.user.findUnique({
          where: { email: credentials.email as string },
        });

        if (!user || !user.password || !user.isActive) {
          return null;
        }

        const passwordMatch = await bcrypt.compare(
          credentials.password as string,
          user.password,
        );

        if (!passwordMatch) {
          return null;
        }

        return {
          id: user.id,
          email: user.email,
          name: user.name,
          image: user.image,
          role: user.role,
        };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.role = (user as any).role;
      }
      return token;
    },
    async session({ session, token }) {
      if (token) {
        session.user.id = token.id;
        session.user.role = token.role;
      }
      return session;
    },
  },
});
```

### Route Handlers (`app/api/auth/[...nextauth]/route.ts`)

```typescript
import { handlers } from "@/lib/auth";

export const { GET, POST } = handlers;
```

### Auth Utilities (`lib/auth-utils.ts`)

```typescript
import bcrypt from "bcryptjs";
import { z } from "zod";

const SALT_ROUNDS = 12;

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, SALT_ROUNDS);
}

export async function verifyPassword(
  password: string,
  hash: string,
): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export const passwordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters")
  .regex(/[A-Z]/, "Password must contain at least one uppercase letter")
  .regex(/[a-z]/, "Password must contain at least one lowercase letter")
  .regex(/[0-9]/, "Password must contain at least one number");

export const loginSchema = z.object({
  email: z.string().email("Invalid email address"),
  password: z.string().min(1, "Password is required"),
});

export const signupSchema = z
  .object({
    name: z.string().min(2, "Name must be at least 2 characters"),
    email: z.string().email("Invalid email address"),
    password: passwordSchema,
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords don't match",
    path: ["confirmPassword"],
  });
```

### Middleware (`middleware.ts`)

```typescript
import { auth } from "@/lib/auth";
import { NextResponse } from "next/server";

const publicRoutes = [
  "/",
  "/about",
  "/admissions",
  "/contact",
  "/facilities",
  "/faculty",
  "/programs",
];

const authRoutes = ["/login", "/signup", "/forgot-password", "/reset-password"];

const roleRouteMap: Record<string, string[]> = {
  ADMIN: [
    "/dashboard/admin",
    "/dashboard/faculty",
    "/dashboard/student",
    "/dashboard/staff",
    "/dashboard/parent",
  ],
  FACULTY: ["/dashboard/faculty"],
  STUDENT: ["/dashboard/student"],
  STAFF: ["/dashboard/staff"],
  PARENT: ["/dashboard/parent"],
};

export default auth((req) => {
  const { nextUrl } = req;
  const isLoggedIn = !!req.auth;
  const userRole = req.auth?.user?.role;

  const isPublicRoute = publicRoutes.some(
    (route) =>
      nextUrl.pathname === route || nextUrl.pathname.startsWith(`${route}/`),
  );
  const isAuthRoute = authRoutes.some((route) =>
    nextUrl.pathname.startsWith(route),
  );
  const isDashboardRoute = nextUrl.pathname.startsWith("/dashboard");
  const isApiAuthRoute = nextUrl.pathname.startsWith("/api/auth");

  if (isApiAuthRoute) return NextResponse.next();
  if (isPublicRoute) return NextResponse.next();

  if (isAuthRoute) {
    if (isLoggedIn && userRole) {
      const dashboardPath = getDashboardForRole(userRole);
      return NextResponse.redirect(new URL(dashboardPath, nextUrl));
    }
    return NextResponse.next();
  }

  if (!isLoggedIn) {
    const callbackUrl = encodeURIComponent(nextUrl.pathname + nextUrl.search);
    return NextResponse.redirect(
      new URL(`/login?callbackUrl=${callbackUrl}`, nextUrl),
    );
  }

  if (isDashboardRoute && userRole) {
    if (nextUrl.pathname === "/dashboard") {
      const dashboardPath = getDashboardForRole(userRole);
      return NextResponse.redirect(new URL(dashboardPath, nextUrl));
    }

    const allowedRoutes = roleRouteMap[userRole] || [];
    const hasAccess = allowedRoutes.some((route) =>
      nextUrl.pathname.startsWith(route),
    );

    if (!hasAccess) {
      const dashboardPath = getDashboardForRole(userRole);
      return NextResponse.redirect(new URL(dashboardPath, nextUrl));
    }
  }

  return NextResponse.next();
});

function getDashboardForRole(role: string): string {
  const dashboardMap: Record<string, string> = {
    ADMIN: "/dashboard/admin",
    FACULTY: "/dashboard/faculty",
    STUDENT: "/dashboard/student",
    STAFF: "/dashboard/staff",
    PARENT: "/dashboard/parent",
  };
  return dashboardMap[role] || "/dashboard";
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\..*|api/auth).*)"],
};
```

### Route Protection Summary

| Route                  | Access                                      |
| ---------------------- | ------------------------------------------- |
| `/`, `/about`, etc.    | Public                                      |
| `/login`, `/signup`    | Public (redirect if logged in)              |
| `/dashboard`           | Authenticated (redirects to role dashboard) |
| `/dashboard/admin/*`   | ADMIN only                                  |
| `/dashboard/faculty/*` | FACULTY + ADMIN                             |
| `/dashboard/student/*` | STUDENT + ADMIN                             |
| `/dashboard/staff/*`   | STAFF + ADMIN                               |
| `/dashboard/parent/*`  | PARENT + ADMIN                              |

### Verification

- [ ] `/api/auth/providers` returns provider list
- [ ] JWT tokens include role claim
- [ ] Session includes user role

---

## Phase 3: Auth Pages

**Goal**: Create login/signup UI

### Tasks

| Task                          | File                              |
| ----------------------------- | --------------------------------- |
| Create login page             | `app/(auth)/login/page.tsx`       |
| Create signup page            | `app/(auth)/signup/page.tsx`      |
| Create login form component   | `components/auth/LoginForm.tsx`   |
| Create signup form component  | `components/auth/SignupForm.tsx`  |
| Create OAuth button           | `components/auth/OAuthButton.tsx` |
| Update Navbar with auth state | `components/home/NavbarHome.tsx`  |

### Login Page (`app/(auth)/login/page.tsx`)

```typescript
import { Metadata } from "next";
import LoginForm from "@/components/auth/LoginForm";

export const metadata: Metadata = {
  title: "Login",
  description: "Login to your IMCG Humak account",
};

export default function LoginPage() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 py-12 px-4">
      <div className="max-w-md w-full space-y-8">
        <div className="text-center">
          <h1 className="text-3xl font-bold text-primary">Welcome Back</h1>
          <p className="mt-2 text-gray-600">Sign in to your account</p>
        </div>
        <LoginForm />
      </div>
    </div>
  );
}
```

### Login Form (`components/auth/LoginForm.tsx`)

```typescript
"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { signIn } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import { loginSchema } from "@/lib/auth-utils";
import { Button } from "@/components/ui/button";
import OAuthButton from "./OAuthButton";

type LoginFormData = {
  email: string;
  password: string;
};

export default function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const callbackUrl = searchParams.get("callbackUrl") || "/dashboard";
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const { register, handleSubmit, formState: { errors } } = useForm<LoginFormData>({
    resolver: zodResolver(loginSchema),
  });

  const onSubmit = async (data: LoginFormData) => {
    setIsLoading(true);
    setError(null);

    const result = await signIn("credentials", {
      email: data.email,
      password: data.password,
      redirect: false,
    });

    setIsLoading(false);

    if (result?.error) {
      setError("Invalid email or password");
      return;
    }

    router.push(callbackUrl);
    router.refresh();
  };

  return (
    <div className="bg-white p-8 rounded-xl shadow-lg">
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
        {error && (
          <div className="bg-red-50 text-red-600 p-3 rounded-lg text-sm">
            {error}
          </div>
        )}

        <div>
          <label htmlFor="email" className="block text-sm font-medium text-gray-700">
            Email
          </label>
          <input
            {...register("email")}
            type="email"
            id="email"
            className="mt-1 block w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent"
            placeholder="you@example.com"
          />
          {errors.email && (
            <p className="mt-1 text-sm text-red-600">{errors.email.message}</p>
          )}
        </div>

        <div>
          <label htmlFor="password" className="block text-sm font-medium text-gray-700">
            Password
          </label>
          <input
            {...register("password")}
            type="password"
            id="password"
            className="mt-1 block w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent"
            placeholder="••••••••"
          />
          {errors.password && (
            <p className="mt-1 text-sm text-red-600">{errors.password.message}</p>
          )}
        </div>

        <Button type="submit" className="w-full" disabled={isLoading}>
          {isLoading ? "Signing in..." : "Sign In"}
        </Button>
      </form>

      <div className="mt-6">
        <div className="relative">
          <div className="absolute inset-0 flex items-center">
            <div className="w-full border-t border-gray-300" />
          </div>
          <div className="relative flex justify-center text-sm">
            <span className="px-2 bg-white text-gray-500">Or continue with</span>
          </div>
        </div>

        <div className="mt-6">
          <OAuthButton provider="google" />
        </div>
      </div>
    </div>
  );
}
```

### OAuth Button (`components/auth/OAuthButton.tsx`)

```typescript
"use client";

import { signIn } from "next-auth/react";
import { Button } from "@/components/ui/button";

interface OAuthButtonProps {
  provider: "google";
}

export default function OAuthButton({ provider }: OAuthButtonProps) {
  const handleClick = () => {
    signIn(provider, { callbackUrl: "/dashboard" });
  };

  return (
    <Button
      type="button"
      variant="outline"
      className="w-full"
      onClick={handleClick}
    >
      <svg className="w-5 h-5 mr-2" viewBox="0 0 24 24">
        <path
          fill="currentColor"
          d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
        />
        <path
          fill="currentColor"
          d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
        />
        <path
          fill="currentColor"
          d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
        />
        <path
          fill="currentColor"
          d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
        />
      </svg>
      Continue with Google
    </Button>
  );
}
```

### Verification

- [ ] Users can sign up with email/password
- [ ] Users can log in with credentials
- [ ] Google OAuth login works
- [ ] Navbar shows user state (logged in/out)

---

## Phase 4: Dashboard Framework

**Goal**: Create dashboard layout and navigation

### Tasks

| Task                      | File                                        |
| ------------------------- | ------------------------------------------- |
| Create dashboard layout   | `app/dashboard/layout.tsx`                  |
| Create sidebar component  | `components/dashboard/DashboardSidebar.tsx` |
| Create header component   | `components/dashboard/DashboardHeader.tsx`  |
| Create navigation config  | `lib/dashboard-navigation.ts`               |
| Create dashboard redirect | `app/dashboard/page.tsx`                    |

### Route Structure

```
app/dashboard/
├── layout.tsx          # Shared layout with sidebar
├── page.tsx            # Redirect to role-specific dashboard
├── admin/
│   └── page.tsx        # Admin dashboard
├── teacher/
│   └── page.tsx        # Teacher dashboard
├── student/
│   └── page.tsx        # Student dashboard
├── staff/
│   └── page.tsx        # Staff dashboard
└── parent/
    └── page.tsx        # Parent dashboard
```

### Dashboard Layout (`app/dashboard/layout.tsx`)

```typescript
import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import DashboardSidebar from "@/components/dashboard/DashboardSidebar";
import DashboardHeader from "@/components/dashboard/DashboardHeader";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();

  if (!session) {
    redirect("/login");
  }

  return (
    <div className="flex h-screen bg-gray-100">
      <DashboardSidebar role={session.user.role} />
      <div className="flex-1 flex flex-col overflow-hidden">
        <DashboardHeader user={session.user} />
        <main className="flex-1 overflow-y-auto p-6">
          {children}
        </main>
      </div>
    </div>
  );
}
```

### Navigation Config (`lib/dashboard-navigation.ts`)

```typescript
import { Role } from "@prisma/client";
import {
  LayoutDashboard,
  Users,
  GraduationCap,
  BookOpen,
  Calendar,
  Settings,
  User,
  ClipboardList,
} from "lucide-react";

export interface NavItem {
  title: string;
  href: string;
  icon: any;
}

export const navigationByRole: Record<Role, NavItem[]> = {
  ADMIN: [
    { title: "Dashboard", href: "/dashboard/admin", icon: LayoutDashboard },
    { title: "Users", href: "/dashboard/admin/users", icon: Users },
    {
      title: "Teachers",
      href: "/dashboard/admin/teachers",
      icon: GraduationCap,
    },
    { title: "Students", href: "/dashboard/admin/students", icon: BookOpen },
    { title: "Settings", href: "/dashboard/admin/settings", icon: Settings },
  ],
  TEACHER: [
    { title: "Dashboard", href: "/dashboard/teacher", icon: LayoutDashboard },
    { title: "My Classes", href: "/dashboard/teacher/classes", icon: BookOpen },
    {
      title: "Attendance",
      href: "/dashboard/faculty/attendance",
      icon: ClipboardList,
    },
    { title: "Schedule", href: "/dashboard/faculty/schedule", icon: Calendar },
    { title: "Profile", href: "/dashboard/faculty/profile", icon: User },
  ],
  STUDENT: [
    { title: "Dashboard", href: "/dashboard/student", icon: LayoutDashboard },
    { title: "My Courses", href: "/dashboard/student/courses", icon: BookOpen },
    {
      title: "Results",
      href: "/dashboard/student/results",
      icon: ClipboardList,
    },
    { title: "Schedule", href: "/dashboard/student/schedule", icon: Calendar },
    { title: "Profile", href: "/dashboard/student/profile", icon: User },
  ],
  STAFF: [
    { title: "Dashboard", href: "/dashboard/staff", icon: LayoutDashboard },
    { title: "Tasks", href: "/dashboard/staff/tasks", icon: ClipboardList },
    { title: "Profile", href: "/dashboard/staff/profile", icon: User },
  ],
  PARENT: [
    { title: "Dashboard", href: "/dashboard/parent", icon: LayoutDashboard },
    { title: "My Children", href: "/dashboard/parent/children", icon: Users },
    {
      title: "Progress",
      href: "/dashboard/parent/progress",
      icon: ClipboardList,
    },
    { title: "Profile", href: "/dashboard/parent/profile", icon: User },
  ],
};
```

### Verification

- [ ] `/dashboard` redirects to role-specific dashboard
- [ ] Sidebar shows role-appropriate navigation
- [ ] User info displays in header

---

## Phase 5: Role-Specific Dashboards

**Goal**: Create basic dashboard pages for each role

### Dashboard Pages by Role

| Role    | Initial Pages                        |
| ------- | ------------------------------------ |
| Admin   | Overview, User Management            |
| Faculty | Overview, Classes, Profile           |
| Student | Overview, Courses, Results, Profile  |
| Staff   | Overview, Profile                    |
| Parent  | Overview, Children Progress, Profile |

### Example: Admin Dashboard (`app/dashboard/admin/page.tsx`)

```typescript
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Users, GraduationCap, BookOpen, UserCheck } from "lucide-react";

export default async function AdminDashboard() {
  const session = await auth();

  // Fetch dashboard stats
  const [totalUsers, totalFaculty, totalStudents, activeUsers] = await Promise.all([
    prisma.user.count(),
    prisma.user.count({ where: { role: "FACULTY" } }),
    prisma.user.count({ where: { role: "STUDENT" } }),
    prisma.user.count({ where: { isActive: true } }),
  ]);

  const stats = [
    { title: "Total Users", value: totalUsers, icon: Users, color: "bg-blue-500" },
    { title: "Faculty", value: totalFaculty, icon: GraduationCap, color: "bg-green-500" },
    { title: "Students", value: totalStudents, icon: BookOpen, color: "bg-purple-500" },
    { title: "Active Users", value: activeUsers, icon: UserCheck, color: "bg-orange-500" },
  ];

  return (
    <div>
      <h1 className="text-2xl font-bold text-gray-900 mb-6">
        Welcome back, {session?.user.name}
      </h1>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {stats.map((stat) => (
          <div key={stat.title} className="bg-white rounded-xl shadow-sm p-6">
            <div className="flex items-center">
              <div className={`${stat.color} p-3 rounded-lg`}>
                <stat.icon className="w-6 h-6 text-white" />
              </div>
              <div className="ml-4">
                <p className="text-sm text-gray-500">{stat.title}</p>
                <p className="text-2xl font-bold text-gray-900">{stat.value}</p>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
```

### Verification

- [ ] Each role has functional dashboard home
- [ ] Role-based access control works
- [ ] Unauthorized access redirects appropriately

---

## Phase 6: Polish & Security

**Goal**: Harden security and improve UX

### Tasks

| Task                       | Description                           |
| -------------------------- | ------------------------------------- |
| Add Zod validation schemas | Input validation for all forms        |
| Add loading states         | Skeleton loaders, button states       |
| Add error handling         | Toast notifications, error boundaries |
| Add forgot/reset password  | Password recovery flow                |
| Security audit             | Review all protected routes           |

### Security Checklist

- [ ] Passwords hashed with bcrypt (12 rounds)
- [ ] JWT secrets cryptographically random
- [ ] Role checks in middleware AND server components
- [ ] Prisma prevents SQL injection
- [ ] React prevents XSS
- [ ] Auth.js handles CSRF
- [ ] Rate limiting (consider Upstash for Vercel)
- [ ] Account lockout after failed attempts (optional)

---

## Dependencies to Install

```bash
npm install next-auth@beta @auth/prisma-adapter bcryptjs
npm install -D @types/bcryptjs
```

---

## Environment Variables

```env
# Database (already exists)
DATABASE_URL="postgresql://..."

# Auth.js (new)
AUTH_SECRET="generate-with: openssl rand -base64 32"
AUTH_URL="http://localhost:3000"

# Google OAuth (new)
AUTH_GOOGLE_ID="your-google-client-id"
AUTH_GOOGLE_SECRET="your-google-client-secret"
```

---

## Files Summary

### New Files to Create

```
prisma/
├── schema.prisma
└── seed.ts

lib/
├── prisma.ts
├── auth.ts
├── auth-utils.ts
└── dashboard-navigation.ts

app/
├── api/auth/[...nextauth]/route.ts
├── (auth)/
│   ├── login/page.tsx
│   └── signup/page.tsx
└── dashboard/
    ├── layout.tsx
    ├── page.tsx
    ├── admin/page.tsx
    ├── teacher/page.tsx
    ├── student/page.tsx
    ├── staff/page.tsx
    └── parent/page.tsx

components/
├── auth/
│   ├── LoginForm.tsx
│   ├── SignupForm.tsx
│   └── OAuthButton.tsx
└── dashboard/
    ├── DashboardSidebar.tsx
    └── DashboardHeader.tsx

middleware.ts
```

### Files to Modify

```
package.json           # Add dependencies
.env                   # Add auth variables
components/home/NavbarHome.tsx  # Add auth state UI
```

---

## Verification Checklist

After implementation, verify:

1. [ ] **Database**: `npx prisma studio` shows User, Account, Session tables
2. [ ] **Auth API**: `GET /api/auth/providers` returns credentials + google
3. [ ] **Login**: Can login with email/password
4. [ ] **OAuth**: Can login with Google
5. [ ] **Middleware**: Unauthenticated users redirected from `/dashboard`
6. [ ] **Role Access**: Each role can only access their dashboard
7. [ ] **Admin**: Admin can access all dashboards
8. [ ] **Navbar**: Shows login/logout based on auth state
