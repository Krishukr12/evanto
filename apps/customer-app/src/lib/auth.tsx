import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  can,
  hasRole,
  isCustomer,
  isPlatformStaff,
  isVenueStaff,
  type Permission,
} from '@venue-manager/utils';
import { UserRole } from '@venue-manager/types';
import { ApiError, api, getSession, setSession, clearSession, type AuthUser } from '@/lib/api';
import { buildDashboardHandoffUrl } from '@/lib/dashboard-url';

interface AuthTokens {
  accessToken: string;
  refreshToken: string;
}

interface LoginResult {
  user: AuthUser;
  accessToken: string;
  refreshToken: string;
}

interface AuthContextValue {
  user: AuthUser | null;
  isLoading: boolean;
  login: (email: string, password: string, redirectTo?: string) => Promise<void>;
  register: (payload: {
    email: string;
    password: string;
    firstName: string;
    lastName: string;
    phone: string;
  }) => Promise<void>;
  loginWithPhone: (phone: string, otp: string, redirectTo?: string) => Promise<LoginResult>;
  redirectToDashboard: (user: AuthUser, tokens: AuthTokens, path?: string) => void;
  logout: () => Promise<void>;
  can: (permission: Permission) => boolean;
  hasRole: (...roles: Array<UserRole | string>) => boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const VENUE_MANAGER_URL = import.meta.env.VITE_VENUE_MANAGER_URL || 'http://localhost:3001';
const SUPER_ADMIN_URL = import.meta.env.VITE_SUPER_ADMIN_URL || 'http://localhost:3002';

function portalHint(role: string): string | null {
  if (isVenueStaff(role)) {
    return `This account belongs in Evanto. Open ${VENUE_MANAGER_URL}`;
  }
  if (isPlatformStaff(role)) {
    return `This account belongs in Super Admin. Open ${SUPER_ADMIN_URL}`;
  }
  return null;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const stored = getSession();
      if (!stored) {
        if (!cancelled) setIsLoading(false);
        return;
      }
      try {
        const profile = await api.getProfile();
        if (cancelled) return;
        if (!isCustomer(String(profile.role))) {
          clearSession();
          setUser(null);
        } else {
          setSession({
            user: profile,
            accessToken: stored.accessToken,
            refreshToken: stored.refreshToken,
          });
          setUser(profile);
        }
      } catch {
        if (!cancelled) {
          clearSession();
          setUser(null);
        }
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const redirectToDashboard = useCallback(
    (nextUser: AuthUser, tokens: AuthTokens, path = '/events') => {
      setSession({ user: nextUser, ...tokens });
      setUser(nextUser);
      navigate(buildDashboardHandoffUrl(path, nextUser, tokens));
    },
    [navigate],
  );

  const login = useCallback(
    async (email: string, password: string, redirectTo = '/events') => {
      const result = await api.login(email, password);
      const hint = portalHint(String(result.user.role));
      if (hint) {
        clearSession();
        throw new ApiError(hint, 403);
      }
      redirectToDashboard(
        result.user,
        {
          accessToken: result.accessToken,
          refreshToken: result.refreshToken,
        },
        redirectTo,
      );
    },
    [redirectToDashboard],
  );

  const register = useCallback(
    async (payload: {
      email: string;
      password: string;
      firstName: string;
      lastName: string;
      phone: string;
    }) => {
      const result = await api.register(payload);
      redirectToDashboard(result.user, {
        accessToken: result.accessToken,
        refreshToken: result.refreshToken,
      });
    },
    [redirectToDashboard],
  );

  const loginWithPhone = useCallback(
    async (phone: string, otp: string, redirectTo = '/events') => {
      const digits = phone.replace(/\D/g, '').slice(-10);
      const result = await api.verifyOtp(digits, otp);
      const hint = portalHint(String(result.user.role));
      if (hint) {
        clearSession();
        throw new ApiError(hint, 403);
      }
      redirectToDashboard(
        result.user,
        { accessToken: result.accessToken, refreshToken: result.refreshToken },
        redirectTo,
      );
      return result;
    },
    [redirectToDashboard],
  );

  const logout = useCallback(async () => {
    await api.logout();
    setUser(null);
    navigate('/');
  }, [navigate]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isLoading,
      login,
      register,
      loginWithPhone,
      redirectToDashboard,
      logout,
      can: (permission) => can(user?.role, permission),
      hasRole: (...roles) => hasRole(user?.role, ...roles),
    }),
    [user, isLoading, login, register, loginWithPhone, redirectToDashboard, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be within AuthProvider');
  return ctx;
}

export { ApiError };
