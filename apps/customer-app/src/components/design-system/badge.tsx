import { cn } from '@venue-manager/ui';

interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: 'default' | 'primary' | 'success' | 'warning' | 'soft';
}

export function Badge({ className, variant = 'default', ...props }: BadgeProps) {
  return (
    <span
      className={cn(
        variant === 'default' && 'ds-badge',
        variant === 'primary' && 'ds-badge-primary',
        variant === 'soft' && 'ds-badge-soft',
        variant === 'success' && 'ds-verified',
        variant === 'warning' &&
          'inline-flex items-center bg-tag px-2.5 py-0.5 font-mono text-[10px] font-medium uppercase tracking-wider text-muted-foreground',
        className,
      )}
      {...props}
    />
  );
}
