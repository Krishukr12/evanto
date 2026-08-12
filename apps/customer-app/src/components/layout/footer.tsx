import { Link } from 'react-router-dom';
import { Container } from '@/components/design-system';

export function Footer() {
  return (
    <footer className="border-t border-border bg-surface">
      <Container className="py-14 md:py-16">
        <div className="grid gap-12 md:grid-cols-2">
          <div>
            <p className="font-display text-2xl text-foreground">
              Evanto
            </p>
            <p className="mt-4 max-w-sm ds-body-sm">
              A curated directory of celebration spaces across India. No clutter — just venues that show up ready for your event.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-8 sm:grid-cols-3">
            <div>
              <p className="mb-3 text-[11px] font-medium uppercase tracking-[0.15em] text-muted-foreground">Explore</p>
              <ul className="space-y-2 text-sm">
                {[
                  { href: '/venues', label: 'Venues' },
                  { href: '/businesses', label: 'Businesses' },
                  { href: '/cities', label: 'Cities' },
                  { href: '/blog', label: 'Journal' },
                ].map((l) => (
                  <li key={l.href}>
                    <Link to={l.href} className="text-muted-foreground transition-colors hover:text-foreground">
                      {l.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <p className="mb-3 text-[11px] font-medium uppercase tracking-[0.15em] text-muted-foreground">Company</p>
              <ul className="space-y-2 text-sm">
                {[
                  { href: '/for-owners', label: 'List a venue' },
                  { href: '/login', label: 'Sign in' },
                  { href: '/register', label: 'Create account' },
                ].map((l) => (
                  <li key={l.href}>
                    <Link to={l.href} className="text-muted-foreground transition-colors hover:text-foreground">
                      {l.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
            <div className="col-span-2 sm:col-span-1">
              <p className="mb-3 text-[11px] font-medium uppercase tracking-[0.15em] text-muted-foreground">Locale</p>
              <p className="text-sm text-muted-foreground">English · ₹ INR</p>
            </div>
          </div>
        </div>
        <div className="ds-rule mt-12" />
        <p className="mt-6 text-xs text-subtle">© {new Date().getFullYear()} Evanto</p>
      </Container>
    </footer>
  );
}
