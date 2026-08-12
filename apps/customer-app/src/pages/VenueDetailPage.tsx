import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ChevronLeft, MapPin } from 'lucide-react';
import { Header } from '@/components/layout/header';
import { Footer } from '@/components/layout/footer';
import { VenueGallery } from '@/components/venues/venue-gallery';
import { VenueInfo } from '@/components/venues/venue-info';
import { VenueAvailabilityCheck } from '@/components/venues/venue-availability-check';
import { RecommendationCard } from '@/components/venues/recommendation-card';
import { Container } from '@/components/design-system';
import { fetchApiOptional } from '@/lib/api';
import { fetchRecommendations, type RecommendationCardData } from '@/lib/recommendations';
import type { VenueDetail } from '@/types/venue';
import { Skeleton } from '@venue-manager/ui';

export function VenueDetailPage() {
  const { slug = '' } = useParams();
  const [venue, setVenue] = useState<VenueDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [similar, setSimilar] = useState<RecommendationCardData[]>([]);
  const [nearby, setNearby] = useState<RecommendationCardData[]>([]);
  const [trending, setTrending] = useState<RecommendationCardData[]>([]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    (async () => {
      const data = await fetchApiOptional<VenueDetail>(`/venues/${slug}`);
      if (cancelled) return;
      if (!data) setNotFound(true);
      else setVenue(data);
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [slug]);

  useEffect(() => {
    if (!venue) return;
    let cancelled = false;
    (async () => {
      const [sim, near, trend] = await Promise.all([
        fetchRecommendations({ venueSlug: venue.slug, mode: 'similar', limit: 6 }).catch(() => []),
        fetchRecommendations({
          venueSlug: venue.slug,
          latitude: venue.latitude,
          longitude: venue.longitude,
          mode: 'nearby',
          limit: 6,
        }).catch(() => []),
        fetchRecommendations({ mode: 'trending', city: venue.city.name, limit: 6 }).catch(() => []),
      ]);
      if (cancelled) return;
      setSimilar(sim);
      setNearby(near);
      setTrending(trend);
    })();
    return () => {
      cancelled = true;
    };
  }, [venue]);

  useEffect(() => {
    if (venue?.name) document.title = `${venue.name} — Evanto`;
  }, [venue?.name]);

  if (loading) {
    return (
      <div className="flex min-h-screen flex-col">
        <Header showSearch />
        <Container className="space-y-4 py-10">
          <Skeleton className="h-8 w-40" />
          <Skeleton className="aspect-[16/9] w-full" />
        </Container>
      </div>
    );
  }

  if (notFound || !venue) {
    return (
      <div className="flex min-h-screen flex-col">
        <Header />
        <main className="flex flex-1 items-center justify-center">
          <div className="text-center">
            <h1 className="ds-heading-lg mb-3">Venue not found</h1>
            <Link to="/venues" className="text-primary hover:underline">
              Back to venues
            </Link>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col">
      <Header showSearch />
      <main className="flex-1 pb-16">
        <Container className="py-6">
          <Link
            to="/venues"
            className="mb-6 inline-flex items-center gap-1 text-sm font-medium text-foreground underline-offset-4 hover:underline"
          >
            <ChevronLeft className="h-4 w-4" strokeWidth={1.75} />
            Back to search
          </Link>

          <VenueGallery images={venue.images} venueName={venue.name} />

          <div className="mt-12 grid grid-cols-1 gap-16 lg:grid-cols-[1fr_380px]">
            <div className="space-y-12">
              <VenueInfo venue={venue} />

              <section>
                <h2 className="ds-heading-md mb-3">Map & parking</h2>
                <p className="mb-3 text-sm text-muted-foreground">
                  <MapPin className="mr-1 inline h-4 w-4" />
                  {venue.address}, {venue.city.name} {venue.pincode}
                </p>
                <a
                  href={`https://www.google.com/maps/search/?api=1&query=${venue.latitude},${venue.longitude}`}
                  target="_blank"
                  rel="noreferrer"
                  className="text-sm font-medium text-primary underline-offset-4 hover:underline"
                >
                  Open in Google Maps
                </a>
                <p className="mt-4 text-sm text-muted-foreground">
                  Ask our concierge about parking capacity, valet, and nearby hotels when you enquire.
                </p>
              </section>

              <section>
                <h2 className="ds-heading-md mb-3">Food, décor & vendors</h2>
                <p className="text-sm text-muted-foreground">
                  In-house catering, décor packages, and preferred vendors vary by date. Share your
                  preferences in the enquiry form — Lead Executives will coordinate options with the venue.
                </p>
              </section>
            </div>

            <div>
              <VenueAvailabilityCheck
                venueSlug={venue.slug}
                basePrice={venue.basePrice}
                rating={venue.rating}
                reviewCount={venue.reviewCount}
                capacityMin={venue.capacityMin}
                capacityMax={venue.capacityMax}
                areaSqFt={venue.areaSqFt}
                bookingCount={venue.bookingCount}
                contactPhone={venue.contactPhone}
                contactEmail={venue.contactEmail}
                ownerName={`${venue.owner.firstName} ${venue.owner.lastName}`}
                preferredCity={venue.city.name}
              />
            </div>
          </div>

          {similar.length > 0 ? (
            <section className="mt-16 border-t border-border pt-12">
              <p className="ds-section-label">Recommendations</p>
              <h2 className="ds-heading-md mb-2">You may also like</h2>
              <p className="mb-6 text-sm text-subtle">Similar venues matched to this space</p>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {similar.map((v) => (
                  <RecommendationCard key={v.id} venue={v} />
                ))}
              </div>
            </section>
          ) : null}

          {nearby.length > 0 ? (
            <section className="mt-14">
              <p className="ds-section-label">In the area</p>
              <h2 className="ds-heading-md mb-6">Nearby venues</h2>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {nearby.map((v) => (
                  <RecommendationCard key={`n-${v.id}`} venue={v} />
                ))}
              </div>
            </section>
          ) : null}

          {trending.length > 0 ? (
            <section className="mt-14">
              <p className="ds-section-label">Popular now</p>
              <h2 className="ds-heading-md mb-6">Trending in {venue.city.name}</h2>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {trending.map((v) => (
                  <RecommendationCard key={`t-${v.id}`} venue={v} />
                ))}
              </div>
            </section>
          ) : null}
        </Container>
      </main>
      <Footer />
    </div>
  );
}
