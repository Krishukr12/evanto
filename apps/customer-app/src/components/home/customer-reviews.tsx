import { motion } from 'framer-motion';
import { Container, Section, SectionHeader } from '@/components/design-system';
import { fadeUp } from '@/lib/motion';

interface Review {
  id: string;
  rating: number;
  title?: string;
  comment?: string;
  user: { firstName: string; lastName: string };
  venue: { name: string; city?: { name: string } };
}

export function ReviewsGrid({ reviews }: { reviews: Review[] }) {
  return (
    <div className="ds-scroll-row -mx-5 px-5 sm:-mx-8 sm:px-8">
      {reviews.slice(0, 6).map((review, i) => (
        <motion.blockquote
          key={review.id}
          variants={fadeUp}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, margin: '-40px' }}
          custom={i}
          className="w-[300px] shrink-0 snap-start border border-border bg-card p-6 sm:w-[340px]"
        >
          <p className="mb-1 font-display text-3xl leading-none text-primary/40">&ldquo;</p>
          {review.title && (
            <p className="mb-2 font-display text-lg leading-snug text-foreground">{review.title}</p>
          )}
          <p className="ds-body-sm mb-6 line-clamp-4">{review.comment}</p>
          <footer className="border-t border-border pt-4">
            <cite className="not-italic">
              <p className="text-sm font-medium text-foreground">
                {review.user.firstName} {review.user.lastName}
              </p>
              <p className="text-xs uppercase tracking-wider text-subtle">
                {review.venue.name}
                {review.venue.city?.name && ` · ${review.venue.city.name}`}
              </p>
            </cite>
          </footer>
        </motion.blockquote>
      ))}
    </div>
  );
}

export function ReviewsSection({ reviews }: { reviews: Review[] }) {
  if (reviews.length === 0) return null;

  return (
    <Section>
      <Container>
        <SectionHeader
          index="05"
          label="Guest notes"
          title="What people said"
          description="Unedited reviews from real bookings."
        />
        <ReviewsGrid reviews={reviews} />
      </Container>
    </Section>
  );
}
