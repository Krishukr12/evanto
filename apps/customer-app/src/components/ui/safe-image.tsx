import { useEffect, useState } from 'react';
import { cn } from '@venue-manager/ui';

interface SafeImageProps {
  src?: string | null;
  alt: string;
  fallbackIndex?: number;
  className?: string;
  sizes?: string;
  fill?: boolean;
  width?: number;
  height?: number;
}

export function SafeImage({
  src,
  alt,
  className,
  fill = true,
  width,
  height,
}: SafeImageProps) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (!src || failed) {
    return (
      <div
        className={cn(
          'flex items-center justify-center bg-surface',
          fill && 'absolute inset-0',
          className,
        )}
      >
        <span className="text-4xl font-bold text-primary/30">{alt.charAt(0)}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      width={!fill ? width : undefined}
      height={!fill ? height : undefined}
      className={cn(fill && 'absolute inset-0 h-full w-full object-cover', className)}
      onError={() => setFailed(true)}
    />
  );
}
