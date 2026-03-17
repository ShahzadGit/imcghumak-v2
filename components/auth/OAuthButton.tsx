// ============================================
// T037: OAuth Button Component
// Following /nextjs-component-generator patterns
// Using Shadcn UI for consistency with LoginForm
// ============================================

"use client";

import { useState } from "react";
import { signIn } from "next-auth/react";
import { Loader2 } from "lucide-react";

import { Button } from "@/components/ui/button";

interface OAuthButtonProps {
  /** The OAuth provider to use */
  provider: "google";
  /** Custom callback URL after successful authentication */
  callbackUrl?: string;
  /** Additional CSS classes */
  className?: string;
}

// Google SVG icon (official brand colors)
function GoogleIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <path
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
        fill="#4285F4"
      />
      <path
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
        fill="#34A853"
      />
      <path
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
        fill="#FBBC05"
      />
      <path
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
        fill="#EA4335"
      />
    </svg>
  );
}

const providerConfig = {
  google: {
    name: "Google",
    icon: GoogleIcon,
  },
} as const;

export function OAuthButton({
  provider,
  callbackUrl = "/dashboard",
  className,
}: OAuthButtonProps) {
  const [isLoading, setIsLoading] = useState(false);

  const config = providerConfig[provider];
  const Icon = config.icon;

  const handleClick = async () => {
    setIsLoading(true);

    try {
      // T040: signIn handles the redirect automatically
      // Errors are handled via the error page configured in auth.ts
      await signIn(provider, {
        callbackUrl,
      });
    } catch {
      // OAuth flow redirects, so this catch is rarely triggered
      // If it is, the error will be shown on the login page via URL params
      setIsLoading(false);
    }
  };

  return (
    <Button
      type="button"
      variant="outline"
      onClick={handleClick}
      disabled={isLoading}
      aria-busy={isLoading}
      className={className}
    >
      {isLoading ? (
        <>
          <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
          <span>Connecting...</span>
          <span className="sr-only">Connecting to {config.name}, please wait</span>
        </>
      ) : (
        <>
          <Icon className="mr-2 h-4 w-4" />
          <span>Continue with {config.name}</span>
        </>
      )}
    </Button>
  );
}
