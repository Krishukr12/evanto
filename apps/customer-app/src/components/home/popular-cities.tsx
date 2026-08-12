import { useEffect, useState } from 'react';
import { fetchApiOptional } from '@/lib/api';
import { Container, Section, SectionHeader } from '@/components/design-system';
import { CityGrid } from './city-grid';

interface City {
  id: string;
  name: string;
  slug: string;
  state: string;
  image?: string;
  _count?: { venues: number };
}

const FALLBACK_CITIES: City[] = [
  { id: '1', name: 'Bangalore', slug: 'bangalore', state: 'Karnataka', _count: { venues: 24 } },
  { id: '2', name: 'Hyderabad', slug: 'hyderabad', state: 'Telangana', _count: { venues: 18 } },
  { id: '3', name: 'Delhi', slug: 'delhi', state: 'Delhi', _count: { venues: 22 } },
  { id: '4', name: 'Mumbai', slug: 'mumbai', state: 'Maharashtra', _count: { venues: 20 } },
  { id: '5', name: 'Chennai', slug: 'chennai', state: 'Tamil Nadu', _count: { venues: 15 } },
  { id: '6', name: 'Pune', slug: 'pune', state: 'Maharashtra', _count: { venues: 12 } },
];

export function PopularCities() {
  const [cities, setCities] = useState<City[]>(FALLBACK_CITIES);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const data = (await fetchApiOptional<City[]>('/cities/popular')) || [];
        if (cancelled) return;
        setCities(data.length > 0 ? data : FALLBACK_CITIES);
      } catch {
        if (!cancelled) setCities(FALLBACK_CITIES);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <Section surface>
      <Container>
        <SectionHeader
          index="03"
          label="By city"
          title="Where to look"
          description="Six metros. Hundreds of halls, lawns, and rooftops."
        />
        <CityGrid cities={cities} />
      </Container>
    </Section>
  );
}
