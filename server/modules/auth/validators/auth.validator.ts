// server/modules/auth/validators/auth.validator.ts
import { z } from "zod";

const emailSchema = z.string().email("Enter a valid email");

const passwordSchema = z
  .string()
  .min(6, "Password must be at least 6 characters");

export const loginSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
});

export const registerSchema = z
  .object({
    name: z.string().trim().min(2, "Name must be at least 2 characters"),
    email: z.string().email().optional(),
    phoneNumber: z.string().optional(),
    password: passwordSchema,
    role: z.enum(["ADMIN", "AGENT", "SUB_AGENT", "CENTER"]),
  })
  // A user with neither an email nor a phone number could never be identified.
  .refine((data) => Boolean(data.email || data.phoneNumber), {
    message: "Either email or phone number is required",
    path: ["email"],
  });

export const refreshTokenSchema = z.object({
  refreshToken: z.string().min(1, "Refresh token is required"),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email"),
});

export const resetPasswordSchema = z.object({
  token: z.string().min(1, "Reset token is required"),
  password: passwordSchema,
});

export type LoginRequest = z.infer<typeof loginSchema>;
export type RegisterRequest = z.infer<typeof registerSchema>;
export type RefreshTokenRequest = z.infer<typeof refreshTokenSchema>;
export type ForgotPasswordRequest = z.infer<typeof forgotPasswordSchema>;
export type ResetPasswordRequest = z.infer<typeof resetPasswordSchema>;