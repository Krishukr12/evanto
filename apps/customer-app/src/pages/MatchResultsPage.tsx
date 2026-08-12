import { Link, useLocation, Navigate } from 'react-router-dom';
import { Header } from '@/components/layout/header';
import { Footer } from '@/components/layout/footer';
import { Container } from '@/components/design-system';

type MatchState = {
  match: {
    lead: { id: string; leadNumber: string; status: string };
    suggestions: {
      matchMode?: string;
      preferredCity?: string | null;
      candidateCount?: number;
      items: Array<{
        score: number;
        reasons: string[];
        business: {
          id: string;
          businessName: string;
          slug: string;
          city: string;
          capacityMax?: number | null;
          basePrice?: number | string | null;
          rating?: number | null;
        };
      }>;
    } | null;
  };
};

export function MatchResultsPage() {
  const location = useLocation();
  const state = location.state as MatchState | null;
  if (!state?.match) {
    return <Navigate to="/" replace />;
  }

  const { lead, suggestions } = state.match;
  const items = suggestions?.items || [];

  return (
    <div className="flex min-h-screen flex-col">
      <Header />
      <main className="flex-1 border-b border-border py-10 md:py-14">
        <Container>
          <p className="ds-section-label">Your matches</p>
          <div className="ds-rule-accent mb-6" />
          <h1 className="ds-heading-lg mb-3">Venues ranked for your event</h1>
          <p className="ds-body mb-2 max-w-2xl">
            Reference <span className="font-semibold text-foreground">{lead.leadNumber}</span>. A
            Booking Concierge can call you to shortlist and book — explore options below.
          </p>
          {suggestions?.preferredCity ? (
            <p className="mb-8 text-sm text-subtle">
              Preferring {suggestions.preferredCity}
              {suggestions.matchMode === 'all' ? ' · nationwide fallback' : ''}
              {suggestions.candidateCount != null
                ? ` · ${suggestions.candidateCount} candidates scored`
                : ''}
            </p>
          ) : (
            <div className="mb-8" />
          )}

          {items.length === 0 ? (
            <div className="ds-card p-10 text-center">
              <p className="font-display text-lg text-foreground">No ranked venues yet</p>
              <p className="mx-auto mt-2 max-w-sm text-sm text-subtle">
                Your enquiry is with our team — they will suggest options shortly.
              </p>
              <Link
                to="/venues"
                className="mt-5 inline-block text-xs font-medium uppercase tracking-wider text-primary hover:text-primary/80"
              >
                Browse all venues
              </Link>
            </div>
          ) : (
            <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {items.map((item) => (
                <li key={item.business.id} className="ds-card-interactive flex flex-col p-5">
                  <div className="flex items-start justify-between gap-3">
                    <h2 className="font-display text-lg leading-snug text-foreground">
                      {item.business.businessName}
                    </h2>
                    <span className="shrink-0 rounded-full bg-primary/10 px-2.5 py-1 text-[11px] font-bold tabular-nums text-primary">
                      {item.score}% match
                    </span>
                  </div>
                  <p className="mt-1.5 text-sm text-subtle">
                    {item.business.city}
                    {item.business.capacityMax
                      ? ` · up to ${item.business.capacityMax} guests`
                      : ''}
                    {item.business.basePrice != null
                      ? ` · ₹${Number(item.business.basePrice).toLocaleString('en-IN')}`
                      : ''}
                  </p>
                  {item.reasons.length > 0 ? (
                    <p className="mt-3 flex flex-wrap gap-1.5">
                      {item.reasons.map((r) => (
                        <span
                          key={r}
                          className="bg-muted px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide text-subtle"
                        >
                          {r}
                        </span>
                      ))}
                    </p>
                  ) : null}
                  <div className="mt-auto flex items-center gap-3 pt-5">
                    <Link
                      to={`/businesses/${item.business.slug}/book`}
                      className="inline-flex h-9 items-center border border-primary bg-primary px-4 text-[11px] font-medium uppercase tracking-wider text-primary-foreground transition-colors duration-normal hover:border-primary-hover hover:bg-primary-hover"
                    >
                      Request booking
                    </Link>
                    <Link
                      to={`/businesses/${item.business.slug}`}
                      className="text-xs font-medium uppercase tracking-wider text-muted-foreground transition-colors hover:text-foreground"
                    >
                      View venue
                    </Link>
                  </div>
                </li>
              ))}
            </ul>
          )}

          <p className="mt-10 text-center text-sm text-subtle">
            Prefer browsing?{' '}
            <Link to="/venues" className="font-medium text-primary">
              Search all venues
            </Link>
          </p>
        </Container>
      </main>
      <Footer />
    </div>
  );
}
