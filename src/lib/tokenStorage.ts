// src/lib/tokenStorage.ts
//
// Plain localStorage wrapper for auth tokens/user. Deliberately has NO
// dependency on axios or React so both api.ts and authService.ts can import
// it without creating a circular import.

import type { UserRole } from "@/types/auth";

export type StoredUser = {
  id: string;
  displayCode: string;
  name: string;
  email: string | null;
  phoneNumber: string | null;
  role: UserRole;
  isActive: boolean;
  lastLoginAt: string | null;
};

const KEYS = {
  ACCESS_TOKEN: "matrata-access-token",
  REFRESH_TOKEN: "matrata-refresh-token",
  USER: "matrata-user",
} as const;

export const tokenStorage = {
  getAccessToken(): string | null {
    return localStorage.getItem(KEYS.ACCESS_TOKEN);
  },
  setAccessToken(token: string): void {
    localStorage.setItem(KEYS.ACCESS_TOKEN, token);
  },
  getRefreshToken(): string | null {
    return localStorage.getItem(KEYS.REFRESH_TOKEN);
  },
  setRefreshToken(token: string): void {
    localStorage.setItem(KEYS.REFRESH_TOKEN, token);
  },
  getStoredUser(): StoredUser | null {
    try {
      const raw = localStorage.getItem(KEYS.USER);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  },
  setStoredUser(user: StoredUser): void {
    localStorage.setItem(KEYS.USER, JSON.stringify(user));
  },
  clearAll(): void {
    localStorage.removeItem(KEYS.ACCESS_TOKEN);
    localStorage.removeItem(KEYS.REFRESH_TOKEN);
    localStorage.removeItem(KEYS.USER);
  },
};
