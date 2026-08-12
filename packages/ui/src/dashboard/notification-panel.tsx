import { cn } from '../lib/utils';

export interface NotificationItem {
  id: string;
  title: string;
  message: string;
  time: string | Date;
  isRead?: boolean;
  type?: string | null;
  data?: Record<string, unknown> | null;
  /** When set, item navigates on click. */
  href?: string | null;
}

interface NotificationPanelProps {
  items: NotificationItem[];
  className?: string;
  /** Applied to the scrollable list (e.g. `max-h-none` on the full page). */
  listClassName?: string;
  onItemClick?: (item: NotificationItem) => void;
  /** Optional section title. Omit on pages that already have a heading. */
  title?: string;
}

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
  return date.toLocaleString('en-IN', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function NotificationPanel({
  items,
  className,
  listClassName,
  onItemClick,
  title,
}: NotificationPanelProps) {
  return (
    <div
      className={cn(
        'overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)]',
        className,
      )}
    >
      {title ? (
        <div className="border-b border-slate-100 px-5 py-3.5">
          <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
        </div>
      ) : null}

      {items.length === 0 ? (
        <div className="px-5 py-14 text-center">
          <p className="text-sm font-medium text-slate-800">You&apos;re all caught up</p>
          <p className="mt-1 text-xs text-slate-500">New updates will show up here.</p>
        </div>
      ) : (
        <ul
          className={cn(
            'max-h-[min(36rem,70vh)] divide-y divide-slate-100 overflow-y-auto',
            listClassName,
          )}
        >
          {items.map((n) => {
            const clickable = Boolean(onItemClick);
            return (
              <li key={n.id}>
                <button
                  type="button"
                  onClick={() => onItemClick?.(n)}
                  disabled={!clickable}
                  className={cn(
                    'group relative flex w-full gap-3 px-4 py-3.5 text-left transition-colors sm:px-5',
                    !n.isRead && 'bg-emerald-50/40',
                    clickable && 'hover:bg-slate-50',
                    !clickable && 'cursor-default',
                  )}
                >
                  <span
                    className={cn(
                      'mt-1.5 h-2 w-2 shrink-0 rounded-full',
                      n.isRead ? 'bg-transparent' : 'bg-emerald-500',
                    )}
                    aria-hidden
                  />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-start justify-between gap-3">
                      <span
                        className={cn(
                          'text-sm leading-snug text-slate-900',
                          n.isRead ? 'font-medium' : 'font-semibold',
                        )}
                      >
                        {n.title}
                      </span>
                      <time
                        dateTime={new Date(n.time).toISOString()}
                        className="shrink-0 pt-0.5 text-[11px] tabular-nums text-slate-400"
                        title={new Date(n.time).toLocaleString('en-IN')}
                      >
                        {formatRelativeTime(n.time)}
                      </time>
                    </span>
                    <span className="mt-1 block text-xs leading-relaxed text-slate-500 line-clamp-2">
                      {n.message}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
