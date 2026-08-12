import { cn } from '../lib/utils';
import { TrendingUp, TrendingDown, Minus } from 'lucide-react';

interface TrendIndicatorProps {
  value: number;
  label?: string;
  className?: string;
}

export function TrendIndicator({ value, label, className }: TrendIndicatorProps) {
  const positive = value > 0;
  const neutral = value === 0;

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium',
        positive && 'bg-success/10 text-success',
        !positive && !neutral && 'bg-destructive/10 text-destructive',
        neutral && 'bg-muted text-muted-foreground',
        className,
      )}
    >
      {positive ? (
        <TrendingUp className="h-3 w-3" />
      ) : neutral ? (
        <Minus className="h-3 w-3" />
      ) : (
        <TrendingDown className="h-3 w-3" />
      )}
      {Math.abs(value).toFixed(1)}%
      {label && <span className="text-muted-foreground font-normal">{label}</span>}
    </span>
  );
}
