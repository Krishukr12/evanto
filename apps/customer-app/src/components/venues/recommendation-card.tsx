import { Link } from 'react-router-dom';
import { MapPin, Users, Star, ArrowRight } from 'lucide-react';
import { formatCurrency } from '@venue-manager/utils';
import { SafeImage } from '@/components/ui/safe-image';
import type { RecommendationCardData } from '@/lib/recommendations';
import { cn } from '@venue-manager/ui';

interface Props {
  venue: RecommendationCardData;
  className?: string;
}

export function RecommendationCard({ venue, className }: Props) {
  return (
    <article
      className={cn(
        'group flex flex-col border border-border bg-card transition-all duration-normal hover:-translate-y-1 hover:shadow-card-hover',
        className,
      )}
    >
      <Link to={`/venues/${venue.slug}`} className="relative aspect-[1.32/1] overflow-hidden bg-surface">
        <SafeImage
          src={venue.heroImage}
          alt={venue.name}
          className="object-cover transition duration-500 group-hover:scale-[1.03]"
          fallbackIndex={venue.name.length}
        />
        <div className="absolute left-3 top-3 bg-foreground/90 px-2 py-1 font-mono text-[10px] text-background">
          {venue.matchPercent}% match
        </div>
        {venue.distanceKm != null ? (
          <div className="absolute bottom-3 left-3 bg-[rgba(255,253,248,0.92)] px-2 py-1 font-mono text-[10px] text-foreground">
            {venue.distanceKm < 1
              ? `${Math.round(venue.distanceKm * 1000)} m`
              : `${venue.distanceKm.toFixed(1)} km`}
          </div>
        ) : null}
      </Link>

      <div className="flex flex-1 flex-col p-5">
        <Link
          to={`/venues/${venue.slug}`}
          className="font-display text-[1.625rem] font-semibold leading-none text-foreground hover:text-primary"
        >
          {venue.name}
        </Link>
        <p className="mt-2 flex items-center gap-1 text-xs text-muted-foreground">
          <MapPin className="h-3 w-3 shrink-0" />
          <span className="truncate">{venue.city || venue.location}</span>
        </p>

        <p className="mt-2 text-[11px] font-medium text-primary">{venue.matchLabel}</p>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3.5 font-mono text-[11px] text-muted-foreground">
          {venue.startingPrice != null ? (
            <span className="font-medium text-foreground">From {formatCurrency(venue.startingPrice)}</span>
          ) : (
            <span />
          )}
          <span className="inline-flex items-center gap-3">
            {venue.capacityMax != null ? (
              <span className="inline-flex items-center gap-1">
                <Users className="h-3 w-3" />
                {venue.capacityMin ?? 0}–{venue.capacityMax}
              </span>
            ) : null}
            <span className="inline-flex items-center gap-1">
              <Star className="h-3 w-3 fill-gold text-gold" />
              {venue.rating?.toFixed(1) ?? '—'}
            </span>
          </span>
        </div>

        <Link
          to={`/venues/${venue.slug}?enquire=1`}
          className="mt-4 inline-flex h-10 w-full items-center justify-center gap-2 border border-primary text-xs font-semibold text-primary transition-colors hover:bg-primary hover:text-primary-foreground"
        >
          Check availability <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>
    </article>
  );
}
