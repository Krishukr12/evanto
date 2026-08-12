import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Container } from '@/components/design-system';
import { RequirementForm } from '@/components/home/requirement-form';
import { VenueSearchForm } from '@/components/search/venue-search-form';

export function HeroSection() {
  return (
    <section className="relative overflow-hidden border-b border-border">
      <div
        className="pointer-events-none absolute inset-0 -z-10"
        style={{
          background:
            'radial-gradient(ellipse 80% 60% at 70% 0%, hsl(var(--primary) / 0.08), transparent 55%), linear-gradient(180deg, hsl(var(--surface)) 0%, hsl(var(--background)) 100%)',
        }}
      />
      <Container className="py-12 md:py-16 lg:py-20">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="mx-auto max-w-3xl text-center"
        >
          <p className="ds-eyebrow">Venues across India</p>
          <h1 className="mt-4 text-balance font-display text-4xl leading-[1.08] tracking-tight text-foreground md:text-5xl lg:text-[3.5rem]">
            The right venue for your celebration
          </h1>
          <div className="mx-auto mt-6 h-px w-16 bg-primary" />
          <p className="mx-auto mt-6 max-w-xl text-sm leading-relaxed text-subtle md:text-base">
            Browse popular venues instantly, or share your preferences for a matched shortlist.
          </p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.65, delay: 0.1 }}
          className="mx-auto mt-10 max-w-4xl"
        >
          <VenueSearchForm className="mx-auto mb-8 max-w-2xl" />
          <RequirementForm />
        </motion.div>

        <p className="mt-8 text-center text-xs text-subtle">
          Looking for something specific?{' '}
          <Link to="/venues" className="font-medium text-foreground underline-offset-4 hover:underline">
            Browse all venues
          </Link>
        </p>
      </Container>
    </section>
  );
}
