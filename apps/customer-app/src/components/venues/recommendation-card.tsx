import { Link } from 'react-router-dom';
import { MapPin, Users, Star } from 'lucide-react';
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
        'group flex flex-col overflow-hidden border border-border/80 bg-card/80 shadow-soft backdrop-blur-sm transition hover:shadow-card-hover',
        className,
      )}
    >
      <Link to={`/venues/${venue.slug}`} className="relative aspect-[4/3] overflow-hidden bg-surface">
        <SafeImage
          src={venue.heroImage}
          alt={venue.name}
          className="object-cover transition duration-500 group-hover:scale-[1.03]"
          fallbackIndex={venue.name.length}
        />
        <div className="absolute left-3 top-3 rounded-full bg-foreground/90 px-2.5 py-1 text-[11px] font-semibold text-background">
          {venue.matchPercent}% Match
        </div>
        {venue.distanceKm != null ? (
          <div className="absolute bottom-3 left-3 rounded-full bg-background/90 px-2.5 py-1 text-[11px] font-medium text-foreground backdrop-blur">
            {venue.distanceKm < 1
              ? `${Math.round(venue.distanceKm * 1000)} m`
              : `${venue.distanceKm.toFixed(1)} km`}
          </div>
        ) : null}
      </Link>

      <div className="flex flex-1 flex-col gap-2 p-4">
        <div>
          <Link to={`/venues/${venue.slug}`} className="font-display text-lg leading-tight text-foreground hover:text-primary">
            {venue.name}
          </Link>
          <p className="mt-1 flex items-center gap-1 text-xs text-subtle">
            <MapPin className="h-3 w-3 shrink-0" />
            <span className="truncate">{venue.city || venue.location}</span>
          </p>
        </div>

        <p className="text-xs font-medium text-primary">{venue.matchLabel}</p>

        <div className="mt-auto flex flex-wrap items-center gap-3 text-xs text-subtle">
          {venue.startingPrice != null ? (
            <span className="font-semibold text-foreground">
              From {formatCurrency(venue.startingPrice)}
            </span>
          ) : null}
          {venue.capacityMax != null ? (
            <span className="inline-flex items-center gap-1">
              <Users className="h-3 w-3" />
              {venue.capacityMin ?? 0}–{venue.capacityMax}
            </span>
          ) : null}
          <span className="inline-flex items-center gap-1">
            <Star className="h-3 w-3 fill-current text-amber-500" />
            {venue.rating?.toFixed(1) ?? '—'}
          </span>
        </div>

        <Link
          to={`/venues/${venue.slug}?enquire=1`}
          className="mt-3 inline-flex h-9 w-full items-center justify-center border border-primary bg-primary text-[11px] font-medium uppercase tracking-wider text-primary-foreground transition hover:bg-primary-hover"
        >
          Check Availability
        </Link>
      </div>
    </article>
  );
}
