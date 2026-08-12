import { cn } from '../lib/utils';

interface DashboardHeaderProps {
  title: string;
  subtitle?: string;
  date?: string;
  health?: { label: string; status: 'operational' | 'degraded' | 'down' };
  actions?: React.ReactNode;
  attention?: React.ReactNode;
  className?: string;
}

export function DashboardHeader({
  title,
  subtitle,
  date,
  health,
  actions,
  attention,
  className,
}: DashboardHeaderProps) {
  const formattedDate = date
    ? new Date(date).toLocaleDateString('en-IN', {
        weekday: 'long',
        month: 'long',
        day: 'numeric',
        year: 'numeric',
      })
    : new Date().toLocaleDateString('en-IN', {
        weekday: 'long',
        month: 'long',
        day: 'numeric',
        year: 'numeric',
      });

  return (
    <div className={cn('mb-6 space-y-4 sm:mb-8 sm:space-y-6', className)}>
      {attention}
      <div className="flex flex-col gap-3 sm:gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0 space-y-1 sm:space-y-2">
          <p className="hidden text-sm font-medium text-muted-foreground sm:block">{formattedDate}</p>
          <p className="text-xs font-medium text-muted-foreground sm:hidden">
            {new Date().toLocaleDateString('en-IN', { weekday: 'short', month: 'short', day: 'numeric' })}
          </p>
          <h1 className="text-h1 sm:text-display text-foreground">{title}</h1>
          {subtitle && <p className="max-w-2xl text-body text-muted-foreground sm:text-body-lg">{subtitle}</p>}
          {health && (
            <div className="inline-flex items-center gap-2 rounded-full border border-border/60 bg-card px-3 py-1 text-xs font-medium">
              <span
                className={cn('h-2 w-2 rounded-full', {
                  'bg-success animate-pulse': health.status === 'operational',
                  'bg-warning': health.status === 'degraded',
                  'bg-destructive': health.status === 'down',
                })}
              />
              {health.label}
            </div>
          )}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
    </div>
  );
}
