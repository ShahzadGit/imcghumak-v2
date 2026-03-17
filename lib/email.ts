import nodemailer from "nodemailer";

const transporter = nodemailer.createTransport({
  host: process.env.EMAIL_SERVER_HOST,
  port: Number(process.env.EMAIL_SERVER_PORT),
  secure: false,
  auth: {
    user: process.env.EMAIL_SERVER_USER,
    pass: process.env.EMAIL_SERVER_PASSWORD,
  },
});

export async function sendPasswordResetEmail(to: string, resetLink: string) {
  await transporter.sendMail({
    from: process.env.EMAIL_FROM,
    to,
    subject: "Reset Your Password - IMCG Humak",
    html: `
        <h1>Password Reset Request</h1>
        <p>Click the link below to reset your password:</p>
        <a href="${resetLink}">${resetLink}</a>
        <p>This link expires in 1 hour.</p>
      `,
  });
}

/**
 * T090: Send welcome email to newly registered users
 */
export async function sendWelcomeEmail(to: string, name: string) {
  const loginUrl = `${process.env.AUTH_URL || process.env.NEXTAUTH_URL}/login`;

  await transporter.sendMail({
    from: process.env.EMAIL_FROM,
    to,
    subject: "Welcome to IMCG Humak - Your Account is Ready",
    html: `
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
        </head>
        <body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
          <div style="text-align: center; margin-bottom: 30px;">
            <h1 style="color: #166534; margin-bottom: 10px;">Welcome to IMCG Humak!</h1>
          </div>

          <p>Dear ${name},</p>

          <p>Thank you for registering with the Islamabad Model College for Girls, Humak portal. Your account has been successfully created.</p>

          <p>You can now access the student portal to:</p>
          <ul>
            <li>View your course schedule</li>
            <li>Check your grades and results</li>
            <li>Access educational resources</li>
            <li>Stay updated with announcements</li>
          </ul>

          <div style="text-align: center; margin: 30px 0;">
            <a href="${loginUrl}" style="background-color: #166534; color: white; padding: 12px 30px; text-decoration: none; border-radius: 5px; display: inline-block;">
              Sign In to Your Account
            </a>
          </div>

          <p>If you have any questions, please contact the administration office.</p>

          <p style="margin-top: 30px;">
            Best regards,<br>
            <strong>IMCG Humak Administration</strong>
          </p>

          <hr style="border: none; border-top: 1px solid #eee; margin: 30px 0;">

          <p style="font-size: 12px; color: #666; text-align: center;">
            Islamabad Model College for Girls, Humak<br>
            This is an automated message. Please do not reply directly to this email.
          </p>
        </body>
      </html>
    `,
  });
}
