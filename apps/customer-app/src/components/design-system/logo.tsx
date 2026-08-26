import { Link } from 'react-router-dom';
import { cn } from '@venue-manager/ui';

interface LogoProps {
  className?: string;
  showText?: boolean;
}

export function Logo({ className, showText = true }: LogoProps) {
  if (!showText) {
    return (
      <Link to="/" className={cn('flex items-center', className)} aria-label="Evanto">
        <span className="flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-full border-2 border-gold font-display text-[29px] italic leading-none text-primary">
          E
        </span>
      </Link>
    );
  }
  return (
    <Link to="/" className={cn('flex items-center gap-2.5 text-foreground', className)}>
      <span className="flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-full border-2 border-gold font-display text-[29px] italic leading-none text-primary">
        E
      </span>
      <span className="leading-none">
        <span className="block font-display text-[25px] font-bold tracking-[-0.06em]">Evanto</span>
        <span className="mt-px block font-mono text-[7px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
          Curated events
        </span>
      </span>
    </Link>
  );
}
