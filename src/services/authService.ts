// src/services/authService.ts
import { api } from "@/lib/api";
import { tokenStorage, type StoredUser } from "@/lib/tokenStorage";

export type AuthUser = StoredUser;

export type LoginResponse = {
  user: AuthUser;
  accessToken: string;
  refreshToken: string;
};

export const authService = {
  async login(email: string, password: string): Promise<LoginResponse> {
    const response = await api.post("/auth/login", { email, password });
    const data: LoginResponse = response.data.data;

    tokenStorage.setAccessToken(data.accessToken);
    tokenStorage.setRefreshToken(data.refreshToken);
    tokenStorage.setStoredUser(data.user);

    return data;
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

  async logout(): Promise<void> {
    const refreshToken = tokenStorage.getRefreshToken();
    if (refreshToken) {
      try {
        await api.post("/auth/logout", { refreshToken });
      } catch {
        // best-effort: clear local state even if the server call fails
      }
    }
    tokenStorage.clearAll();
  },

  async getMe(): Promise<AuthUser | null> {
    try {
      const response = await api.get("/auth/me");
      return response.data.data;
    } catch {
      return null;
    }
  },

  getStoredUser(): AuthUser | null {
    return tokenStorage.getStoredUser();
  },

  getAccessToken(): string | null {
    return tokenStorage.getAccessToken();
  },

  clearSession(): void {
    tokenStorage.clearAll();
  },
};