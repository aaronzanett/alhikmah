import { createContext, useContext, useState, useCallback, useEffect, useMemo, type ReactNode } from "react";
import {
  type User, type Permission, hasPermission, hasAnyPermission, getDefaultRoute, rolePermissions,
} from "@/types/auth";
import { api, onUnauthorized } from "@/lib/api";
import { reloadAllStores } from "@/lib/store";

export type LoginPortal = "staff" | "family";

interface AuthContextType {
  user: User | null;
  isAuthenticated: boolean;
  /** True until the first `/auth/me` check finishes. */
  loading: boolean;
  /** Signs in against the server; throws `ApiError` with a user-facing message on failure. */
  login: (identifier: string, password: string, portal: LoginPortal) => Promise<User>;
  logout: () => Promise<void>;
  /** Changes the signed-in user's password (also clears "must change password"). Throws `ApiError` on failure. */
  changePassword: (current: string, next: string) => Promise<void>;
  hasPermission: (permission: Permission) => boolean;
  hasAnyPermission: (permissions: Permission[]) => boolean;
  getDefaultRoute: () => string;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

/** While the user is active, ping the server this often so its 30-minute idle timer keeps resetting. */
const HEARTBEAT_MS = 5 * 60 * 1000;

interface AuthProviderProps {
  children: ReactNode;
}

/**
 * Sessions live on the server (httpOnly cookie + `sessions` table).
 * The browser never stores who is signed in; it asks `/api/auth/me` on load.
 */
export function AuthProvider({ children }: AuthProviderProps) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Old client-only session formats from before the backend existed.
    try {
      localStorage.removeItem("auth_session");
      localStorage.removeItem("auth_user");
    } catch {
      /* ignore */
    }
    const ctrl = new AbortController();
    api<{ user: User }>("/auth/me", { signal: ctrl.signal })
      .then((r) => setUser(r.user))
      .catch(() => setUser(null))
      .finally(() => {
        if (!ctrl.signal.aborted) setLoading(false);
      });
    return () => ctrl.abort();
  }, []);

  useEffect(() => onUnauthorized(() => setUser(null)), []);

  // Module data depends on who is signed in: reload it whenever that changes.
  const userId = user?.id;
  useEffect(() => {
    if (!loading) reloadAllStores(!!userId);
  }, [userId, loading]);

  const login = useCallback(async (identifier: string, password: string, portal: LoginPortal) => {
    const r = await api<{ user: User }>("/auth/login", { body: { identifier, password, portal } });
    setUser(r.user);
    return r.user;
  }, []);

  const changePassword = useCallback(async (current: string, next: string) => {
    const r = await api<{ user: User }>("/auth/password", { body: { current, next } });
    setUser(r.user);
    // Data requests were refused until now; load them for real.
    reloadAllStores(true);
  }, []);

  const logout = useCallback(async () => {
    setUser(null);
    await api("/auth/logout", { body: {} }).catch(() => undefined);
  }, []);

  // Activity heartbeat: interaction keeps the server session alive; an expired one signs the user out.
  useEffect(() => {
    if (!user) return;
    let lastPing = Date.now();
    let active = false;
    const onActivity = () => {
      active = true;
    };
    const events = ["pointerdown", "keydown", "scroll"] as const;
    events.forEach((e) => window.addEventListener(e, onActivity, { passive: true }));
    const timer = window.setInterval(() => {
      if (!active || Date.now() - lastPing < HEARTBEAT_MS) return;
      active = false;
      lastPing = Date.now();
      api("/auth/me").catch(() => undefined); // a 401 triggers onUnauthorized
    }, 30_000);
    return () => {
      events.forEach((e) => window.removeEventListener(e, onActivity));
      window.clearInterval(timer);
    };
  }, [user]);

  const checkPermission = useCallback((permission: Permission): boolean => {
    if (!user) return false;
    return hasPermission(user.role, permission);
  }, [user]);

  const checkAnyPermission = useCallback((permissions: Permission[]): boolean => {
    if (!user) return false;
    return hasAnyPermission(user.role, permissions);
  }, [user]);

  const getUserDefaultRoute = useCallback((): string => {
    if (!user) return "/login";
    return getDefaultRoute(user.role);
  }, [user]);

  const value = useMemo<AuthContextType>(() => ({
    user,
    isAuthenticated: !!user,
    loading,
    login,
    logout,
    changePassword,
    hasPermission: checkPermission,
    hasAnyPermission: checkAnyPermission,
    getDefaultRoute: getUserDefaultRoute,
  }), [user, loading, login, logout, changePassword, checkPermission, checkAnyPermission, getUserDefaultRoute]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}

// Hook to get current user's permissions
export function usePermissions() {
  const { user } = useAuth();

  if (!user) {
    return {
      permissions: [] as Permission[],
      can: () => false,
      canAny: () => false,
    };
  }

  const permissions = rolePermissions[user.role];

  return {
    permissions,
    can: (permission: Permission) => permissions.includes(permission),
    canAny: (perms: Permission[]) => perms.some((p) => permissions.includes(p)),
  };
}
