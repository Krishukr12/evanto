import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { Container, Section, SectionHeader } from '@/components/design-system';

const CATEGORIES = [
  {
    href: '/venues?query=wedding',
    icon: '◒',
    title: 'Weddings',
    subtitle: 'For the beginning of forever',
    tone: 'bg-[#e7e2d8]',
  },
  {
    href: '/venues?query=corporate',
    icon: '▦',
    title: 'Corporate events',
    subtitle: 'Made for big ideas',
    tone: 'bg-[#efe6d6]',
  },
  {
    href: '/venues?query=birthday',
    icon: '✦',
    title: 'Birthdays & parties',
    subtitle: 'A reason to gather',
    tone: 'bg-[#e2e8df]',
  },
  {
    href: '/venues?query=conference',
    icon: '⌁',
    title: 'Conferences',
    subtitle: 'Room for what\'s next',
    tone: 'bg-card',
  },
] as const;

export function CelebrationCategories() {
  return (
    <Section className="border-t border-border pt-[90px]">
      <Container>
        <SectionHeader
          label="Start with a feeling"
          title="What are you celebrating?"
          action={
            <Link to="/venues" className="ds-text-btn">
              Browse all <ArrowRight className="h-4 w-4" />
            </Link>
          }
        />
        <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
          {CATEGORIES.map((cat) => (
            <Link
              key={cat.title}
              to={cat.href}
              className={`flex min-h-[156px] flex-col justify-between border border-border p-6 text-left text-foreground transition-all duration-normal hover:-translate-y-1 hover:border-primary ${cat.tone}`}
            >
              <span className="self-end font-display text-[35px] leading-none text-primary">
                {cat.icon}
              </span>
              <span>
                <b className="mt-3.5 block text-[17px] font-semibold">{cat.title}</b>
                <small className="mt-1 block text-xs text-muted-foreground">{cat.subtitle}</small>
              </span>
            </Link>
          ))}
        </div>
      </Container>
    </Section>
  );
}
