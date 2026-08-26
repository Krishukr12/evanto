import * as React from 'react';
import { cn } from '@venue-manager/ui';

type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'link';
type ButtonSize = 'sm' | 'md' | 'lg' | 'icon' | 'icon-sm';

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    'border border-primary bg-primary text-primary-foreground hover:bg-primary-hover hover:border-primary-hover hover:-translate-y-0.5',
  secondary: 'border border-border bg-card text-foreground hover:border-primary',
  outline:
    'border border-primary bg-transparent text-primary hover:bg-primary hover:text-primary-foreground',
  ghost: 'text-foreground hover:text-primary',
  link: 'text-primary underline-offset-4 hover:underline',
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: 'h-9 px-4 text-xs font-semibold',
  md: 'h-11 px-5 text-[13px] font-semibold',
  lg: 'h-12 px-6 text-[13px] font-semibold',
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
        'inline-flex items-center justify-center gap-2 whitespace-nowrap transition-all duration-normal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-4',
        variantClasses[variant],
        sizeClasses[size],
        className,
      )}
      {...props}
    />
  ),
);
Button.displayName = 'Button';
