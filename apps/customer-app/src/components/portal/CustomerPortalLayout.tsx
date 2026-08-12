import { Link, Navigate, Outlet, useLocation } from 'react-router-dom';
import { CalendarDays, LayoutDashboard, LogOut, User } from 'lucide-react';
import toast from 'react-hot-toast';
import { cn } from '@venue-manager/ui';
import { useAuth } from '@/lib/auth';
import { getSession } from '@/lib/api';
import { useNotificationSocket } from '@/hooks/use-notification-socket';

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
      <header className="sticky top-0 z-40 border-b border-border bg-background/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex items-center gap-8">
            <Link to="/" className="flex items-baseline gap-2">
              <span className="font-display text-xl tracking-tight text-foreground">Evanto</span>
              <span className="hidden text-[10px] font-medium uppercase tracking-[0.2em] text-primary sm:inline">
                My Space
              </span>
            </Link>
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
                      'relative inline-flex items-center gap-1.5 py-5 text-[12px] font-medium uppercase tracking-[0.12em] transition-colors duration-normal',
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
              <p className="text-[11px] text-muted-foreground">{user.email}</p>
            </div>
            <div className="flex h-9 w-9 items-center justify-center rounded-full border border-primary/30 bg-primary/10 font-display text-xs text-primary">
              {initials}
            </div>
            <button
              type="button"
              onClick={() => void logout()}
              className="inline-flex h-9 items-center gap-1.5 border border-border px-3 text-[11px] font-medium uppercase tracking-wider text-muted-foreground transition-colors duration-normal hover:border-foreground hover:text-foreground"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Sign out</span>
            </button>
          </div>
        </div>
        <nav className="flex gap-1 overflow-x-auto border-t border-border px-4 py-2 sm:hidden">
          {NAV.map((item) => {
            const active = item.exact
              ? pathname === item.href
              : pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                to={item.href}
                className={cn(
                  'whitespace-nowrap px-3 py-1.5 text-xs font-medium uppercase tracking-wider transition-colors',
                  active
                    ? 'border-b-2 border-primary text-foreground'
                    : 'text-muted-foreground',
                )}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 md:py-10">
        <Outlet />
      </main>
    </div>
  );
}
