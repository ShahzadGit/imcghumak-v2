// ============================================
// T029: Auth Layout with Centered Card Design
// Following /nextjs-layout-builder patterns
// ============================================

import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";

export const metadata: Metadata = {
  title: {
    default: "Sign In",
    template: "%s | IMCG Humak",
  },
  description: "Sign in to access IMCG Humak portal",
};

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-gradient-to-br from-emerald-50 via-white to-emerald-50 p-4">
      {/* Background Pattern */}
      <div
        className="absolute inset-0 opacity-[0.03] pointer-events-none"
        style={{
          backgroundImage: `url("data:image/svg+xml,%3Csvg width='60' height='60' viewBox='0 0 60 60' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='none' fill-rule='evenodd'%3E%3Cg fill='%23059669' fill-opacity='1'%3E%3Cpath d='M36 34v-4h-2v4h-4v2h4v4h2v-4h4v-2h-4zm0-30V0h-2v4h-4v2h4v4h2V6h4V4h-4zM6 34v-4H4v4H0v2h4v4h2v-4h4v-2H6zM6 4V0H4v4H0v2h4v4h2V6h4V4H6z'/%3E%3C/g%3E%3C/g%3E%3C/svg%3E")`,
        }}
      />

      {/* Content Container */}
      <div className="relative w-full max-w-md">
        {/* School Branding */}
        <div className="text-center mb-8">
          <Link href="/" className="inline-block">
            <div className="flex flex-col items-center gap-3">
              <Image
                src="/logo.png"
                alt="IMCG Humak Logo"
                width={80}
                height={80}
                className="w-16 h-16 sm:w-20 sm:h-20 object-contain"
                priority
              />
              <div>
                <h1 className="text-xl font-bold text-gray-900">IMCG Humak</h1>
                {/* <p className="text-sm text-muted-foreground">
                  Islamabad Model College for Girls
                </p> */}
              </div>
            </div>
          </Link>
        </div>

        {/* Auth Card Content */}
        {children}

        {/* Footer Links */}
        <div className="mt-8 text-center text-sm text-muted-foreground">
          <Link href="/" className="hover:text-emerald-600 transition-colors">
            Back to Home
          </Link>
          <span className="mx-2">·</span>
          <Link
            href="/contact"
            className="hover:text-emerald-600 transition-colors"
          >
            Contact Support
          </Link>
        </div>
      </div>
    </div>
  );
}
