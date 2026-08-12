import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { WorkspaceShell, type WorkspaceNavGroup } from '@venue-manager/ui';
import { resolveNotificationHref } from '@venue-manager/utils';
import { api, getSession } from '@/lib/api';
import { useEntitlementsOptional } from '@/lib/entitlement-context';
import { useNotificationSocket } from '@/hooks/use-notification-socket';
import { VenueSwitcher } from '@/components/venue-switcher';
import { GlobalSearchDialog } from '@/components/global-search';
import { NotificationsBell } from '@/components/notifications-bell';

interface AppWorkspaceShellProps {
  title?: string;
  tagline?: string;
  brandIcon?: React.ReactNode;
  navGroups: WorkspaceNavGroup[];
  userName: string;
  userEmail: string;
  userInitials: string;
  searchPlaceholder?: string;
  onLogout?: () => void | Promise<void>;
  children: React.ReactNode;
}

export function AppWorkspaceShell(props: AppWorkspaceShellProps) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const entitlements = useEntitlementsOptional();
  const navGroups = useMemo(
    () => (entitlements ? entitlements.applyNavLocks(props.navGroups) : props.navGroups),
    [entitlements, props.navGroups],
  );
  const [unreadCount, setUnreadCount] = useState(0);
  const [searchOpen, setSearchOpen] = useState(false);
  const accessToken = getSession()?.accessToken;

  const refreshUnread = useCallback(async () => {
    try {
      const count = await api.getUnreadNotificationCount();
      setUnreadCount(count);
    } catch {
      setUnreadCount(0);
    }
  }, []);

  useEffect(() => {
    void refreshUnread();
  }, [pathname, refreshUnread]);

  useNotificationSocket(accessToken, (payload) => {
    setUnreadCount((c) => c + 1);
    const href = resolveNotificationHref('venue-manager', {
      type: payload.type,
      data: payload.data,
    });
    toast(
      (t) => (
        <button
          type="button"
          className="text-left"
          onClick={() => {
            toast.dismiss(t.id);
            if (payload.id) {
              void api
                .deleteNotification(payload.id)
                .catch(() => api.markNotificationRead(payload.id).catch(() => undefined));
              setUnreadCount((c) => Math.max(0, c - 1));
            }
            if (href) navigate(href);
          }}
        >
          <p className="text-sm font-semibold">{payload.title || 'New notification'}</p>
          {payload.message ? (
            <p className="mt-0.5 text-xs opacity-80 line-clamp-2">{payload.message}</p>
          ) : null}
        </button>
      ),
      { duration: 5500 },
    );
  });

  return (
    <>
      <WorkspaceShell
        {...props}
        navGroups={navGroups}
        pathname={pathname}
        LinkComponent={Link}
        unreadCount={unreadCount}
        notificationsSlot={
          <NotificationsBell unreadCount={unreadCount} onUnreadChange={setUnreadCount} />
        }
        headerLeading={<VenueSwitcher />}
        searchPlaceholder={props.searchPlaceholder || 'Search bookings, venues, leads…'}
        onSearchOpen={() => setSearchOpen(true)}
      />
      <GlobalSearchDialog open={searchOpen} onClose={() => setSearchOpen(false)} />
    </>
  );
}
