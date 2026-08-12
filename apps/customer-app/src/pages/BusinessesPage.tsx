import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Header } from '@/components/layout/header';
import { Footer } from '@/components/layout/footer';
import { Container, Badge } from '@/components/design-system';
import { SafeImage } from '@/components/ui/safe-image';
import { formatCurrency } from '@venue-manager/utils';
import { API_URL } from '@/lib/api';

interface Business {
  id: string;
  slug: string;
  businessName: string;
  type: string;
  city: string;
  basePrice?: number | string;
  rating: number;
  images?: { url: string; isPrimary?: boolean; sortOrder?: number }[];
}

function thumbnailUrl(images?: Business['images']) {
  if (!images?.length) return undefined;
  return images.find((i) => i.isPrimary)?.url || images[0]?.url;
}

export function BusinessesPage() {
  const [searchParams] = useSearchParams();
  const [businesses, setBusinesses] = useState<Business[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    const qs = new URLSearchParams();
    const city = searchParams.get('city');
    const query = searchParams.get('query');
    const type = searchParams.get('type');
    if (city) qs.set('city', city);
    if (query) qs.set('query', query);
    if (type) qs.set('type', type);

    (async () => {
      try {
        const res = await fetch(`${API_URL}/businesses/search?${qs}`);
        const json = await res.json();
        if (cancelled) return;
        if (res.ok) setBusinesses(json.data || []);
        else setError(json.error || 'Failed to load');
      } catch {
        if (!cancelled) setError('Backend unavailable');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [searchParams]);

  return (
    <div className="flex min-h-screen flex-col">
      <Header showSearch />
      <main className="flex-1 bg-background">
        <Container className="py-10 md:py-14">
          <p className="ds-section-label">Directory</p>
          <div className="ds-rule-accent mb-5" />
          <h1 className="ds-heading-lg mb-2">Approved businesses</h1>
          <p className="ds-body mb-10">
            Venues and partners live on the platform after admin approval.
          </p>
          {error && <p className="mb-6 text-sm text-destructive">{error}</p>}
          {loading ? (
            <p className="ds-body">Loading…</p>
          ) : businesses.length === 0 && !error ? (
            <div className="ds-card p-10 text-center">
              <p className="font-display text-lg text-foreground">No businesses found</p>
              <p className="mx-auto mt-2 max-w-sm text-sm text-subtle">
                Try a different city or search — new partners are approved every week.
              </p>
            </div>
          ) : (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {businesses.map((b) => {
                const thumb = thumbnailUrl(b.images);
                return (
                  <Link
                    key={b.id}
                    to={`/businesses/${b.slug}`}
                    className="ds-card-interactive block overflow-hidden"
                  >
                    <div className="relative aspect-[16/10] bg-surface">
                      <SafeImage
                        src={thumb}
                        alt={b.businessName}
                        fallbackIndex={b.businessName.length}
                        className="object-cover"
                        sizes="(max-width: 768px) 100vw, 33vw"
                      />
                    </div>
                    <div className="p-5">
                      <Badge className="mb-3">{b.type}</Badge>
                      <h2 className="ds-heading-md mb-1">{b.businessName}</h2>
                      <p className="ds-body-sm mb-3">{b.city}</p>
                      {b.basePrice != null && (
                        <p className="text-sm font-medium">
                          {formatCurrency(Number(b.basePrice))}
                        </p>
                      )}
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </Container>
      </main>
      <Footer />
    </div>
  );
}
