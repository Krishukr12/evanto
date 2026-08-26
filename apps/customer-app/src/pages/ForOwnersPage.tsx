import { Link } from 'react-router-dom';
import { ArrowRight, TrendingUp, Calendar, BarChart3 } from 'lucide-react';
import { Header } from '@/components/layout/header';
import { Footer } from '@/components/layout/footer';
import { Container, Section, Button } from '@/components/design-system';

const benefits = [
  { icon: TrendingUp, title: 'More bookings', desc: 'Reach thousands of event planners searching for venues daily.' },
  { icon: Calendar, title: 'Easy management', desc: 'Manage availability, pricing, and bookings from one dashboard.' },
  { icon: BarChart3, title: 'Analytics', desc: 'Track performance, revenue, and guest reviews in real time.' },
];

export function ForOwnersPage() {
  return (
    <div className="flex min-h-screen flex-col">
      <Header />

      <Section className="border-b border-border pt-12">
        <Container>
          <div className="grid items-end gap-10 md:grid-cols-2 md:gap-16">
            <div>
              <p className="ds-section-label">For venue owners</p>
              <h1 className="ds-heading-xl mb-4">
                List your hall.
                <br />
                Fill your <em className="text-primary">calendar</em>.
              </h1>
              <p className="ds-body max-w-md">
                Join 150+ venue partners across India. Get discovered by couples, corporates, and event planners.
              </p>
            </div>
            <div className="md:text-right">
              <Link to="http://localhost:3001" target="_blank">
                <Button size="lg" className="gap-2">
                  Owner portal <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
            </div>
          </div>
        </Container>
      </Section>

      <Section>
        <Container>
          <div className="grid gap-6 sm:grid-cols-3">
            {benefits.map(({ icon: Icon, title, desc }) => (
              <div key={title} className="border-l border-primary bg-card p-8">
                <Icon className="mb-6 h-5 w-5 text-primary" strokeWidth={1.5} />
                <h3 className="mb-2 font-display text-xl font-semibold text-foreground">{title}</h3>
                <p className="ds-body-sm">{desc}</p>
              </div>
            ))}
          </div>
        </Container>
      </Section>

      <Footer />
    </div>
  );
}
