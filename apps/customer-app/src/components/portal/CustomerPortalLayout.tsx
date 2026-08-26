import { Link, Navigate, Outlet, useLocation } from 'react-router-dom';
import { CalendarDays, LayoutDashboard, LogOut, User } from 'lucide-react';
import toast from 'react-hot-toast';
import { cn } from '@venue-manager/ui';
import { useAuth } from '@/lib/auth';
import { getSession } from '@/lib/api';
import { useNotificationSocket } from '@/hooks/use-notification-socket';
import { Logo } from '@/components/design-system';

const NAV = [
  { label: 'Overview', href: '/app', icon: LayoutDashboard, exact: true },
  { label: 'My Events', href: '/app/events', icon: CalendarDays },
  { label: 'Profile', href: '/app/profile', icon: User },
];

export function CustomerPortalLayout() {
  const { user, isLoading, logout } = useAuth();
  const { pathname } = useLocation();
  const accessToken = getSession()?.accessToken;

  useNotificationSocket(accessToken, (payload) => {
    toast(payload.title || 'New notification', { duration: 4000 });
  });

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background text-sm text-muted-foreground">
        Checking session…
      </div>
    );
  }

  if (!user) {
    return <Navigate to={`/login?redirect=${encodeURIComponent(pathname)}`} replace />;
  }

  const initials = `${user.firstName?.[0] || ''}${user.lastName?.[0] || ''}`.toUpperCase() || 'VM';

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-40 h-[76px] border-b border-border bg-[rgba(255,253,248,0.94)] backdrop-blur-[14px]">
        <div className="mx-auto flex h-full max-w-content items-center justify-between gap-4 px-5 sm:px-8">
          <div className="flex items-center gap-10">
            <Logo />
            <nav className="hidden items-center gap-7 sm:flex">
              {NAV.map((item) => {
                const active = item.exact
                  ? pathname === item.href
                  : pathname === item.href || pathname.startsWith(`${item.href}/`);
                return (
                  <Link
                    key={item.href}
                    to={item.href}
                    className={cn(
                      'relative inline-flex items-center gap-1.5 py-6 text-sm transition-colors duration-normal',
                      active
                        ? 'text-foreground after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:bg-primary'
                        : 'text-muted-foreground hover:text-foreground',
                    )}
                  >
                    <item.icon className="h-3.5 w-3.5" strokeWidth={1.75} />
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          </div>
          <div className="flex items-center gap-3">
            <div className="hidden text-right sm:block">
              <p className="text-sm font-medium text-foreground">
                {user.firstName} {user.lastName}
              </p>
              <p className="font-mono text-[11px] text-muted-foreground">{user.email}</p>
            </div>
            <div className="flex h-9 w-9 items-center justify-center rounded-full border-2 border-gold font-display text-sm italic text-primary">
              {initials}
            </div>
            <button
              type="button"
              onClick={() => void logout()}
              className="inline-flex h-9 items-center gap-1.5 border border-border px-3 text-[12px] text-muted-foreground transition-colors duration-normal hover:border-primary hover:text-foreground"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Sign out</span>
            </button>
          </div>
        </div>
        <nav className="flex gap-1 overflow-x-auto border-t border-border bg-card px-4 py-2 sm:hidden">
          {NAV.map((item) => {
            const active = item.exact
              ? pathname === item.href
              : pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                to={item.href}
                className={cn(
                  'whitespace-nowrap px-3 py-1.5 text-xs transition-colors',
                  active ? 'border-b-2 border-primary text-foreground' : 'text-muted-foreground',
                )}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>
      </header>

      <main className="mx-auto max-w-content px-5 py-8 sm:px-8 md:py-10">
        <Outlet />
      </main>
    </div>
  );
}
