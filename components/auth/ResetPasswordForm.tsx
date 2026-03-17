// ============================================
// T101: Reset Password Form Component
// Following /nextjs-form-builder patterns
// Using Shadcn UI components for consistency
// Accessibility: WCAG 2.2 AA compliant
// ============================================

"use client";

import { useState, useEffect, useMemo } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { Loader2, AlertCircle, CheckCircle2, XCircle, ArrowLeft } from "lucide-react";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  CardFooter,
} from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { resetPasswordSchema, type ResetPasswordFormData } from "@/lib/validations/auth";
import { resetPassword } from "@/app/(auth)/reset-password/actions";

// Password strength indicator configuration
interface PasswordRequirement {
  label: string;
  regex: RegExp;
}

const passwordRequirements: PasswordRequirement[] = [
  { label: "At least 8 characters", regex: /.{8,}/ },
  { label: "One uppercase letter", regex: /[A-Z]/ },
  { label: "One lowercase letter", regex: /[a-z]/ },
  { label: "One number", regex: /[0-9]/ },
];

function PasswordStrengthIndicator({ password }: { password: string }) {
  const strength = useMemo(() => {
    if (!password) return { score: 0, label: "Enter a password", color: "bg-gray-200" };

    const metRequirements = passwordRequirements.filter((req) =>
      req.regex.test(password)
    ).length;

    if (metRequirements === 4) return { score: 4, label: "Strong", color: "bg-green-500" };
    if (metRequirements >= 3) return { score: 3, label: "Good", color: "bg-yellow-500" };
    if (metRequirements >= 2) return { score: 2, label: "Fair", color: "bg-orange-500" };
    return { score: 1, label: "Weak", color: "bg-red-500" };
  }, [password]);

  return (
    <div className="space-y-2" aria-live="polite">
      {/* Strength bar */}
      <div className="flex gap-1" role="progressbar" aria-valuenow={strength.score} aria-valuemin={0} aria-valuemax={4}>
        {[1, 2, 3, 4].map((level) => (
          <div
            key={level}
            className={`h-1.5 flex-1 rounded-full transition-colors ${
              level <= strength.score ? strength.color : "bg-gray-200"
            }`}
          />
        ))}
      </div>
      <p className="text-xs text-muted-foreground">
        Password strength: <span className="font-medium">{strength.label}</span>
      </p>

      {/* Requirements checklist */}
      <ul className="space-y-1 text-xs" aria-label="Password requirements">
        {passwordRequirements.map((req) => {
          const isMet = req.regex.test(password);
          return (
            <li key={req.label} className="flex items-center gap-1.5">
              {isMet ? (
                <CheckCircle2 className="h-3.5 w-3.5 text-green-500" aria-hidden="true" />
              ) : (
                <XCircle className="h-3.5 w-3.5 text-gray-300" aria-hidden="true" />
              )}
              <span className={isMet ? "text-green-600" : "text-muted-foreground"}>
                {req.label}
              </span>
              <span className="sr-only">{isMet ? "(met)" : "(not met)"}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

interface ResetPasswordFormProps {
  token: string;
  email: string;
}

export function ResetPasswordForm({ token, email }: ResetPasswordFormProps) {
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
    setFocus,
    watch,
  } = useForm<ResetPasswordFormData>({
    resolver: zodResolver(resetPasswordSchema),
    mode: "onBlur",
  });

  // Watch password for strength indicator
  const watchPassword = watch("password", "");

  // Focus first error field when validation fails
  useEffect(() => {
    const firstError = Object.keys(errors)[0] as keyof ResetPasswordFormData | undefined;
    if (firstError) {
      setFocus(firstError);
    }
  }, [errors, setFocus]);

  const onSubmit = async (data: ResetPasswordFormData) => {
    setIsLoading(true);
    setError(null);

    try {
      const result = await resetPassword({
        token,
        email,
        password: data.password,
      });

      if (!result.success) {
        if (result.error === "INVALID_TOKEN") {
          setError("This reset link is invalid or has expired. Please request a new one.");
        } else if (result.error === "TOKEN_EXPIRED") {
          setError("This reset link has expired. Please request a new one.");
        } else if (result.error === "USER_NOT_FOUND") {
          setError("Unable to reset password. Please request a new reset link.");
        } else {
          setError(result.error || "Failed to reset password. Please try again.");
        }
        return;
      }

      setSuccess(true);
    } catch {
      setError("An unexpected error occurred. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  // Success state
  if (success) {
    return (
      <Card>
        <CardHeader className="text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-green-100">
            <CheckCircle2 className="h-6 w-6 text-green-600" aria-hidden="true" />
          </div>
          <CardTitle className="text-2xl">Password Reset Complete</CardTitle>
          <CardDescription>
            Your password has been successfully reset.
          </CardDescription>
        </CardHeader>
        <CardContent className="text-center">
          <Button asChild className="w-full">
            <Link href="/login">Sign In with New Password</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader className="text-center">
        <CardTitle className="text-2xl">Reset Your Password</CardTitle>
        <CardDescription>
          Enter your new password below
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form
          onSubmit={handleSubmit(onSubmit)}
          className="space-y-4"
          noValidate
          aria-busy={isLoading}
          aria-label="Reset password form"
        >
          {/* Error Alert */}
          {error && (
            <Alert variant="destructive" role="alert" aria-live="assertive">
              <AlertCircle className="h-4 w-4" aria-hidden="true" />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          {/* Password Field with Strength Indicator */}
          <div className="space-y-2">
            <Label htmlFor="password">
              New Password <span className="text-destructive" aria-hidden="true">*</span>
              <span className="sr-only">(required)</span>
            </Label>
            <Input
              id="password"
              type="password"
              placeholder="Create a strong password"
              autoComplete="new-password"
              disabled={isLoading}
              aria-required="true"
              aria-invalid={errors.password ? "true" : "false"}
              aria-describedby="password-requirements password-error"
              {...register("password")}
            />
            {errors.password && (
              <p id="password-error" role="alert" className="text-sm text-destructive">
                {errors.password.message}
              </p>
            )}
            <div id="password-requirements">
              <PasswordStrengthIndicator password={watchPassword} />
            </div>
          </div>

          {/* Confirm Password Field */}
          <div className="space-y-2">
            <Label htmlFor="confirmPassword">
              Confirm Password <span className="text-destructive" aria-hidden="true">*</span>
              <span className="sr-only">(required)</span>
            </Label>
            <Input
              id="confirmPassword"
              type="password"
              placeholder="Confirm your password"
              autoComplete="new-password"
              disabled={isLoading}
              aria-required="true"
              aria-invalid={errors.confirmPassword ? "true" : "false"}
              aria-describedby={errors.confirmPassword ? "confirmPassword-error" : undefined}
              {...register("confirmPassword")}
            />
            {errors.confirmPassword && (
              <p id="confirmPassword-error" role="alert" className="text-sm text-destructive">
                {errors.confirmPassword.message}
              </p>
            )}
          </div>

          {/* Submit Button */}
          <Button
            type="submit"
            className="w-full"
            disabled={isLoading}
            aria-disabled={isLoading}
          >
            {isLoading ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
                <span>Resetting...</span>
                <span className="sr-only">Please wait</span>
              </>
            ) : (
              "Reset Password"
            )}
          </Button>
        </form>
      </CardContent>
      <CardFooter className="flex justify-center">
        <Link
          href="/login"
          className="text-sm text-muted-foreground hover:text-primary flex items-center"
        >
          <ArrowLeft className="mr-1 h-4 w-4" aria-hidden="true" />
          Back to Sign In
        </Link>
      </CardFooter>
    </Card>
  );
}

// Invalid token state component
export function InvalidTokenMessage() {
  return (
    <Card>
      <CardHeader className="text-center">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-red-100">
          <AlertCircle className="h-6 w-6 text-red-600" aria-hidden="true" />
        </div>
        <CardTitle className="text-2xl">Invalid Reset Link</CardTitle>
        <CardDescription>
          This password reset link is invalid or has expired.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="text-sm text-muted-foreground text-center">
          Password reset links expire after 1 hour for security reasons.
        </p>
        <Button asChild className="w-full">
          <Link href="/forgot-password">Request New Reset Link</Link>
        </Button>
        <Button asChild variant="outline" className="w-full">
          <Link href="/login">
            <ArrowLeft className="mr-2 h-4 w-4" aria-hidden="true" />
            Back to Sign In
          </Link>
        </Button>
      </CardContent>
    </Card>
  );
}
