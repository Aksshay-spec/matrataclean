// src/lib/api.ts
import axios, {
  type AxiosError,
  type InternalAxiosRequestConfig,
} from "axios";
import { tokenStorage } from "./tokenStorage";

const API_URL = `${import.meta.env.VITE_API_BASE_URL}/api`;

/** Endpoints where a 401 means "wrong credentials", not "token expired". */
const NO_REFRESH_ENDPOINTS = ["/auth/login", "/auth/refresh"];

type RetriableRequest = InternalAxiosRequestConfig & { _retry?: boolean };

export const api = axios.create({
  baseURL: API_URL,
  headers: { "Content-Type": "application/json" },
});

// A bare axios instance with NO interceptors, used only for the token refresh
// call itself. Going through `api` would re-trigger the response interceptor
// below and could loop forever.
const refreshClient = axios.create({ baseURL: API_URL });

// ── Attach the access token to EVERY outgoing request ───────────────────────
// The token is read from storage at send time, so it doesn't matter whether
// React (AuthProvider) has finished mounting yet.
api.interceptors.request.use((config) => {
  const token = tokenStorage.getAccessToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// ── Expired access token: refresh once, then retry the request ──────────────
let refreshPromise: Promise<string | null> | null = null;

/**
 * Asks the server for a new access token.
 *  - returns the new token on success
 *  - returns null when the server REJECTS the refresh token (session is over)
 *  - throws on network errors, so a flaky connection doesn't log the user out
 */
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
  } catch (error) {
    if (axios.isAxiosError(error) && error.response) return null;
    throw error;
  }
}

// Registered by AuthProvider so a failed refresh can clear React state and
// redirect to /login. A plain callback keeps this file free of React imports.
let onSessionExpired: (() => void) | null = null;

export function setSessionExpiredHandler(handler: (() => void) | null) {
  onSessionExpired = handler;
}

api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const request = error.config as RetriableRequest | undefined;

    const shouldTryRefresh =
      error.response?.status === 401 &&
      request &&
      !request._retry &&
      !NO_REFRESH_ENDPOINTS.some((path) => request.url?.includes(path));

    if (!shouldTryRefresh) {
      return Promise.reject(error);
    }

    request._retry = true;

    // Several requests can 401 at once — share ONE refresh call between them.
    refreshPromise ??= refreshAccessToken().finally(() => {
      refreshPromise = null;
    });

    let newToken: string | null;
    try {
      newToken = await refreshPromise;
    } catch {
      // Network problem while refreshing: keep the session, fail this request.
      return Promise.reject(error);
    }

    if (newToken) {
      request.headers.Authorization = `Bearer ${newToken}`;
      return api(request);
    }

    // The server rejected the refresh token — the session is truly over.
    tokenStorage.clearAll();
    onSessionExpired?.();
    return Promise.reject(error);
  },
);