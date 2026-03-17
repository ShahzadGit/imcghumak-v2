// ============================================
// T099-T100: Server Actions for Password Reset Request
// Following /nextjs-api-generator patterns
// Security: Don't reveal if email exists
// ============================================

"use server";

import crypto from "crypto";
import { prisma } from "@/lib/prisma";
import { sendPasswordResetEmail } from "@/lib/email";
import { forgotPasswordSchema, type ForgotPasswordFormData } from "@/lib/validations/auth";

// ============================================
// Types
// ============================================

type PasswordResetRequestResult =
  | { success: true }
  | { success: false; error: string };

// ============================================
// Constants
// ============================================

const TOKEN_EXPIRY_HOURS = 1;

// ============================================
// T099: Request Password Reset
// T100: Generate Secure Token
// ============================================

export async function requestPasswordReset(
  input: ForgotPasswordFormData
): Promise<PasswordResetRequestResult> {
  // Validate input
  const validation = forgotPasswordSchema.safeParse(input);
  if (!validation.success) {
    return { success: false, error: "Please enter a valid email address." };
  }

  const { email } = validation.data;
  const normalizedEmail = email.toLowerCase();

  try {
    // Check if user exists (but don't reveal this to the client)
    const user = await prisma.user.findUnique({
      where: { email: normalizedEmail },
      select: { id: true, email: true, name: true, isActive: true },
    });

    // If user exists and is active, generate token and send email
    if (user && user.isActive) {
      // Delete any existing tokens for this email (prevent token accumulation)
      await prisma.passwordResetToken.deleteMany({
        where: { email: normalizedEmail },
      });

      // Generate secure token
      const token = crypto.randomBytes(32).toString("hex");
      const hashedToken = crypto
        .createHash("sha256")
        .update(token)
        .digest("hex");

      // Calculate expiration (1 hour from now)
      const expires = new Date(Date.now() + TOKEN_EXPIRY_HOURS * 60 * 60 * 1000);

      // Store hashed token in database
      await prisma.passwordResetToken.create({
        data: {
          email: normalizedEmail,
          token: hashedToken,
          expires,
        },
      });

      // Build reset link (use unhashed token in URL)
      const baseUrl = process.env.AUTH_URL || process.env.NEXTAUTH_URL || "http://localhost:3000";
      const resetLink = `${baseUrl}/reset-password?token=${token}&email=${encodeURIComponent(normalizedEmail)}`;

      // Send password reset email
      try {
        await sendPasswordResetEmail(user.email, resetLink);
      } catch (emailError) {
        console.error("Failed to send password reset email:", emailError);
        // Don't fail the request - still return success for security
      }
    }

    // Always return success (security: don't reveal if email exists)
    return { success: true };
  } catch (error) {
    console.error("Password reset request error:", error);
    // Return generic error to avoid information leakage
    return { success: false, error: "An error occurred. Please try again later." };
  }
}
