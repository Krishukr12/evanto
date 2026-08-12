import { cn } from '../lib/utils';

interface BadgeProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: 'default' | 'secondary' | 'destructive' | 'outline' | 'success' | 'warning' | 'gold';
}

function Badge({ className, variant = 'default', ...props }: BadgeProps) {
  return (
    <div
      className={cn(
        'inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide transition-colors',
        {
          'border-transparent bg-primary/90 text-primary-foreground shadow-sm': variant === 'default',
          'border-transparent bg-secondary text-secondary-foreground': variant === 'secondary',
          'border-transparent bg-destructive text-destructive-foreground': variant === 'destructive',
          'border-border/60 bg-background text-foreground': variant === 'outline',
          'border-transparent bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300':
            variant === 'success',
          'border-transparent bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300':
            variant === 'warning',
          'border-transparent bg-gradient-to-r from-[hsl(38_72%_42%)] to-[hsl(38_85%_55%)] text-white shadow-sm':
            variant === 'gold',
        },
        className,
      )}
      {...props}
    />
  );
}

export { Badge };
