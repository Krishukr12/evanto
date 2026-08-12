import { Link } from 'react-router-dom';
import { useState } from 'react';
import { motion } from 'framer-motion';
import { Heart } from 'lucide-react';
import { formatCurrency } from '@venue-manager/utils';
import { Badge } from '@/components/design-system';
import { SafeImage } from '@/components/ui/safe-image';
import { cn } from '@venue-manager/ui';
import { fadeUp } from '@/lib/motion';

interface VenueImage {
  url: string;
  isPrimary: boolean;
}

interface VenueCardProps {
  venue: {
    id: string;
    name: string;
    slug: string;
    type: string;
    basePrice: string | number;
    rating: number;
    reviewCount: number;
    capacityMax: number;
    isFeatured?: boolean;
    isTrending?: boolean;
    city?: { name: string; slug: string };
    images?: VenueImage[];
  };
  index?: number;
  /** Portrait editorial card for horizontal rows */
  variant?: 'default' | 'portrait';
}

export function VenueCard({ venue, index = 0, variant = 'default' }: VenueCardProps) {
  const [favourite, setFavourite] = useState(false);
  const imageUrl = venue.images?.find((i) => i.isPrimary)?.url || venue.images?.[0]?.url;
  const isPortrait = variant === 'portrait';

  return (
    <motion.div
      variants={fadeUp}
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, margin: '-40px' }}
      custom={index}
      className={cn(isPortrait && 'w-[260px] shrink-0 snap-start sm:w-[280px]')}
    >
      <Link to={`/venues/${venue.slug}`} className="group block">
        <div
          className={cn(
            'relative mb-3 overflow-hidden border border-border bg-surface shadow-soft transition-shadow duration-normal group-hover:shadow-card-hover',
            isPortrait ? 'aspect-[3/4]' : 'aspect-[4/3]',
          )}
        >
          <SafeImage
            src={imageUrl}
            alt={venue.name}
            fallbackIndex={venue.name.length + venue.id.charCodeAt(0)}
            className="object-cover transition-transform duration-slow ease-out group-hover:scale-[1.03]"
            sizes={isPortrait ? '280px' : '(max-width: 768px) 100vw, 25vw'}
          />

          <button
            type="button"
            onClick={(e) => {
              e.preventDefault();
              setFavourite(!favourite);
            }}
            className={cn(
              'absolute right-2 top-2 flex h-8 w-8 items-center justify-center border border-border/60 bg-background/90 transition-colors hover:border-primary',
              favourite && 'border-primary bg-primary/10',
            )}
            aria-label="Save to wishlist"
          >
            <Heart
              className={cn(
                'h-3.5 w-3.5 transition-colors',
                favourite ? 'fill-primary text-primary' : 'text-foreground',
              )}
              strokeWidth={1.5}
            />
          </button>

          {(venue.isFeatured || venue.isTrending) && (
            <div className="absolute bottom-0 left-0 flex gap-px">
              {venue.isFeatured && <Badge variant="primary">Featured</Badge>}
              {venue.isTrending && <Badge variant="soft">Trending</Badge>}
            </div>
          )}
        </div>

        <div className="space-y-0.5">
          <div className="flex items-baseline justify-between gap-2">
            <h3 className="font-display text-base leading-snug text-foreground line-clamp-1 transition-colors group-hover:text-primary">
              {venue.name}
            </h3>
            <span className="shrink-0 font-body text-xs tabular-nums text-muted-foreground">
              ★ {venue.rating.toFixed(1)}
            </span>
          </div>

          <p className="text-xs uppercase tracking-wider text-subtle">
            {venue.city?.name || 'India'} · {venue.capacityMax} guests
          </p>

          <p className="pt-1 font-body text-sm">
            <span className="font-medium text-foreground">{formatCurrency(Number(venue.basePrice))}</span>
            <span className="text-muted-foreground"> / event</span>
          </p>
        </div>
      </Link>
    </motion.div>
  );
}
