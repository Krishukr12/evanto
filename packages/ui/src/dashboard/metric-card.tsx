import { cn } from '../lib/utils';
import { TrendIndicator } from './trend-indicator';

interface MetricCardProps {
  label: string;
  value: string;
  hint?: string;
  trend?: number;
  trendLabel?: string;
  icon?: React.ReactNode;
  emphasis?: boolean;
  className?: string;
}

export function MetricCard({
  label,
  value,
  hint,
  trend,
  trendLabel,
  icon,
  emphasis,
  className,
}: MetricCardProps) {
  return (
    <div
      className={cn(
        'group relative min-w-0 overflow-hidden rounded-xl border border-border/50 bg-card p-4 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md sm:p-5',
        emphasis && 'border-[hsl(var(--brand-accent)/0.25)] bg-gradient-to-br from-card to-[hsl(var(--brand-accent)/0.04)]',
        className,
      )}
    >
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0 space-y-2">
          <p className="text-label text-muted-foreground">{label}</p>
          <p className="truncate text-2xl font-semibold leading-none sm:text-h1">{value}</p>
          <div className="flex flex-wrap items-center gap-2 pt-1">
            {trend !== undefined && <TrendIndicator value={trend} label={trendLabel} />}
            {hint && !trend && <p className="text-xs text-muted-foreground">{hint}</p>}
          </div>
        </div>
        {icon && (
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[hsl(var(--brand-accent)/0.1)] text-[hsl(var(--brand-accent))]">
            {icon}
          </div>
        )}
      </div>
    </div>
  );
}
