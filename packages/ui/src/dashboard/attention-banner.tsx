import { cn } from '../lib/utils';

interface AttentionBannerProps {
  title: string;
  description?: string;
  count?: number;
  action?: React.ReactNode;
  className?: string;
}

export function AttentionBanner({ title, description, count, action, className }: AttentionBannerProps) {
  return (
    <div
      className={cn(
        'flex flex-col gap-3 rounded-xl border border-[hsl(var(--brand-accent)/0.2)] bg-gradient-to-r from-[hsl(var(--brand-accent)/0.08)] to-transparent px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:rounded-2xl sm:px-5 sm:py-4',
        className,
      )}
    >
      <div>
        <div className="flex items-center gap-2">
          <p className="text-sm font-semibold">{title}</p>
          {count !== undefined && count > 0 && (
            <span className="rounded-full bg-[hsl(var(--brand-accent))] px-2 py-0.5 text-[10px] font-bold text-white">
              {count}
            </span>
          )}
        </div>
        {description && <p className="mt-0.5 text-sm text-muted-foreground">{description}</p>}
      </div>
      {action}
    </div>
  );
}
