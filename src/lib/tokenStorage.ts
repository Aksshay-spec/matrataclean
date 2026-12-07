// src/lib/tokenStorage.ts
//
// The ONLY place that touches browser storage for the login session.
// It has no dependency on axios or React, so both api.ts and authService.ts
// can import it without creating a circular import.
//
// "Remember me":
//   - checked   -> session is kept in localStorage (survives closing the browser)
//   - unchecked -> session is kept in sessionStorage (gone when the tab closes)

import type { AuthUser, LoginResponse } from "@/types/auth";

const KEYS = {
  ACCESS_TOKEN: "matrata-access-token",
  REFRESH_TOKEN: "matrata-refresh-token",
  USER: "matrata-user",
} as const;

/** The storage that currently holds the session (localStorage by default). */
function activeStorage(): Storage {
  return sessionStorage.getItem(KEYS.REFRESH_TOKEN)
    ? sessionStorage
    : localStorage;
}

function isStoredUser(value: unknown): value is AuthUser {
  const user = value as Partial<AuthUser> | null;
  return Boolean(user && typeof user.id === "string" && user.role);
}

export const tokenStorage = {
  getAccessToken(): string | null {
    return activeStorage().getItem(KEYS.ACCESS_TOKEN);
  },

  getRefreshToken(): string | null {
    return activeStorage().getItem(KEYS.REFRESH_TOKEN);
  },

  getStoredUser(): AuthUser | null {
    try {
      const raw = activeStorage().getItem(KEYS.USER);
      const parsed: unknown = raw ? JSON.parse(raw) : null;
      return isStoredUser(parsed) ? parsed : null;
    } catch {
      return null;
    }
  },

  /** Saves a brand-new session after login (replaces any previous one). */
  saveSession(session: LoginResponse, remember: boolean): void {
    tokenStorage.clearAll();
    const storage = remember ? localStorage : sessionStorage;
    storage.setItem(KEYS.ACCESS_TOKEN, session.accessToken);
    storage.setItem(KEYS.REFRESH_TOKEN, session.refreshToken);
    storage.setItem(KEYS.USER, JSON.stringify(session.user));
  },

  /** Stores a refreshed access token in the same storage as the session. */
  setAccessToken(token: string): void {
    activeStorage().setItem(KEYS.ACCESS_TOKEN, token);
  },

  /** Refreshes the cached user. Does nothing if nobody is logged in. */
  updateStoredUser(user: AuthUser): void {
    if (!tokenStorage.getRefreshToken()) return;
    activeStorage().setItem(KEYS.USER, JSON.stringify(user));
  },

  clearAll(): void {
    for (const storage of [localStorage, sessionStorage]) {
      storage.removeItem(KEYS.ACCESS_TOKEN);
      storage.removeItem(KEYS.REFRESH_TOKEN);
      storage.removeItem(KEYS.USER);
    }
  },
};