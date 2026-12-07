// src/services/authService.ts
import { api } from "@/lib/api";
import { tokenStorage } from "@/lib/tokenStorage";
import type { AuthUser, LoginResponse } from "@/types/auth";

export const authService = {
  /**
   * Logs in and saves the session.
   * `remember` decides whether it survives closing the browser.
   */
  async login(
    email: string,
    password: string,
    remember = true,
  ): Promise<LoginResponse> {
    const response = await api.post<{ data: LoginResponse }>("/auth/login", {
      email,
      password,
    });
    const session = response.data.data;

    tokenStorage.saveSession(session, remember);
    return session;
  },

  async forgotPassword(email: string): Promise<string> {
    const response = await api.post("/auth/forgot-password", { email });
    return response.data.message as string;
  },

  async resetPassword(token: string, password: string): Promise<string> {
    const response = await api.post("/auth/reset-password", {
      token,
      password,
    });
    return response.data.message as string;
  },

  /** Best-effort server logout; the local session is always cleared. */
  async logout(): Promise<void> {
    const refreshToken = tokenStorage.getRefreshToken();
    try {
      if (refreshToken) {
        await api.post("/auth/logout", { refreshToken });
      }
    } catch {
      // ignore — we still want to clear local state below
    } finally {
      tokenStorage.clearAll();
    }
  },

  /** Fetches the current user from the server. Returns null on any failure. */
  async getMe(): Promise<AuthUser | null> {
    try {
      const response = await api.get<{ data: AuthUser }>("/auth/me");
      const user = response.data.data;
      tokenStorage.updateStoredUser(user);
      return user;
    } catch {
      return null;
    }
  },

  /** The user saved by the last login (no network call). */
  getStoredUser(): AuthUser | null {
    return tokenStorage.getStoredUser();
  },
};