//server/config/env.ts
import "dotenv/config";

export const env = {
  NODE_ENV: process.env.NODE_ENV || "development",
  PORT: Number(process.env.PORT || 5000),
  DATABASE_URL: process.env.DATABASE_URL || "",
  JWT_ACCESS_SECRET:
    process.env.JWT_ACCESS_SECRET || "",
  JWT_REFRESH_SECRET:
    process.env.JWT_REFRESH_SECRET || "",
  JWT_ACCESS_EXPIRES_IN:
    process.env.JWT_ACCESS_EXPIRES_IN || "15m",
  JWT_REFRESH_EXPIRES_IN:
    process.env.JWT_REFRESH_EXPIRES_IN || "30d",

  // --- Notification / Mail (nodemailer + Gmail) ---
  MAIL_USER: process.env.MAIL_USER || "",
  MAIL_PASS: process.env.MAIL_PASS || "",
  MAIL_FROM_NAME: process.env.MAIL_FROM_NAME || "Matrata",
  ADMIN_NOTIFICATION_EMAIL: process.env.ADMIN_NOTIFICATION_EMAIL || "",
  // TESTING ONLY — recipient of the admin password-reset mail until we go live.
  DUMMY_EMAIL: (process.env.DUMMY_EMAIL || "").trim(),
};
if (!env.DATABASE_URL) {
  throw new Error(
    "DATABASE_URL is missing. Please check your .env file."
  );
}
if (!env.JWT_ACCESS_SECRET) {
  throw new Error(
    "JWT_ACCESS_SECRET is missing. Please check your .env file."
  );
}
if (!env.JWT_REFRESH_SECRET) {
  throw new Error(
    "JWT_REFRESH_SECRET is missing. Please check your .env file."
  );
}