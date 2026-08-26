import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Header } from '@/components/layout/header';
import { Footer } from '@/components/layout/footer';
import { Container, Section, SectionHeader } from '@/components/design-system';
import { fetchApiOptional } from '@/lib/api';
import { CITIES } from '@/lib/constants';
import { SafeImage } from '@/components/ui/safe-image';

interface City {
  id: string;
  name: string;
  slug: string;
  state: string;
  image?: string;
  _count?: { venues: number };
}

export function CitiesPage() {
  const [cities, setCities] = useState<City[]>(() =>
    CITIES.map((c, i) => ({
      id: String(i),
      name: c.name,
      slug: c.slug,
      state: c.state,
      _count: { venues: 0 },
    })),
  );

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const data = (await fetchApiOptional<City[]>('/cities/popular')) || [];
        if (cancelled) return;
        if (data.length > 0) setCities(data);
      } catch {
        // keep fallback
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="flex min-h-screen flex-col">
      <Header showSearch />
      <Section>
        <Container>
          <SectionHeader
            label="Destinations"
            title="Explore by city"
            description="Find venues in India's top event destinations."
          />
          <div className="grid grid-cols-1 gap-[19px] sm:grid-cols-2 lg:grid-cols-3">
            {cities.map((city, i) => (
              <Link
                key={city.id}
                to={`/venues?city=${city.slug}`}
                className="group overflow-hidden border border-border bg-card transition-all duration-normal hover:-translate-y-1 hover:shadow-card-hover"
              >
                <div className="relative aspect-[1.32/1] bg-surface">
                  <SafeImage
                    src={city.image}
                    alt={city.name}
                    fallbackIndex={i}
                    className="object-cover transition-transform duration-slow group-hover:scale-[1.03]"
                    sizes="400px"
                  />
                </div>
                <div className="p-5">
                  <h3 className="font-display text-[1.75rem] font-semibold leading-none text-foreground">
                    {city.name}
                  </h3>
                  <p className="mt-2 text-xs text-muted-foreground">{city.state}</p>
                  {city._count && (
                    <p className="mt-3 border-t border-border pt-3 font-mono text-[11px] text-primary">
                      {city._count.venues} venues
                    </p>
                  )}
                </div>
              </Link>
            ))}
          </div>
        </Container>
      </Section>
      <Footer />
    </div>
  );
}
