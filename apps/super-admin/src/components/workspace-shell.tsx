import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { WorkspaceShell, type WorkspaceNavGroup } from '@venue-manager/ui';
import { resolveNotificationHref } from '@venue-manager/utils';
import { api, getSession } from '@/lib/api';
import { fetchVerificationQueue } from '@/lib/business';
import { useNotificationSocket } from '@/hooks/use-notification-socket';
import { NotificationsBell } from '@/components/notifications-bell';
import { AttendanceCheckInControl } from '@/components/attendance-check-in';
import { AttendanceClockProvider } from '@/hooks/use-attendance-clock';
import { workspaceTitleForRole } from '@/lib/nav';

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
  headerLeading?: React.ReactNode;
  children: React.ReactNode;
}

function withPendingVenueBadge(
  groups: WorkspaceNavGroup[],
  pendingCount: number | null,
): WorkspaceNavGroup[] {
  if (pendingCount == null || pendingCount <= 0) return groups;
  return groups.map((group) => ({
    ...group,
    items: group.items.map((item) =>
      item.href === '/venue-approval' ? { ...item, badge: pendingCount } : item,
    ),
  }));
}

export function AppWorkspaceShell(props: AppWorkspaceShellProps) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [unreadCount, setUnreadCount] = useState(0);
  const [pendingVenueCount, setPendingVenueCount] = useState<number | null>(null);
  const accessToken = getSession()?.accessToken;
  const hasVenueApprovalNav = props.navGroups.some((g) =>
    g.items.some((item) => item.href === '/venue-approval'),
  );

  const refreshUnread = useCallback(async () => {
    try {
      const count = await api.getUnreadNotificationCount();
      setUnreadCount(count);
    } catch {
      setUnreadCount(0);
    }
  }, []);

  const refreshPendingVenues = useCallback(async () => {
    if (!hasVenueApprovalNav) {
      setPendingVenueCount(null);
      return;
    }
    try {
      const queue = await fetchVerificationQueue('PENDING_VERIFICATION');
      setPendingVenueCount(queue.length);
    } catch {
      setPendingVenueCount(null);
    }
  }, [hasVenueApprovalNav]);

  useEffect(() => {
    void refreshUnread();
    void refreshPendingVenues();
  }, [pathname, refreshUnread, refreshPendingVenues]);

  useNotificationSocket(accessToken, (payload) => {
    setUnreadCount((c) => c + 1);
    const role = getSession()?.user?.role ? String(getSession()!.user.role) : null;
    const href = resolveNotificationHref(
      'super-admin',
      {
        type: payload.type,
        data: payload.data,
      },
      { role },
    );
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

  const navGroups = useMemo(
    () => withPendingVenueBadge(props.navGroups, pendingVenueCount),
    [props.navGroups, pendingVenueCount],
  );

  const role = getSession()?.user?.role ? String(getSession()!.user.role) : null;
  const isStaff = role === 'SALES_EXECUTIVE' || role === 'LEAD_EXECUTIVE';
  const roleChrome = workspaceTitleForRole(role);
  const shellTitle = props.title || roleChrome.title;
  const shellTagline = props.tagline || roleChrome.tagline;

  useEffect(() => {
    document.title = `${shellTitle} — Evanto`;
  }, [shellTitle]);

  const headerLeading =
    props.headerLeading !== undefined
      ? props.headerLeading
      : isStaff
        ? <AttendanceCheckInControl />
        : undefined;

  const shell = (
    <WorkspaceShell
      {...props}
      title={shellTitle}
      tagline={shellTagline}
      headerLeading={headerLeading}
      navGroups={navGroups}
      pathname={pathname}
      LinkComponent={Link}
      unreadCount={unreadCount}
      notificationsSlot={
        <NotificationsBell unreadCount={unreadCount} onUnreadChange={setUnreadCount} />
      }
    />
  );

  if (!isStaff) return shell;
  return <AttendanceClockProvider>{shell}</AttendanceClockProvider>;
}
