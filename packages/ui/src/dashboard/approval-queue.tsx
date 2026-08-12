import { cn } from '../lib/utils';
import { Button } from '../components/button';
import { StatusBadge } from './status-badge';

export interface ApprovalItem {
  id: string;
  title: string;
  subtitle?: string;
  status: string;
  meta?: string;
  href?: string;
  onApprove?: () => void;
  onReject?: () => void;
}

interface ApprovalQueueProps {
  items: ApprovalItem[];
  viewAllHref?: string;
  className?: string;
}

export function ApprovalQueue({ items, viewAllHref, className }: ApprovalQueueProps) {
  return (
    <div className={cn('rounded-2xl border border-border/40 bg-card', className)}>
      <div className="flex items-center justify-between border-b border-border/50 px-5 py-4">
        <div>
          <h3 className="text-sm font-semibold">Needs your attention</h3>
          <p className="text-xs text-muted-foreground">{items.length} waiting</p>
        </div>
        {viewAllHref && (
          <a href={viewAllHref} className="text-xs font-medium text-[hsl(var(--brand-accent))] hover:underline">
            View all
          </a>
        )}
      </div>
      {items.length === 0 ? (
        <div className="px-5 py-10 text-center text-sm text-muted-foreground">Queue is clear — great work.</div>
      ) : (
        <div className="divide-y divide-border/40">
          {items.map((item) => (
            <div key={item.id} className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <p className="truncate font-medium">{item.title}</p>
                  <StatusBadge status={item.status} />
                </div>
                {item.subtitle && <p className="mt-0.5 truncate text-xs text-muted-foreground">{item.subtitle}</p>}
                {item.meta && <p className="mt-1 text-[11px] text-muted-foreground">{item.meta}</p>}
              </div>
              <div className="flex shrink-0 gap-2">
                {item.href && (
                  <a href={item.href}>
                    <Button size="sm">Review</Button>
                  </a>
                )}
                {item.onApprove && <Button size="sm" onClick={item.onApprove}>Approve</Button>}
                {item.onReject && <Button size="sm" variant="outline" onClick={item.onReject}>Reject</Button>}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
