import { Star, MapPin, Users, CheckCircle2 } from 'lucide-react';
import { formatCurrency } from '@venue-manager/utils';
import { Badge } from '@/components/design-system';
import { VenueVendors } from '@/components/venues/venue-vendors';
import type { VenueDetail } from '@/types/venue';

interface VenueInfoProps {
  venue: VenueDetail;
}

export function VenueInfo({ venue }: VenueInfoProps) {
  const typeLabel = venue.type.replace(/_/g, ' ').replace(/\b\w/g, (l) => l.toUpperCase());

  return (
    <div className="space-y-10">
      {/* Title block */}
      <div>
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <Badge variant="default">{typeLabel}</Badge>
          {venue.isFeatured && <Badge variant="primary">Featured</Badge>}
          {venue.isTrending && <Badge variant="warning">Trending</Badge>}
        </div>

        <h1 className="ds-heading-lg mb-4">{venue.name}</h1>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
          <span className="flex items-center gap-1 font-semibold text-foreground">
            <Star className="h-4 w-4 fill-gold text-gold" strokeWidth={0} />
            {venue.rating.toFixed(1)}
            <span className="font-normal text-muted-foreground">({venue.reviewCount} reviews)</span>
          </span>
          <span className="text-muted-foreground">·</span>
          <span className="flex items-center gap-1 text-muted-foreground">
            <MapPin className="h-4 w-4" strokeWidth={1.75} />
            {venue.city.name}, {venue.city.state}
          </span>
          <span className="text-muted-foreground">·</span>
          <span className="flex items-center gap-1 text-muted-foreground">
            <Users className="h-4 w-4" strokeWidth={1.75} />
            {venue.capacityMin}–{venue.capacityMax} guests
          </span>
        </div>
      </div>

      <div className="ds-divider" />

      {/* About */}
      <div>
        <h2 className="ds-heading-md mb-4">About this venue</h2>
        <p className="ds-body whitespace-pre-line">{venue.description}</p>
        <p className="mt-2 text-sm text-muted-foreground">
          {venue.address}, {venue.city.name} — {venue.pincode}
        </p>
      </div>

      {/* Amenities */}
      {venue.amenities.length > 0 && (
        <div>
          <h2 className="ds-heading-md mb-6">What this venue offers</h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {venue.amenities.map(({ amenity }) => (
              <div key={amenity.id} className="flex items-center gap-3 text-sm text-foreground">
                <CheckCircle2 className="h-5 w-5 shrink-0 text-foreground" strokeWidth={1.75} />
                {amenity.name}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Packages */}
      {venue.packages.length > 0 && (
        <div>
          <h2 className="ds-heading-md mb-6">Packages & pricing</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            {venue.packages.map((pkg) => (
              <div key={pkg.id} className="ds-card p-6">
                <div className="mb-2 flex items-start justify-between gap-2">
                  <h3 className="font-semibold text-foreground">{pkg.name}</h3>
                  {pkg.isPopular && <Badge variant="primary">Popular</Badge>}
                </div>
                {pkg.description && (
                  <p className="ds-body-sm mb-3 line-clamp-2">{pkg.description}</p>
                )}
                <p className="text-lg font-semibold text-foreground">{formatCurrency(Number(pkg.price))}</p>
                {(pkg.minGuests || pkg.maxGuests) && (
                  <p className="mt-1 text-sm text-muted-foreground">
                    {pkg.minGuests}–{pkg.maxGuests} guests
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Vendors at location */}
      <VenueVendors venueSlug={venue.slug} cityName={venue.city.name} />

      {/* Reviews */}
      {venue.reviews.length > 0 && (
        <div>
          <div className="mb-6 flex items-center gap-2">
            <Star className="h-5 w-5 fill-foreground" strokeWidth={0} />
            <h2 className="ds-heading-md">
              {venue.rating.toFixed(1)} · {venue.reviewCount} reviews
            </h2>
          </div>
          <div className="grid gap-6 sm:grid-cols-2">
            {venue.reviews.map((review) => (
              <div key={review.id} className="space-y-3">
                <div className="flex items-center justify-between">
                  <p className="font-semibold text-foreground">
                    {review.user.firstName} {review.user.lastName}
                  </p>
                  <div className="flex gap-0.5">
                    {Array.from({ length: review.rating }).map((_, i) => (
                      <Star key={i} className="h-3.5 w-3.5 fill-foreground" strokeWidth={0} />
                    ))}
                  </div>
                </div>
                {review.title && <p className="font-medium text-sm text-foreground">{review.title}</p>}
                {review.comment && <p className="ds-body-sm">{review.comment}</p>}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
