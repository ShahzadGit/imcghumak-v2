// ============================================
// T089-T091: Server Actions for User Registration
// Following /nextjs-api-generator patterns
// User Registration Feature (US4)
// ============================================

"use server";

import { prisma } from "@/lib/prisma";
import { hashPassword } from "@/lib/auth-utils";
import { sendWelcomeEmail } from "@/lib/email";
import { registrationSchema, type RegistrationFormData } from "@/lib/validations/auth";

// ============================================
// Types
// ============================================

type RegistrationResult =
  | { success: true }
  | { success: false; error: string };

// ============================================
// T089: Register New User
// T091: Integrate Welcome Email
// ============================================

export async function registerUser(
  input: RegistrationFormData
): Promise<RegistrationResult> {
  // Validate input
  const validation = registrationSchema.safeParse(input);
  if (!validation.success) {
    return { success: false, error: "VALIDATION_ERROR" };
  }

  const { name, email, password } = validation.data;

  try {
    // Check if email already exists
    const existingUser = await prisma.user.findUnique({
      where: { email: email.toLowerCase() },
    });

    if (existingUser) {
      return { success: false, error: "EMAIL_EXISTS" };
    }

    // Hash password
    const hashedPassword = await hashPassword(password);

    // T127: Create user + Student record in a transaction
    // Self-registered students start as APPLICANT with applicationDate set
    const user = await prisma.$transaction(async (tx) => {
      const newUser = await tx.user.create({
        data: {
          name,
          email: email.toLowerCase(),
          password: hashedPassword,
          role: "STUDENT",
          isActive: true,
        },
      });

      await tx.student.create({
        data: {
          userId: newUser.id,
          status: "APPLICANT",
          applicationDate: new Date(),
        },
      });

      return newUser;
    });

    // T091: Send welcome email (don't block on failure)
    try {
      await sendWelcomeEmail(user.email, user.name || "Student");
    } catch (emailError) {
      // Log email error but don't fail registration
      console.error("Failed to send welcome email:", emailError);
      // Still return success - registration completed, email is secondary
    }

    return { success: true };
  } catch (error) {
    console.error("Registration error:", error);
    return { success: false, error: "An error occurred during registration" };
  }
}
