// ============================================
// T098: Forgot Password Page
// Composes ForgotPasswordForm component
// ============================================

import type { Metadata } from "next";
import { Suspense } from "react";
import { ForgotPasswordForm } from "@/components/auth/ForgotPasswordForm";

export const metadata: Metadata = {
  title: "Forgot Password",
  description: "Reset your IMCG Humak portal password",
};

// Loading fallback for Suspense
function ForgotPasswordFormFallback() {
  return (
    <div className="animate-pulse">
      <div className="h-8 bg-gray-200 rounded w-3/4 mx-auto mb-4" />
      <div className="h-4 bg-gray-200 rounded w-full mx-auto mb-8" />
      <div className="space-y-4">
        <div className="h-10 bg-gray-200 rounded" />
        <div className="h-10 bg-gray-200 rounded" />
      </div>
    </div>
  );
}

export default function ForgotPasswordPage() {
  return (
    <Suspense fallback={<ForgotPasswordFormFallback />}>
      <ForgotPasswordForm />
    </Suspense>
  );
}
