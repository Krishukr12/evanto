import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { can, hasRole, isVenueStaff, type Permission } from '@venue-manager/utils';
import { UserRole } from '@venue-manager/types';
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
  can: (permission: Permission) => boolean;
  hasRole: (...roles: Array<UserRole | string>) => boolean;
  isOwner: boolean;
  isVendor: boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();
  const pathname = useLocation().pathname;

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
        if (!isVenueStaff(String(profile.role))) {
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
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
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
      navigate('/', { replace: true });
      return;
    }
    if (user && isLogin) {
      navigate(user.mustChangePassword ? '/change-password' : '/', { replace: true });
    }
  }, [user, loading, pathname, navigate]);

  const login = async (email: string, password: string) => {
    const session = await apiLogin(email, password);
    setUser(session.user);
    navigate(session.user.mustChangePassword ? '/change-password' : '/');
  };

  const logout = async () => {
    await apiLogout();
    setUser(null);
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
    }
    setUser(profile);
    navigate('/');
  };

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      loading,
      login,
      logout,
      changePassword,
      can: (permission) => can(user?.role, permission),
      hasRole: (...roles) => hasRole(user?.role, ...roles),
      isOwner: hasRole(user?.role, UserRole.VENUE_OWNER),
      isVendor: hasRole(user?.role, UserRole.VENDOR),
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
