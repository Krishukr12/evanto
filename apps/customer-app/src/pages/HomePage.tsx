import { Suspense } from 'react';
import { Header } from '@/components/layout/header';
import { Footer } from '@/components/layout/footer';
import { HeroSection } from '@/components/home/hero';
import { OwnerCtaSection } from '@/components/home/owner-cta';
import { PopularCities } from '@/components/home/popular-cities';
import { Container, Section } from '@/components/design-system';
import { Skeleton } from '@venue-manager/ui';
import { ApiStatusBanner } from '@/components/ui/api-status-banner';

function SectionSkeleton() {
  return (
    <Section>
      <Container>
        <Skeleton className="mb-2 h-3 w-24" />
        <Skeleton className="mb-8 h-9 w-56" />
        <div className="flex gap-5 overflow-hidden">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-[280px] w-[260px] shrink-0" />
          ))}
        </div>
      </Container>
    </Section>
  );
}

export function HomePage() {
  return (
    <div className="flex min-h-screen flex-col">
      <Header />
      <ApiStatusBanner />
      <main className="flex-1">
        <HeroSection />
        <Suspense fallback={<SectionSkeleton />}>
          <PopularCities />
        </Suspense>
        <OwnerCtaSection />
      </main>
      <Footer />
    </div>
  );
}
