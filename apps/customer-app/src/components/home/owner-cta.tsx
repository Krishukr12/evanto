import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { motion } from 'framer-motion';
import { Container, Button } from '@/components/design-system';
import { fadeUp } from '@/lib/motion';

export function OwnerCtaSection() {
  return (
    <section className="bg-forest text-forest-foreground">
      <Container className="grid items-center gap-10 py-[70px] md:grid-cols-2 md:gap-16 md:py-[100px]">
        <motion.div
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, margin: '-60px' }}
          variants={fadeUp}
        >
          <p className="mb-4 font-mono text-[10px] font-medium uppercase tracking-[0.2em] text-gold-soft">
            For venue owners
          </p>
          <h2 className="font-display text-[2.75rem] font-semibold leading-[0.95] tracking-[-0.04em] md:text-[4rem]">
            List your hall.
            <br />
            Reach planners <em className="text-gold-soft">directly</em>.
          </h2>
          <p className="mt-6 max-w-[340px] leading-[1.7] text-forest-muted">
            150+ partners across India. No listing fee — you pay only when bookings come through.
          </p>
          <Link to="/for-owners" className="mt-8 inline-block">
            <Button
              size="lg"
              className="gap-2 border-gold-soft bg-gold-soft text-forest hover:border-gold hover:bg-gold"
            >
              List your venue <ArrowRight className="h-4 w-4" />
            </Button>
          </Link>
        </motion.div>
        <motion.div
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, margin: '-60px' }}
          variants={fadeUp}
          className="md:text-right"
        >
          <p className="font-display text-6xl font-semibold text-gold-soft md:text-7xl">150+</p>
          <p className="mt-3 text-sm text-forest-muted md:ml-auto md:max-w-xs">
            verified venue partners already on the platform
          </p>
        </motion.div>
      </Container>
    </section>
  );
}
