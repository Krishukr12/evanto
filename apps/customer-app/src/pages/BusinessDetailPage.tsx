import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ChevronLeft, MapPin } from 'lucide-react';
import { Header } from '@/components/layout/header';
import { Footer } from '@/components/layout/footer';
import { Container, Button } from '@/components/design-system';
import { SafeImage } from '@/components/ui/safe-image';
import { getBusiness } from '@/lib/api';
import { cn } from '@venue-manager/ui';

type BusinessImage = {
  id: string;
  url: string;
  caption?: string | null;
  isPrimary?: boolean;
  sortOrder?: number;
};

export function BusinessDetailPage() {
  const { slug = '' } = useParams();
  const [business, setBusiness] = useState<Record<string, unknown> | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const data = await getBusiness(slug);
        if (!cancelled) setBusiness(data);
      } catch {
        if (!cancelled) setBusiness(null);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [slug]);

  const name = (business?.businessName as string) || (business?.name as string) || 'Business';
  const images = useMemo(() => {
    const raw = (business?.images as BusinessImage[] | undefined) || [];
    return [...raw].sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
  }, [business]);

  useEffect(() => {
    setActiveIndex(0);
  }, [slug, images.length]);

  const city = (business?.city as string) || '';
  const state = (business?.state as string) || '';
  const description = (business?.description as string) || '';

  return (
    <div className="flex min-h-screen flex-col">
      <Header />
      <main className="flex-1 pb-16">
        <Container className="py-8">
          <Link
            to="/businesses"
            className="mb-6 inline-flex items-center gap-1 text-sm font-medium text-foreground underline-offset-4 hover:underline"
          >
            <ChevronLeft className="h-4 w-4" strokeWidth={1.75} />
            Back to businesses
          </Link>
          {loading ? (
            <p className="ds-body">Loading…</p>
          ) : !business ? (
            <div className="ds-card mx-auto max-w-md p-10 text-center">
              <p className="font-display text-lg text-foreground">Business not found</p>
              <Link
                to="/businesses"
                className="mt-4 inline-block text-xs font-medium uppercase tracking-wider text-primary hover:text-primary/80"
              >
                Browse businesses
              </Link>
            </div>
          ) : (
            <div className="space-y-10">
              {images.length > 0 ? (
                <div className="space-y-3">
                  <div className="relative aspect-[21/9] overflow-hidden rounded-card border border-border bg-surface">
                    <SafeImage
                      key={images[activeIndex]?.id}
                      src={images[activeIndex]?.url}
                      alt={images[activeIndex]?.caption || name}
                      fallbackIndex={activeIndex}
                      className="object-cover"
                      sizes="100vw"
                    />
                    {images[activeIndex]?.isPrimary ? (
                      <span className="absolute left-3 top-3 rounded-md bg-black/60 px-2 py-1 text-[10px] font-semibold uppercase tracking-wide text-white">
                        Thumbnail
                      </span>
                    ) : null}
                  </div>
                  {images.length > 1 ? (
                    <div className="flex gap-2 overflow-x-auto pb-1">
                      {images.map((image, index) => (
                        <button
                          key={image.id}
                          type="button"
                          onClick={() => setActiveIndex(index)}
                          className={cn(
                            'relative h-16 w-24 shrink-0 overflow-hidden rounded-sm border transition-opacity',
                            index === activeIndex
                              ? 'border-primary opacity-100'
                              : 'border-border opacity-60 hover:opacity-100',
                          )}
                        >
                          <SafeImage
                            src={image.url}
                            alt={image.caption || `${name} ${index + 1}`}
                            fallbackIndex={index}
                            className="object-cover"
                            sizes="96px"
                          />
                        </button>
                      ))}
                    </div>
                  ) : null}
                </div>
              ) : null}

              <div className="grid gap-10 lg:grid-cols-[1fr_360px] lg:gap-16">
                <div>
                  <p className="ds-section-label">Business</p>
                  <div className="ds-rule-accent mb-5" />
                  <h1 className="ds-heading-xl mb-3">{name}</h1>
                  {city ? (
                    <p className="mb-6 inline-flex items-center gap-1.5 text-sm text-muted-foreground">
                      <MapPin className="h-4 w-4" />
                      {city}
                      {state ? `, ${state}` : ''}
                    </p>
                  ) : null}
                  {description ? (
                    <p className="ds-body max-w-2xl whitespace-pre-line">{description}</p>
                  ) : (
                    <p className="ds-body-sm">
                      Details are being curated. Request a booking and our team will share
                      everything you need to know.
                    </p>
                  )}
                </div>

                <aside className="lg:sticky lg:top-24 lg:self-start">
                  <div className="ds-card p-6">
                    <p className="ds-section-label mb-1">Plan your event here</p>
                    <p className="font-display text-xl leading-snug text-foreground">
                      Interested in {name}?
                    </p>
                    <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                      Share your number — the venue and our team get notified right away.
                    </p>
                    <Link to={`/businesses/${slug}/book`} className="mt-5 block">
                      <Button size="lg" className="w-full">
                        Request booking
                      </Button>
                    </Link>
                  </div>
                </aside>
              </div>
            </div>
          )}
        </Container>
      </main>
      <Footer />
    </div>
  );
}
