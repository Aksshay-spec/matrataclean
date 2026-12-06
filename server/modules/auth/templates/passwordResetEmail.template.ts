// server/modules/auth/templates/passwordResetEmail.template.ts

interface PasswordResetEmailParams {
  adminEmail: string | null;
  resetLink: string;
  validForMinutes: number;
}

export const PASSWORD_RESET_EMAIL_SUBJECT =
  "Matrata — Reset your admin password";

export function buildPasswordResetEmail({
  adminEmail,
  resetLink,
  validForMinutes,
}: PasswordResetEmailParams): string {
  return `
    <div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;">
      <h2 style="color:#1a1a1a;margin-bottom:4px;">Reset your Matrata admin password</h2>
      <p style="color:#444;font-size:14px;">
        A password reset was requested for the admin account
        <strong>${adminEmail ?? ""}</strong>. Click the button below to choose a new password.
        This link is valid for ${validForMinutes} minutes and can be used only once.
      </p>
      <p style="margin:24px 0;">
        <a href="${resetLink}" style="background:#0f766e;color:#fff;padding:10px 20px;border-radius:6px;text-decoration:none;font-size:14px;">Reset password</a>
      </p>
      <p style="color:#666;font-size:12px;">If the button doesn't work, copy this link into your browser:<br/>${resetLink}</p>
      <p style="color:#999;font-size:11px;margin-top:20px;">If you did not request this, you can ignore this email — your password will not change.</p>
      <p style="color:#999;font-size:11px;">Automated message from Matrata. Do not reply to this email.</p>
    </div>
  `;
}