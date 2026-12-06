// src/context/AuthContext.tsx
import {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  type ReactNode,
} from "react";
import { useNavigate } from "react-router-dom";
import { authService, type AuthUser } from "@/services/authService";
import { setSessionExpiredHandler } from "@/lib/api";

type AuthCtx = {
  user: AuthUser | null;
  isReady: boolean;
  login: (email: string, password: string) => Promise<AuthUser>;
  logout: () => Promise<void>;
};

const AuthContext = createContext<AuthCtx | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isReady, setIsReady] = useState(false);
  const navigate = useNavigate();

  const handleSessionExpired = useCallback(() => {
    setUser(null);
    navigate("/login", { replace: true });
  }, [navigate]);

  // NOTE: this effect no longer sets api.defaults.headers.common. Token
  // attachment now happens per-request inside api.ts's request interceptor,
  // which reads straight from localStorage — so it works correctly no
  // matter whether this effect has run yet relative to any page's own
  // data-fetching effects (React fires child effects before parent effects
  // on mount, so this effect could easily run *after* a page's useEffect
  // that calls the API — that was the actual cause of the 401s).
  useEffect(() => {
    setSessionExpiredHandler(handleSessionExpired);

    const stored = authService.getStoredUser();
    if (stored) {
      setUser(stored);
      setIsReady(true);
      // Re-validate against the server in the background. If the stored
      // token is stale/invalid, api.ts's response interceptor will attempt
      // a refresh automatically; only a hard failure calls handleSessionExpired.
      authService.getMe().then((fresh) => {
        if (fresh) setUser(fresh);
      });
    } else {
      setIsReady(true);
    }
  }, [handleSessionExpired]);

  const login = useCallback(
    async (email: string, password: string): Promise<AuthUser> => {
      const { user } = await authService.login(email, password);
      setUser(user);
      return user;
    },
    [],
  );

  const logout = useCallback(async () => {
    await authService.logout();
    setUser(null);
    navigate("/login", { replace: true });
  }, [navigate]);

  return (
    <AuthContext.Provider value={{ user, isReady, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
