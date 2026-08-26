import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { CheckCircle2 } from 'lucide-react';
import { Container } from '@/components/design-system';
import { VenueSearchForm } from '@/components/search/venue-search-form';
import { fetchRecommendations } from '@/lib/recommendations';
import { SafeImage } from '@/components/ui/safe-image';

const HERO_FALLBACK =
  'https://images.unsplash.com/photo-1519167758481-83f550bb49b3?auto=format&fit=crop&w=1400&q=80';

export function HeroSection() {
  const [heroImage, setHeroImage] = useState(HERO_FALLBACK);
  const [caption, setCaption] = useState('Celebration hall');

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const data = await fetchRecommendations({ mode: 'popular', limit: 1 });
        const first = data[0];
        if (!cancelled && first?.heroImage) {
          setHeroImage(first.heroImage);
          setCaption(first.name);
        }
      } catch {
        /* keep fallback */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <section className="relative">
      <Container className="grid items-center gap-10 py-12 md:py-[72px] lg:grid-cols-2 lg:gap-[78px] lg:pb-[98px] lg:pt-[72px]">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55 }}
          className="py-2"
        >
          <p className="ds-eyebrow mb-[17px] flex items-center gap-2">
            <span className="h-1.5 w-1.5 rounded-full bg-gold" />
            A better way to gather
          </p>
          <h1 className="max-w-[650px] font-display text-[3.25rem] font-semibold leading-[0.88] tracking-[-0.05em] text-foreground sm:text-[4.05rem] lg:text-[5.5rem]">
            Find the perfect <em className="text-primary">place</em> for your next event.
          </h1>
          <p className="mt-7 max-w-[500px] text-base leading-[1.7] text-muted-foreground">
            Discover venues and trusted event professionals, compare your options, and connect
            directly with them.
          </p>

          <VenueSearchForm className="mt-8 w-full max-w-none" />

          <div className="mt-5 flex flex-wrap gap-6 font-mono text-[10px] text-muted-foreground">
            <span className="inline-flex items-center gap-2">
              <CheckCircle2 className="h-3.5 w-3.5 text-success" strokeWidth={1.75} />
              Verified businesses
            </span>
            <span className="inline-flex items-center gap-2">
              <CheckCircle2 className="h-3.5 w-3.5 text-success" strokeWidth={1.75} />
              Replies in under 2 hours
            </span>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.65, delay: 0.08 }}
          className="relative"
        >
          <div className="relative aspect-[0.92/1] overflow-hidden bg-surface">
            <SafeImage
              src={heroImage}
              alt={caption}
              className="object-cover saturate-[.9]"
              sizes="(max-width: 1024px) 100vw, 50vw"
            />
            <div className="absolute inset-x-0 bottom-0 flex items-end justify-between bg-gradient-to-t from-black/75 to-transparent px-5 py-4 text-xs text-white">
              <span>{caption}</span>
              <span className="font-mono text-[10px] text-gold-soft">01 / 04</span>
            </div>
          </div>
          <div className="absolute right-5 top-5 grid h-[88px] w-[88px] rotate-[11deg] place-items-center rounded-full border border-white/70 text-center font-display text-[17px] font-bold leading-[0.8] text-white">
            <span>
              <small className="mb-1 block font-mono text-[7px] font-medium tracking-[0.12em]">
                Where
              </small>
              moments
              <br />
              find a
              <br />
              setting
            </span>
          </div>
        </motion.div>
      </Container>
    </section>
  );
}
