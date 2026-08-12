import { cn } from '../lib/utils';
import { Card, CardContent } from './card';

interface StatCardProps {
  label: string;
  value: string;
  change?: string;
  changeType?: 'positive' | 'negative' | 'neutral';
  icon: React.ReactNode;
  className?: string;
}

export function StatCard({ label, value, change, changeType = 'neutral', icon, className }: StatCardProps) {
  return (
    <Card className={cn('card-luxe border-border/50 overflow-hidden', className)}>
      <CardContent className="p-6">
        <div className="flex items-start justify-between">
          <div className="space-y-3">
            <p className="text-sm font-medium text-muted-foreground">{label}</p>
            <p className="text-3xl font-bold tracking-tight">{value}</p>
            {change && (
              <p
                className={cn('text-xs font-medium', {
                  'text-success': changeType === 'positive',
                  'text-destructive': changeType === 'negative',
                  'text-muted-foreground': changeType === 'neutral',
                })}
              >
                {change}
              </p>
            )}
          </div>
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-[hsl(var(--brand-accent)/0.15)] to-[hsl(var(--primary)/0.1)] text-[hsl(var(--brand-accent))]">
            {icon}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
