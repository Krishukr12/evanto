import { Link } from 'react-router-dom';
import { cn } from '@venue-manager/ui';

interface LogoProps {
  className?: string;
  showText?: boolean;
}

/** Serif wordmark — use in places that still import Logo */
export function Logo({ className, showText = true }: LogoProps) {
  if (!showText) {
    return (
      <Link to="/" className={cn('font-display text-xl text-primary', className)}>
        E
      </Link>
    );
  }
  return (
    <Link to="/" className={cn('font-display text-xl tracking-tight text-foreground', className)}>
      Evanto
    </Link>
  );
}
