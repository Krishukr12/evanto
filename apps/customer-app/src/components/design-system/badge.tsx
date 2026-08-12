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
        variant === 'success' &&
          'inline-flex items-center border border-success/30 bg-success/10 px-2 py-0.5 font-body text-[10px] font-medium uppercase tracking-wider text-success',
        variant === 'warning' &&
          'inline-flex items-center bg-accent px-2.5 py-0.5 font-body text-[10px] font-medium uppercase tracking-wider text-accent-foreground',
        className,
      )}
      {...props}
    />
  );
}
