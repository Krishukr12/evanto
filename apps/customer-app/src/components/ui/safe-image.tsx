import { useState } from 'react';
import { getVenueImageUrl, getPicsumImageUrl } from '@venue-manager/utils';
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
  fallbackIndex = 0,
  className,
  fill = true,
  width,
  height,
}: SafeImageProps) {
  const fallback = getVenueImageUrl(fallbackIndex);
  const picsumFallback = getPicsumImageUrl(`${alt}-${fallbackIndex}`, width || 1200, height || 800);
  const [currentSrc, setCurrentSrc] = useState(src || fallback);
  const [fallbackStage, setFallbackStage] = useState(0);

  if (fallbackStage >= 2 || !currentSrc) {
    return (
      <div className={cn('flex items-center justify-center bg-surface', fill && 'absolute inset-0', className)}>
        <span className="text-4xl font-bold text-primary/30">{alt.charAt(0)}</span>
      </div>
    );
  }

  return (
    <img
      src={currentSrc}
      alt={alt}
      width={!fill ? width : undefined}
      height={!fill ? height : undefined}
      className={cn(fill && 'absolute inset-0 h-full w-full object-cover', className)}
      onError={() => {
        if (fallbackStage === 0 && currentSrc !== fallback) {
          setCurrentSrc(fallback);
          setFallbackStage(1);
        } else if (fallbackStage === 1 && currentSrc !== picsumFallback) {
          setCurrentSrc(picsumFallback);
          setFallbackStage(2);
        } else {
          setFallbackStage(2);
        }
      }}
    />
  );
}
