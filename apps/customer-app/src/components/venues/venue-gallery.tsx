import { useState } from 'react';
import { SafeImage } from '@/components/ui/safe-image';
import { Venue360Viewer } from '@/components/venues/venue-360-viewer';
import { cn } from '@venue-manager/ui';

interface VenueGalleryProps {
  images: {
    id: string;
    url: string;
    caption?: string | null;
    isPrimary: boolean;
    sortOrder?: number;
  }[];
  venueName: string;
}

type ViewMode = 'photos' | '360';

export function VenueGallery({ images, venueName }: VenueGalleryProps) {
  const sorted = [...images].sort((a, b) => {
    const order = (a.sortOrder ?? 0) - (b.sortOrder ?? 0);
    if (order !== 0) return order;
    return (b.isPrimary ? 1 : 0) - (a.isPrimary ? 1 : 0);
  });
  const [activeIndex, setActiveIndex] = useState(0);
  const [viewMode, setViewMode] = useState<ViewMode>('photos');

  return (
    <div className="space-y-3">
      <div className="flex gap-1 border-b border-border">
        {(['photos', '360'] as const).map((mode) => (
          <button
            key={mode}
            type="button"
            onClick={() => setViewMode(mode)}
            className={cn(
              'px-4 py-2 text-[11px] font-medium uppercase tracking-wider transition-colors',
              viewMode === mode
                ? 'border-b-2 border-primary text-foreground'
                : 'text-muted-foreground hover:text-foreground',
            )}
          >
            {mode === 'photos' ? 'Photos' : '360° tour'}
          </button>
        ))}
      </div>

      {viewMode === '360' ? (
        <Venue360Viewer venueName={venueName} />
      ) : sorted.length === 0 ? (
        <div className="relative aspect-[2/1] overflow-hidden border border-border bg-surface md:aspect-[21/9]">
          <SafeImage alt={venueName} fallbackIndex={venueName.length} className="object-cover" />
        </div>
      ) : sorted.length >= 5 ? (
        <>
          <div className="relative aspect-[4/3] overflow-hidden border border-border bg-surface md:hidden">
            <SafeImage src={sorted[0]!.url} alt={venueName} fallbackIndex={0} className="object-cover" sizes="100vw" />
          </div>
          <div className="hidden gap-0.5 overflow-hidden border border-border md:grid md:grid-cols-4 md:grid-rows-2 md:h-[480px]">
            <button type="button" onClick={() => setActiveIndex(0)} className="relative col-span-2 row-span-2 overflow-hidden bg-surface">
              <SafeImage src={sorted[0]!.url} alt={venueName} fallbackIndex={0} className="object-cover transition-transform duration-500 hover:scale-[1.03]" sizes="50vw" />
            </button>
            {sorted.slice(1, 5).map((img, i) => (
              <button key={img.id} type="button" onClick={() => setActiveIndex(i + 1)} className="relative overflow-hidden bg-surface">
                <SafeImage src={img.url} alt={`${venueName} ${i + 2}`} fallbackIndex={i + 1} className="object-cover transition-transform duration-500 hover:scale-[1.03]" sizes="25vw" />
              </button>
            ))}
          </div>
        </>
      ) : (
        <>
          <div className="relative aspect-[4/3] overflow-hidden border border-border bg-surface md:aspect-[21/9]">
            <SafeImage
              key={sorted[activeIndex]?.id}
              src={sorted[activeIndex]?.url}
              alt={sorted[activeIndex]?.caption || venueName}
              fallbackIndex={activeIndex}
              className="object-cover"
              sizes="100vw"
            />
          </div>
          {sorted.length > 1 && (
            <div className="flex gap-2 overflow-x-auto pb-1">
              {sorted.map((image, index) => (
                <button
                  key={image.id}
                  type="button"
                  onClick={() => setActiveIndex(index)}
                  className={cn(
                    'relative h-16 w-24 shrink-0 overflow-hidden border transition-opacity',
                    index === activeIndex ? 'border-primary opacity-100' : 'border-border opacity-60 hover:opacity-100',
                  )}
                >
                  <SafeImage src={image.url} alt={image.caption || `${venueName} ${index + 1}`} fallbackIndex={index} className="object-cover" sizes="96px" />
                </button>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
