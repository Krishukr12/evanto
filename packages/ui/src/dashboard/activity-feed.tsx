import { cn } from '../lib/utils';
import { Avatar, AvatarFallback } from '../components/avatar';

export interface ActivityItem {
  id: string;
  title: string;
  description?: string;
  time: string | Date;
  meta?: string;
  initials?: string;
}

interface ActivityFeedProps {
  items: ActivityItem[];
  emptyTitle?: string;
  emptyDescription?: string;
  className?: string;
}

export function ActivityFeed({
  items,
  emptyTitle = 'Nothing here yet',
  emptyDescription = 'Activity will appear as your platform grows.',
  className,
}: ActivityFeedProps) {
  if (items.length === 0) {
    return (
      <div className={cn('rounded-2xl border border-dashed border-border/60 bg-muted/20 px-6 py-12 text-center', className)}>
        <p className="font-medium">{emptyTitle}</p>
        <p className="mt-1 text-sm text-muted-foreground">{emptyDescription}</p>
      </div>
    );
  }

  return (
    <div className={cn('divide-y divide-border/50 rounded-2xl border border-border/40 bg-card', className)}>
      {items.map((item) => (
        <div key={item.id} className="flex gap-3 px-4 py-3.5 transition-colors hover:bg-muted/30">
          <Avatar className="h-9 w-9 shrink-0">
            <AvatarFallback className="text-xs bg-[hsl(var(--brand-accent)/0.12)] text-[hsl(var(--brand-accent))]">
              {item.initials || item.title.slice(0, 2).toUpperCase()}
            </AvatarFallback>
          </Avatar>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium leading-snug">{item.title}</p>
            {item.description && <p className="mt-0.5 text-xs text-muted-foreground line-clamp-2">{item.description}</p>}
            <div className="mt-1 flex items-center gap-2 text-[11px] text-muted-foreground">
              <time>{formatRelative(item.time)}</time>
              {item.meta && <span>· {item.meta}</span>}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

function formatRelative(time: string | Date) {
  const d = typeof time === 'string' ? new Date(time) : time;
  const diff = Date.now() - d.getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return d.toLocaleDateString('en-IN', { month: 'short', day: 'numeric' });
}
