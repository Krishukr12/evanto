import { cn } from '../lib/utils';
import { StatusBadge } from './status-badge';

export interface TimelineItem {
  id: string;
  title: string;
  description?: string;
  status?: string;
  time: string | Date;
}

interface TimelineProps {
  items: TimelineItem[];
  className?: string;
}

export function Timeline({ items, className }: TimelineProps) {
  return (
    <div className={cn('space-y-0', className)}>
      {items.map((item, i) => (
        <div key={item.id} className="relative flex gap-4 pb-6 last:pb-0">
          {i < items.length - 1 && (
            <span className="absolute left-[7px] top-4 h-full w-px bg-border" />
          )}
          <span className="relative z-10 mt-1.5 h-3.5 w-3.5 shrink-0 rounded-full border-2 border-[hsl(var(--brand-accent))] bg-card" />
          <div className="min-w-0 flex-1 pt-0.5">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-sm font-medium">{item.title}</p>
              {item.status && <StatusBadge status={item.status} />}
            </div>
            {item.description && <p className="mt-0.5 text-xs text-muted-foreground">{item.description}</p>}
            <time className="mt-1 block text-[11px] text-muted-foreground">
              {new Date(item.time).toLocaleDateString('en-IN', { month: 'short', day: 'numeric', year: 'numeric' })}
            </time>
          </div>
        </div>
      ))}
    </div>
  );
}
