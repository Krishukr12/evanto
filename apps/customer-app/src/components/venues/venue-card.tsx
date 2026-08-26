import { Link } from 'react-router-dom';
import { useState } from 'react';
import { motion } from 'framer-motion';
import { Heart, MapPin, Star, CheckCircle2, ArrowRight } from 'lucide-react';
import { formatCurrency } from '@venue-manager/utils';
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
    capacityMin?: number;
    isFeatured?: boolean;
    isTrending?: boolean;
    city?: { name: string; slug: string };
    images?: VenueImage[];
    amenities?: Array<{ amenity?: { name: string }; name?: string } | string>;
  };
  index?: number;
  /** Portrait editorial card for horizontal rows */
  variant?: 'default' | 'portrait';
}

export function VenueCard({ venue, index = 0, variant = 'default' }: VenueCardProps) {
  const [favourite, setFavourite] = useState(false);
  const imageUrl = venue.images?.find((i) => i.isPrimary)?.url || venue.images?.[0]?.url;
  const isPortrait = variant === 'portrait';
  const typeLabel = venue.type.replace(/_/g, ' ').replace(/\b\w/g, (l) => l.toUpperCase());
  const photoCount = venue.images?.length || 1;

  return (
    <motion.div
      variants={fadeUp}
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, margin: '-40px' }}
      custom={index}
      className={cn(isPortrait && 'w-[280px] shrink-0 snap-start sm:w-[320px]')}
    >
      <article className="group border border-border bg-card transition-all duration-normal hover:-translate-y-1 hover:shadow-card-hover">
        <Link to={`/venues/${venue.slug}`} className="relative block">
          <div
            className={cn(
              'relative overflow-hidden bg-surface',
              isPortrait ? 'aspect-[3/4]' : 'aspect-[1.32/1]',
            )}
          >
            <SafeImage
              src={imageUrl}
              alt={venue.name}
              fallbackIndex={venue.name.length + venue.id.charCodeAt(0)}
              className="object-cover transition-transform duration-slow ease-out group-hover:scale-[1.03]"
              sizes={isPortrait ? '320px' : '(max-width: 768px) 100vw, 33vw'}
            />
            <span className="absolute bottom-3 left-3 bg-[rgba(32,35,38,0.76)] px-2 py-1 font-mono text-[10px] text-white">
              1 / {photoCount}
            </span>
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                setFavourite(!favourite);
              }}
              className={cn(
                'absolute right-3 top-3 grid h-9 w-9 place-items-center rounded-full bg-[rgba(255,253,248,0.92)] text-primary transition-colors',
                favourite && 'bg-primary text-white',
              )}
              aria-label="Save to wishlist"
            >
              <Heart className={cn('h-3.5 w-3.5', favourite && 'fill-current')} strokeWidth={1.75} />
            </button>
          </div>
        </Link>

        <div className="p-[21px]">
          <div className="flex items-center justify-between gap-2">
            <span className="ds-badge">{typeLabel}</span>
            <span className="ds-verified">
              <CheckCircle2 className="h-3 w-3" strokeWidth={2} />
              Verified
            </span>
          </div>

          <Link to={`/venues/${venue.slug}`}>
            <h3 className="mt-2 font-display text-[1.875rem] font-semibold leading-none text-foreground transition-colors group-hover:text-primary">
              {venue.name}
            </h3>
          </Link>
          <p className="mt-1.5 flex items-center gap-1 text-xs text-muted-foreground">
            <MapPin className="h-3 w-3" strokeWidth={1.75} />
            {venue.city?.name || 'India'}
          </p>

          <p className="mt-4 flex items-center gap-1.5 text-xs">
            <Star className="h-3.5 w-3.5 fill-gold text-gold" strokeWidth={0} />
            <span className="font-medium text-foreground">{venue.rating.toFixed(1)}</span>
            <span className="text-muted-foreground">({venue.reviewCount} reviews)</span>
          </p>

          <div className="mt-3.5 flex items-center justify-between border-t border-border pt-3.5 font-mono text-[11px]">
            <span className="text-muted-foreground">
              {venue.capacityMin ? `${venue.capacityMin}–` : ''}
              {venue.capacityMax} guests
            </span>
            <span className="font-medium text-foreground">
              From {formatCurrency(Number(venue.basePrice))}
            </span>
          </div>

          <Link
            to={`/venues/${venue.slug}`}
            className="mt-5 inline-flex h-10 w-full items-center justify-center gap-2 border border-primary text-xs font-semibold text-primary transition-colors hover:bg-primary hover:text-primary-foreground"
          >
            View venue <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </article>
    </motion.div>
  );
}
