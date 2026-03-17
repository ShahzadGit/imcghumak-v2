// ============================================
// T102: Reset Password Page
// Validates token from URL and renders form
// ============================================

import type { Metadata } from "next";
import { Suspense } from "react";
import { ResetPasswordForm, InvalidTokenMessage } from "@/components/auth/ResetPasswordForm";

export const metadata: Metadata = {
  title: "Reset Password",
  description: "Set a new password for your IMCG Humak portal account",
};

// Loading fallback for Suspense
function ResetPasswordFormFallback() {
  return (
    <div className="animate-pulse">
      <div className="h-8 bg-gray-200 rounded w-3/4 mx-auto mb-4" />
      <div className="h-4 bg-gray-200 rounded w-1/2 mx-auto mb-8" />
      <div className="space-y-4">
        <div className="h-10 bg-gray-200 rounded" />
        <div className="h-10 bg-gray-200 rounded" />
        <div className="h-10 bg-gray-200 rounded" />
      </div>
    </div>
  );
}

interface ResetPasswordPageProps {
  searchParams: Promise<{
    token?: string;
    email?: string;
  }>;
}

export default async function ResetPasswordPage({ searchParams }: ResetPasswordPageProps) {
  const params = await searchParams;
  const token = params.token;
  const email = params.email;

  // If token or email is missing, show invalid token message
  if (!token || !email) {
    return <InvalidTokenMessage />;
  }

  return (
    <Suspense fallback={<ResetPasswordFormFallback />}>
      <ResetPasswordForm token={token} email={email} />
    </Suspense>
  );
}
