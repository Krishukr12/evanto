import * as React from 'react';
import { cn } from '@venue-manager/ui';

type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'link';
type ButtonSize = 'sm' | 'md' | 'lg' | 'icon' | 'icon-sm';

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    'border border-primary bg-primary text-primary-foreground hover:bg-primary-hover hover:border-primary-hover',
  secondary: 'border border-border bg-surface text-foreground hover:bg-muted',
  outline: 'border border-foreground bg-transparent text-foreground hover:bg-foreground hover:text-background',
  ghost: 'text-foreground hover:bg-surface',
  link: 'text-primary underline-offset-4 hover:underline',
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: 'h-9 px-4 text-[11px] uppercase tracking-wider',
  md: 'h-11 px-6 text-[12px] uppercase tracking-wider',
  lg: 'h-12 px-8 text-[12px] uppercase tracking-wider',
  icon: 'h-10 w-10',
  'icon-sm': 'h-9 w-9',
};

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = 'primary', size = 'md', ...props }, ref) => (
    <button
      ref={ref}
      className={cn(
        'inline-flex items-center justify-center gap-2 whitespace-nowrap font-medium transition-all duration-normal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-4',
        variantClasses[variant],
        sizeClasses[size],
        className,
      )}
      {...props}
    />
  ),
);
Button.displayName = 'Button';
