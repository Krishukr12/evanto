import * as React from 'react';
import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import { Bell, CheckCheck } from 'lucide-react';
import { cn } from '../lib/utils';
import type { NotificationItem } from './notification-panel';

function formatRelativeTime(value: string | Date): string {
  const date = new Date(value);
  const diffMs = Date.now() - date.getTime();
  const mins = Math.floor(diffMs / 60_000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return date.toLocaleDateString('en-IN', { month: 'short', day: 'numeric' });
}

export interface NotificationDropdownProps {
  unreadCount?: number;
  items: NotificationItem[];
  loading?: boolean;
  onOpenChange?: (open: boolean) => void;
  onItemClick?: (item: NotificationItem) => void;
  onClearAll?: () => void | Promise<void>;
  className?: string;
}

export function NotificationDropdown({
  unreadCount = 0,
  items,
  loading = false,
  onOpenChange,
  onItemClick,
  onClearAll,
  className,
}: NotificationDropdownProps) {
  const [open, setOpen] = React.useState(false);
  const [clearing, setClearing] = React.useState(false);
  const hasItems = items.length > 0;

  const handleOpenChange = (next: boolean) => {
    setOpen(next);
    onOpenChange?.(next);
  };

  const handleClearAll = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!onClearAll || clearing) return;
    setClearing(true);
    try {
      await onClearAll();
    } finally {
      setClearing(false);
    }
  };

  return (
    <DropdownMenu.Root open={open} onOpenChange={handleOpenChange}>
      <DropdownMenu.Trigger asChild>
        <button
          type="button"
          className={cn(
            'relative inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[hsl(var(--ws-surface-muted))] text-[hsl(var(--ws-secondary))] transition hover:bg-[hsl(var(--ws-canvas))] hover:text-[hsl(var(--ws-primary))] data-[state=open]:bg-[hsl(var(--ws-canvas))] data-[state=open]:text-[hsl(var(--ws-primary))]',
            className,
          )}
          aria-label={unreadCount > 0 ? `${unreadCount} unread notifications` : 'Notifications'}
        >
          <Bell className="h-4 w-4" />
          {unreadCount > 0 ? (
            <span className="absolute -right-1.5 -top-1.5 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold leading-none text-white shadow-sm ring-2 ring-white">
              {unreadCount > 99 ? '99+' : unreadCount}
            </span>
          ) : null}
        </button>
      </DropdownMenu.Trigger>

      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="end"
          sideOffset={8}
          className="z-50 w-[min(100vw-1.5rem,22rem)] overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-[0_12px_40px_-12px_rgba(15,23,42,0.28)] outline-none"
        >
          <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-4 py-3">
            <div>
              <p className="text-sm font-semibold text-slate-900">Notifications</p>
              <p className="text-[11px] text-slate-500">
                {unreadCount > 0 ? `${unreadCount} unread` : "You're up to date"}
              </p>
            </div>
            {hasItems && onClearAll ? (
              <button
                type="button"
                onClick={(e) => void handleClearAll(e)}
                disabled={clearing}
                className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 disabled:opacity-50"
              >
                <CheckCheck className="h-3.5 w-3.5" />
                Clear all
              </button>
            ) : null}
          </div>

          <div className="max-h-[22rem] overflow-y-auto">
            {loading ? (
              <div className="space-y-3 px-4 py-4">
                {[0, 1, 2].map((i) => (
                  <div key={i} className="animate-pulse space-y-2">
                    <div className="h-3 w-2/3 rounded bg-slate-100" />
                    <div className="h-2.5 w-full rounded bg-slate-50" />
                  </div>
                ))}
              </div>
            ) : items.length === 0 ? (
              <div className="px-4 py-10 text-center">
                <div className="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-slate-50 text-slate-400">
                  <Bell className="h-4 w-4" />
                </div>
                <p className="text-sm font-medium text-slate-800">No new notifications</p>
                <p className="mt-1 text-xs text-slate-500">Unread updates will show here.</p>
              </div>
            ) : (
              <ul className="divide-y divide-slate-100 py-1">
                {items.map((n) => (
                  <li key={n.id}>
                    <DropdownMenu.Item
                      className="flex cursor-pointer gap-3 bg-emerald-50/40 px-4 py-3 outline-none transition data-[highlighted]:bg-slate-50"
                      onSelect={(e) => {
                        e.preventDefault();
                        handleOpenChange(false);
                        onItemClick?.(n);
                      }}
                    >
                      <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-emerald-500" aria-hidden />
                      <span className="min-w-0 flex-1">
                        <span className="flex items-start justify-between gap-2">
                          <span className="text-[13px] font-semibold leading-snug text-slate-900">
                            {n.title}
                          </span>
                          <time className="shrink-0 text-[10px] tabular-nums text-slate-400">
                            {formatRelativeTime(n.time)}
                          </time>
                        </span>
                        <span className="mt-0.5 block text-xs leading-relaxed text-slate-500 line-clamp-2">
                          {n.message}
                        </span>
                      </span>
                    </DropdownMenu.Item>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
