import { cn } from '../lib/utils';

interface LogoProps {
  className?: string;
  showText?: boolean;
  size?: 'sm' | 'md' | 'lg';
  variant?: 'default' | 'light';
}

const sizes = {
  sm: { icon: 'h-8 w-8 text-xs', text: 'text-base' },
  md: { icon: 'h-10 w-10 text-sm', text: 'text-xl' },
  lg: { icon: 'h-12 w-12 text-base', text: 'text-2xl' },
};

export function Logo({ className, showText = true, size = 'md', variant = 'default' }: LogoProps) {
  const s = sizes[size];

  return (
    <div className={cn('flex items-center gap-2.5', className)}>
      <div
        className={cn(
          'relative flex items-center justify-center rounded-2xl font-bold shadow-glow',
          s.icon,
          variant === 'light'
            ? 'bg-white/10 text-white ring-1 ring-white/20'
            : 'bg-gradient-to-br from-[hsl(var(--primary))] to-[hsl(262_55%_32%)] text-white',
        )}
      >
        <span className="relative z-10">E</span>
        <div className="absolute inset-0 rounded-2xl bg-gradient-to-t from-black/20 to-transparent" />
      </div>
      {showText && (
        <span className={cn('font-bold tracking-tight', s.text, variant === 'light' && 'text-white')}>
          Evanto
        </span>
      )}
    </div>
  );
}
