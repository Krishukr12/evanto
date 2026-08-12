import { useCallback, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { NotificationDropdown, type NotificationItem } from '@venue-manager/ui';
import { resolveNotificationHref } from '@venue-manager/utils';
import { api, getSession } from '@/lib/api';

type NotificationRow = {
  id: string;
  type: string;
  title: string;
  message: string;
  data?: Record<string, unknown> | null;
  isRead: boolean;
  createdAt: string;
};

interface NotificationsBellProps {
  unreadCount: number;
  onUnreadChange: (count: number) => void;
}

function currentRole() {
  return getSession()?.user?.role ? String(getSession()!.user.role) : null;
}

function toItems(rows: NotificationRow[]): NotificationItem[] {
  const role = currentRole();
  return rows.map((n) => ({
    id: n.id,
    title: n.title,
    message: n.message,
    time: n.createdAt,
    isRead: n.isRead,
    type: n.type,
    data: n.data,
    href: resolveNotificationHref(
      'super-admin',
      { type: n.type, data: n.data },
      { role },
    ),
  }));
}

export function NotificationsBell({ unreadCount, onUnreadChange }: NotificationsBellProps) {
  const navigate = useNavigate();
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(false);

  const loadUnread = useCallback(async () => {
    setLoading(true);
    try {
      const rows = (await api.listNotifications(true)) as NotificationRow[];
      setItems(toItems(rows));
      onUnreadChange(rows.length);
    } catch {
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, [onUnreadChange]);

  const dismiss = async (id: string) => {
    try {
      await api.deleteNotification(id);
    } catch {
      await api.markNotificationRead(id).catch(() => undefined);
    }
    setItems((prev) => prev.filter((n) => n.id !== id));
    onUnreadChange(Math.max(0, unreadCount - 1));
  };

  const onItemClick = async (item: NotificationItem) => {
    const href =
      item.href ||
      resolveNotificationHref(
        'super-admin',
        { type: item.type, data: item.data },
        { role: currentRole() },
      );
    await dismiss(item.id);
    if (href) navigate(href);
  };

  const onClearAll = async () => {
    await api.markAllNotificationsRead();
    setItems([]);
    onUnreadChange(0);
  };

  return (
    <NotificationDropdown
      unreadCount={unreadCount}
      items={items}
      loading={loading}
      onOpenChange={(open) => {
        if (open) void loadUnread();
      }}
      onItemClick={(item) => void onItemClick(item)}
      onClearAll={onClearAll}
    />
  );
}
