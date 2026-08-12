import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { AUTH_CLEARED_EVENT } from '@venue-manager/api-client';
import {
  can,
  hasRole,
  homePathForRole,
  isLeadExecutive,
  isSalesExecutive,
  isSuperAdmin,
  roleAllowsSuperAdminPath,
  type Permission,
} from '@venue-manager/utils';
import { UserRole } from '@venue-manager/types';
import { useForceLogoutSocket } from '@/hooks/use-force-logout-socket';
import {
  api,
  getSession,
  setSession,
  clearSession,
  login as apiLogin,
  logout as apiLogout,
  type AuthUser,
} from './api';

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<void>;
  isSales: boolean;
  isLeadExec: boolean;
  isSuperAdmin: boolean;
  can: (permission: Permission) => boolean;
  hasRole: (...roles: Array<UserRole | string>) => boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();
  const pathname = useLocation().pathname;

  const dropSessionLocally = useCallback(() => {
    clearSession();
    setAccessToken(null);
    setUser(null);
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const stored = getSession();
      if (!stored) {
        if (!cancelled) setLoading(false);
        return;
      }
      try {
        const profile = await api.getProfile();
        if (cancelled) return;
        if (!hasRole(String(profile.role), UserRole.SUPER_ADMIN, UserRole.SALES_EXECUTIVE, UserRole.LEAD_EXECUTIVE)) {
          dropSessionLocally();
        } else {
          setSession({
            user: profile,
            accessToken: stored.accessToken,
            refreshToken: stored.refreshToken,
          });
          setAccessToken(stored.accessToken);
          setUser(profile);
        }
      } catch {
        if (!cancelled) {
          dropSessionLocally();
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [dropSessionLocally]);

  // Instant kick when Super Admin suspends this account (Socket.IO).
  useForceLogoutSocket(accessToken, () => {
    dropSessionLocally();
    navigate('/login', { replace: true });
  });

  // Also clear React auth state if API client wiped tokens (e.g. refresh after suspend).
  useEffect(() => {
    const onCleared = () => {
      setAccessToken(null);
      setUser(null);
    };
    window.addEventListener(AUTH_CLEARED_EVENT, onCleared);
    return () => window.removeEventListener(AUTH_CLEARED_EVENT, onCleared);
  }, []);

  useEffect(() => {
    if (loading) return;
    const isLogin = pathname === '/login';
    const isChangePassword = pathname === '/change-password';

    if (!user && !isLogin) {
      navigate('/login', { replace: true });
      return;
    }
    if (user?.mustChangePassword && !isChangePassword) {
      navigate('/change-password', { replace: true });
      return;
    }
    if (user && !user.mustChangePassword && isChangePassword) {
      navigate(homePathForRole(String(user.role)), { replace: true });
      return;
    }
    if (user && isLogin) {
      navigate(
        user.mustChangePassword ? '/change-password' : homePathForRole(String(user.role)),
        { replace: true },
      );
      return;
    }
    if (user && !isLogin && !isChangePassword && !roleAllowsSuperAdminPath(String(user.role), pathname)) {
      navigate(homePathForRole(String(user.role)), { replace: true });
    }
  }, [user, loading, pathname, navigate]);

  const login = async (email: string, password: string) => {
    const session = await apiLogin(email, password);
    setAccessToken(session.accessToken);
    setUser(session.user);
    navigate(
      session.user.mustChangePassword
        ? '/change-password'
        : homePathForRole(String(session.user.role)),
    );
  };

  const logout = async () => {
    await apiLogout();
    dropSessionLocally();
    navigate('/login');
  };

  const changePassword = async (currentPassword: string, newPassword: string) => {
    await api.changePassword(currentPassword, newPassword);
    const stored = getSession();
    const profile = await api.getProfile();
    if (stored) {
      setSession({
        user: profile,
        accessToken: stored.accessToken,
        refreshToken: stored.refreshToken,
      });
      setAccessToken(stored.accessToken);
    }
    setUser(profile);
    navigate(homePathForRole(String(profile.role)));
  };

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      loading,
      login,
      logout,
      changePassword,
      isSales: isSalesExecutive(user?.role),
      isLeadExec: isLeadExecutive(user?.role),
      isSuperAdmin: isSuperAdmin(user?.role),
      can: (permission) => can(user?.role, permission),
      hasRole: (...roles) => hasRole(user?.role, ...roles),
    }),
    [user, loading],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth required');
  return ctx;
}
