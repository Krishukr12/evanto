import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { SafeImage } from '@/components/ui/safe-image';
import { fadeUp } from '@/lib/motion';

interface City {
  id: string;
  name: string;
  slug: string;
  state: string;
  image?: string;
  _count?: { venues: number };
}

export function CityGrid({ cities }: { cities: City[] }) {
  return (
    <div className="ds-scroll-row -mx-5 px-5 sm:-mx-8 sm:px-8">
      {cities.map((city, i) => (
        <motion.div
          key={city.id}
          variants={fadeUp}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, margin: '-40px' }}
          custom={i}
          className="w-[180px] shrink-0 snap-start sm:w-[200px]"
        >
          <Link to={`/venues?city=${city.slug}`} className="group block">
            <div className="relative mb-2 aspect-[4/5] overflow-hidden border border-border bg-surface">
              <SafeImage
                src={city.image}
                alt={city.name}
                fallbackIndex={i}
                className="object-cover transition-transform duration-slow ease-out group-hover:scale-[1.04]"
                sizes="200px"
              />
              <div className="absolute inset-x-0 bottom-0 border-t border-border/40 bg-background/90 px-3 py-2.5 backdrop-blur-sm">
                <p className="font-display text-base text-foreground">{city.name}</p>
                <p className="text-[10px] uppercase tracking-wider text-subtle">
                  {city._count?.venues || 0} venues
                </p>
              </div>
            </div>
          </Link>
        </motion.div>
      ))}
    </div>
  );
}
