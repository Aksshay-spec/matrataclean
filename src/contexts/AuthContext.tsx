// src/contexts/AuthContext.tsx
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { useNavigate } from "react-router-dom";
import { authService } from "@/services/authService";
import { setSessionExpiredHandler } from "@/lib/api";
import type { AuthUser } from "@/types/auth";

type AuthContextValue = {
  user: AuthUser | null;
  /**
   * Always true. The saved session is read from storage synchronously, so
   * the user is known on the very first render. Kept so the layouts and
   * routes that check `isReady` keep working.
   */
  isReady: boolean;
  login: (
    email: string,
    password: string,
    remember?: boolean,
  ) => Promise<AuthUser>;
  logout: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const navigate = useNavigate();
  const [user, setUser] = useState<AuthUser | null>(() =>
    authService.getStoredUser(),
  );

  // Called by api.ts when the refresh token is rejected — the session is over.
  const handleSessionExpired = useCallback(() => {
    setUser(null);
    navigate("/login", { replace: true });
  }, [navigate]);

  useEffect(() => {
    setSessionExpiredHandler(handleSessionExpired);
    return () => setSessionExpiredHandler(null);
  }, [handleSessionExpired]);

  // On page load, re-check the saved user against the server in the
  // background. A stale token is refreshed automatically by api.ts.
  useEffect(() => {
    if (!authService.getStoredUser()) return;

    let cancelled = false;
    authService.getMe().then((freshUser) => {
      // `prev` is null if the user logged out while the request was running.
      if (!cancelled && freshUser) setUser((prev) => (prev ? freshUser : prev));
    });

    return () => {
      cancelled = true;
    };
  }, []);

  const login = useCallback(
    async (email: string, password: string, remember = true) => {
      const { user: loggedInUser } = await authService.login(
        email,
        password,
        remember,
      );
      setUser(loggedInUser);
      return loggedInUser;
    },
    [],
  );

  const logout = useCallback(async () => {
    await authService.logout();
    setUser(null);
    navigate("/login", { replace: true });
  }, [navigate]);

  const value = useMemo(
    () => ({ user, isReady: true, login, logout }),
    [user, login, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}