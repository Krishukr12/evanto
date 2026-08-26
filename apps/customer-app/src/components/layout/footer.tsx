import { Link } from 'react-router-dom';
import { Container, Logo } from '@/components/design-system';

export function Footer() {
  return (
    <footer className="border-t border-border">
      <Container className="grid items-end gap-8 py-10 pb-24 md:grid-cols-3 md:py-12 md:pb-[100px]">
        <div>
          <Logo />
          <p className="mt-4 max-w-xs text-[11px] leading-relaxed text-muted-foreground">
            A curated directory of celebration spaces across India. No clutter — just venues that
            show up ready for your event.
          </p>
        </div>
        <div className="flex flex-wrap gap-[18px] md:justify-center">
          {[
            { href: '/venues', label: 'Venues' },
            { href: '/businesses', label: 'Businesses' },
            { href: '/cities', label: 'Cities' },
            { href: '/blog', label: 'Journal' },
            { href: '/for-owners', label: 'List a venue' },
          ].map((l) => (
            <Link
              key={l.href}
              to={l.href}
              className="text-[11px] text-muted-foreground transition-colors hover:text-foreground"
            >
              {l.label}
            </Link>
          ))}
        </div>
        <p className="text-[10px] text-muted-foreground md:text-right">
          English · ₹ INR
          <br />© {new Date().getFullYear()} Evanto
        </p>
      </Container>
    </footer>
  );
}
