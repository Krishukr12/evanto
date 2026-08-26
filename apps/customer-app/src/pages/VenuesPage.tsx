import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Header } from '@/components/layout/header';
import { Footer } from '@/components/layout/footer';
import { Container, Section } from '@/components/design-system';
import { VenueSearchForm } from '@/components/search/venue-search-form';
import { VenueCard } from '@/components/venues/venue-card';
import { searchVenues, type VenueListItem } from '@/lib/api';
import { CITIES } from '@/lib/constants';

export function VenuesPage() {
  const [searchParams] = useSearchParams();
  const city = searchParams.get('city') || '';
  const query = searchParams.get('query') || '';
  const minCapacity = searchParams.get('minCapacity') || '';
  const isFeatured = searchParams.get('isFeatured') || '';

  const filters = useMemo(() => {
    const next: Record<string, string> = { limit: '24' };
    if (city) next.city = city;
    if (query) next.query = query;
    if (minCapacity) next.minCapacity = minCapacity;
    if (isFeatured) next.isFeatured = isFeatured;
    return next;
  }, [city, query, minCapacity, isFeatured]);

  const [venues, setVenues] = useState<VenueListItem[]>([]);
  const [meta, setMeta] = useState<{ total: number } | undefined>();
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    (async () => {
      const result = await searchVenues(filters);
      if (cancelled) return;
      setVenues(result.venues);
      setMeta(result.meta as { total: number } | undefined);
      setError(result.error);
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [filters]);

  const cityName = CITIES.find((c) => c.slug === city)?.name;
  const title = query
    ? `Results for "${query}"`
    : cityName
      ? `Venues in ${cityName}`
      : 'All venues';

  return (
    <div className="flex min-h-screen flex-col">
      <Header showSearch />

      <Section className="pb-8 pt-6">
        <Container>
          <div className="mb-8 md:hidden">
            <VenueSearchForm defaultCity={city} defaultQuery={query} defaultGuests={minCapacity} />
          </div>

          <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="ds-section-label">Curated for you</p>
              <h1 className="ds-heading-lg mb-2">{title}</h1>
              <p className="flex items-center gap-2 text-sm text-muted-foreground">
                {loading ? (
                  'Loading…'
                ) : (
                  <>
                    <span className="ds-pulse" />
                    <b className="font-medium text-foreground">
                      {meta ? meta.total : venues.length}
                    </b>{' '}
                    venues found
                  </>
                )}
              </p>
            </div>
          </div>

          {error && (
            <div className="mb-8 rounded-card border border-warning/40 bg-warning/10 p-4 text-sm">
              <p className="font-medium text-foreground">{error}</p>
              <p className="mt-1 text-muted-foreground">
                Run <code className="rounded bg-surface px-1">pnpm dev:api</code> and ensure Docker/PostgreSQL is up.
              </p>
            </div>
          )}

          {!loading && venues.length === 0 && !error ? (
            <div className="py-20 text-center">
              <p className="ds-heading-md mb-2">No venues found</p>
              <p className="ds-body mb-6">Try adjusting your search filters.</p>
              <Link to="/venues" className="text-sm font-semibold text-primary hover:underline">
                Clear all filters
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-[19px] sm:grid-cols-2 lg:grid-cols-3">
              {venues.map((venue, i) => (
                <VenueCard key={venue.id} venue={venue} index={i} />
              ))}
            </div>
          )}
        </Container>
      </Section>

      <Footer />
    </div>
  );
}
