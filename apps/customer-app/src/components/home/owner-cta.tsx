import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { motion } from 'framer-motion';
import { Container, Section, Button } from '@/components/design-system';
import { fadeUp } from '@/lib/motion';

export function OwnerCtaSection() {
  return (
    <Section className="border-t border-border">
      <Container>
        <motion.div
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, margin: '-60px' }}
          variants={fadeUp}
          className="grid items-center gap-10 border border-border bg-card p-8 md:grid-cols-2 md:gap-16 md:p-12 lg:p-16"
        >
          <div>
            <p className="ds-section-label">For venue owners</p>
            <div className="ds-rule-accent mb-5" />
            <h2 className="ds-heading-lg mb-4">
              List your hall.
              <br />
              Reach planners directly.
            </h2>
            <p className="ds-body max-w-md">
              150+ partners across India. No listing fee — you pay only when bookings come through.
            </p>
          </div>
          <div className="flex flex-col items-start gap-6 md:items-end md:text-right">
            <div className="space-y-1 font-display text-4xl text-primary md:text-5xl">150+</div>
            <p className="max-w-xs text-sm text-muted-foreground md:text-right">
              verified venue partners already on the platform
            </p>
            <Link to="/for-owners">
              <Button size="lg" className="gap-2">
                List your venue <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
          </div>
        </motion.div>
      </Container>
    </Section>
  );
}
