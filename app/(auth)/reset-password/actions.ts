// ============================================
// T103-T105: Server Actions for Password Reset
// Following /nextjs-api-generator patterns
// T103: Validate token
// T104: Check token expiration
// T105: Invalidate token after use
// ============================================

"use server";

import crypto from "crypto";
import { prisma } from "@/lib/prisma";
import { hashPassword } from "@/lib/auth-utils";
import { resetPasswordSchema } from "@/lib/validations/auth";

// ============================================
// Types
// ============================================

interface ResetPasswordInput {
  token: string;
  email: string;
  password: string;
}

type ResetPasswordResult =
  | { success: true }
  | { success: false; error: string };

// ============================================
// T103: Reset Password with Token Validation
// T104: Validate Token Expiration
// T105: Invalidate Token After Use
// ============================================

export async function resetPassword(
  input: ResetPasswordInput
): Promise<ResetPasswordResult> {
  const { token, email, password } = input;

  // Validate password meets requirements
  const passwordValidation = resetPasswordSchema.safeParse({
    password,
    confirmPassword: password, // For schema validation
  });

  if (!passwordValidation.success) {
    return { success: false, error: "Password does not meet requirements." };
  }

  const normalizedEmail = email.toLowerCase();

  try {
    // Hash the provided token to match stored hash
    const hashedToken = crypto
      .createHash("sha256")
      .update(token)
      .digest("hex");

    // T103: Find and validate token
    const passwordResetToken = await prisma.passwordResetToken.findFirst({
      where: {
        email: normalizedEmail,
        token: hashedToken,
      },
    });

    // Token not found or doesn't match
    if (!passwordResetToken) {
      return { success: false, error: "INVALID_TOKEN" };
    }

    // T104: Check if token has expired
    if (new Date() > passwordResetToken.expires) {
      // Clean up expired token
      await prisma.passwordResetToken.delete({
        where: { id: passwordResetToken.id },
      });
      return { success: false, error: "TOKEN_EXPIRED" };
    }

    // Find the user
    const user = await prisma.user.findUnique({
      where: { email: normalizedEmail },
      select: { id: true, isActive: true },
    });

    if (!user) {
      return { success: false, error: "USER_NOT_FOUND" };
    }

    if (!user.isActive) {
      return { success: false, error: "Your account has been deactivated. Please contact the administrator." };
    }

    // Hash the new password
    const hashedPassword = await hashPassword(password);

    // Update user password and delete token in a transaction
    await prisma.$transaction([
      // Update password
      prisma.user.update({
        where: { id: user.id },
        data: { password: hashedPassword },
      }),
      // T105: Invalidate token after successful reset
      prisma.passwordResetToken.delete({
        where: { id: passwordResetToken.id },
      }),
    ]);

    return { success: true };
  } catch (error) {
    console.error("Password reset error:", error);
    return { success: false, error: "An error occurred. Please try again." };
  }
}

// ============================================
// Utility: Validate Token (for page validation)
// ============================================

export async function validateResetToken(
  token: string,
  email: string
): Promise<{ valid: boolean; error?: string }> {
  const normalizedEmail = email.toLowerCase();

  try {
    // Hash the provided token
    const hashedToken = crypto
      .createHash("sha256")
      .update(token)
      .digest("hex");

    // Find token
    const passwordResetToken = await prisma.passwordResetToken.findFirst({
      where: {
        email: normalizedEmail,
        token: hashedToken,
      },
    });

    if (!passwordResetToken) {
      return { valid: false, error: "INVALID_TOKEN" };
    }

    if (new Date() > passwordResetToken.expires) {
      return { valid: false, error: "TOKEN_EXPIRED" };
    }

    return { valid: true };
  } catch (error) {
    console.error("Token validation error:", error);
    return { valid: false, error: "VALIDATION_ERROR" };
  }
}
