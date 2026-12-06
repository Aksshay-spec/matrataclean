//frontend/src/lib/api.ts
import axios from "axios";
import { tokenStorage } from "./tokenStorage";

export const api = axios.create({
  baseURL: `${import.meta.env.VITE_API_BASE_URL}/api`,
  headers: {
    "Content-Type": "application/json",
  },
});

// A bare axios instance with NO interceptors, used only for the token
// refresh call itself — calling `api.post("/auth/refresh")` through `api`
// would re-trigger the response interceptor below and risk an infinite loop.
const refreshClient = axios.create({
  baseURL: `${import.meta.env.VITE_API_BASE_URL}/api`,
});

// ── Attach the access token to EVERY outgoing request ───────────────────────
// Reading the token from storage here (at request-send time) instead of
// setting `api.defaults.headers.common` once from inside a React effect
// removes the mount-order race entirely: it doesn't matter whether
// AuthProvider's effect has run yet, because this reads localStorage fresh
// on every single request.
api.interceptors.request.use((config) => {
  const token = tokenStorage.getAccessToken();
  if (token) {
    config.headers = config.headers ?? {};
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// ── Handle expired access tokens: refresh once, retry the request ──────────
let refreshPromise: Promise<string | null> | null = null;

async function refreshAccessToken(): Promise<string | null> {
  const refreshToken = tokenStorage.getRefreshToken();
  if (!refreshToken) return null;

  try {
    const response = await refreshClient.post("/auth/refresh", {
      refreshToken,
    });
    const newAccessToken: string = response.data.data.accessToken;
    tokenStorage.setAccessToken(newAccessToken);
    return newAccessToken;
  } catch {
    return null;
  }
}

// Registered by AuthContext so a hard-failed refresh can clear React state
// and redirect. Kept as a simple settable callback (not a React import) so
// api.ts has no dependency on React/contexts.
let onSessionExpired: (() => void) | null = null;
export function setSessionExpiredHandler(handler: () => void) {
  onSessionExpired = handler;
}

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    const status = error.response?.status;

    const isAuthEndpoint =
      originalRequest?.url?.includes("/auth/refresh") ||
      originalRequest?.url?.includes("/auth/login");

    if (status === 401 && !originalRequest._retry && !isAuthEndpoint) {
      originalRequest._retry = true;

      // De-dupe concurrent refresh attempts if several requests 401 at once.
      if (!refreshPromise) {
        refreshPromise = refreshAccessToken().finally(() => {
          refreshPromise = null;
        });
      }

      const newToken = await refreshPromise;
      if (newToken) {
        originalRequest.headers = originalRequest.headers ?? {};
        originalRequest.headers.Authorization = `Bearer ${newToken}`;
        return api(originalRequest);
      }

      // Refresh failed (or no refresh token) — session is truly over.
      tokenStorage.clearAll();
      onSessionExpired?.();
    }

    return Promise.reject(error);
  },
);