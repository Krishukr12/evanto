import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { VenueCard } from '@/components/venues/venue-card';
import { fetchApiOptional } from '@/lib/api';
import { Container, Section, SectionHeader } from '@/components/design-system';
import { Skeleton } from '@venue-manager/ui';

interface Venue {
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
  images?: { url: string; isPrimary: boolean }[];
}

function VenueRowSkeleton() {
  return (
    <div className="ds-scroll-row">
      {Array.from({ length: 4 }).map((_, i) => (
        <Skeleton key={i} className="h-[380px] w-[260px] shrink-0 sm:w-[280px]" />
      ))}
    </div>
  );
}

function VenueScrollRow({ venues }: { venues: Venue[] }) {
  return (
    <div className="ds-scroll-row -mx-5 px-5 sm:-mx-8 sm:px-8">
      {venues.map((venue, i) => (
        <VenueCard key={venue.id} venue={venue} index={i} variant="portrait" />
      ))}
    </div>
  );
}

function useVenues(endpoint: string) {
  const [venues, setVenues] = useState<Venue[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const data = (await fetchApiOptional<Venue[]>(endpoint)) || [];
        if (!cancelled) setVenues(data);
      } catch {
        if (!cancelled) setVenues([]);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [endpoint]);

  return { venues, loading };
}

export function FeaturedVenues() {
  const { venues, loading } = useVenues('/venues/featured');

  return (
    <Section>
      <Container>
        <SectionHeader
          index="01"
          label="Curated"
          title="Featured venues"
          description="Spaces our team has walked through — not algorithm picks."
          action={
            <Link
              to="/venues?isFeatured=true"
              className="ds-link-underline inline-flex items-center gap-1 pb-0.5 text-sm font-medium text-foreground"
            >
              View all <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          }
        />
        {loading || venues.length === 0 ? <VenueRowSkeleton /> : <VenueScrollRow venues={venues} />}
      </Container>
    </Section>
  );
}

export function TrendingVenues() {
  const { venues, loading } = useVenues('/venues/trending');

  return (
    <Section surface>
      <Container>
        <SectionHeader
          index="02"
          label="This season"
          title="Trending now"
          description="The halls and lawns getting the most enquiries right now."
        />
        {loading || venues.length === 0 ? <VenueRowSkeleton /> : <VenueScrollRow venues={venues} />}
      </Container>
    </Section>
  );
}

export function RecentlyBooked() {
  const { venues, loading } = useVenues('/venues/recently-booked');

  if (!loading && venues.length === 0) return null;

  return (
    <Section>
      <Container>
        <SectionHeader
          index="04"
          label="Fresh bookings"
          title="Recently booked"
          description="Venues confirmed by guests in the last few weeks."
        />
        {loading ? <VenueRowSkeleton /> : <VenueScrollRow venues={venues.slice(0, 8)} />}
      </Container>
    </Section>
  );
}
