import { ShieldCheck, MessageCircle, BadgeCheck } from 'lucide-react';
import { Container, Section } from '@/components/design-system';

const POINTS = [
  {
    icon: BadgeCheck,
    title: 'Verified businesses',
    body: 'Real teams, real spaces, checked by Evanto.',
  },
  {
    icon: MessageCircle,
    title: 'Honest reviews',
    body: 'Experiences from people who have been there.',
  },
  {
    icon: ShieldCheck,
    title: 'Direct connection',
    body: 'No middlemen. Just a better conversation.',
  },
];

export function TrustSection() {
  return (
    <Section>
      <Container className="grid gap-12 lg:grid-cols-[1fr_2fr] lg:gap-20">
        <div>
          <p className="ds-eyebrow mb-4">A little more certainty</p>
          <h2 className="ds-heading-lg">Plan with confidence.</h2>
        </div>
        <div className="grid gap-6 sm:grid-cols-3 sm:gap-[22px]">
          {POINTS.map(({ icon: Icon, title, body }) => (
            <div key={title} className="border-l border-primary pl-[18px]">
              <Icon className="mb-6 h-5 w-5 text-primary" strokeWidth={1.5} />
              <b className="block font-display text-xl font-semibold text-foreground">{title}</b>
              <small className="mt-2 block text-[11px] leading-relaxed text-muted-foreground">
                {body}
              </small>
            </div>
          ))}
        </div>
      </Container>
    </Section>
  );
}
