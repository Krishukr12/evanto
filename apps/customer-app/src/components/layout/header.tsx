import { Link, NavLink } from 'react-router-dom';
import { useState } from 'react';
import { Menu, X } from 'lucide-react';
import { Container, Logo } from '@/components/design-system';
import { useAuth } from '@/lib/auth';
import { DASHBOARD_URL } from '@/lib/dashboard-url';
import { cn } from '@venue-manager/ui';

const NAV = [
  { href: '/venues', label: 'Venues' },
  { href: '/businesses', label: 'Businesses' },
  { href: '/cities', label: 'Cities' },
  { href: '/blog', label: 'Journal' },
  { href: '/for-owners', label: 'List a venue' },
];

const AUTH_NAV = { href: `${DASHBOARD_URL}/events`, label: 'My Events' };

interface HeaderProps {
  showSearch?: boolean;
}

export function Header({ showSearch: _showSearch = false }: HeaderProps) {
  const { user, logout, isLoading } = useAuth();
  const [open, setOpen] = useState(false);

  return (
    <header className="sticky top-0 z-50 border-b border-border bg-background/95 backdrop-blur-sm">
      <Container className="flex h-16 items-center justify-between md:h-[4.25rem]">
        <Logo className="md:text-[1.35rem]" />

        <nav className="hidden items-center gap-8 lg:flex">
          {NAV.map((item) => (
            <NavLink
              key={item.href}
              to={item.href}
              className={({ isActive }) =>
                cn('ds-nav-link', isActive && 'text-foreground')
              }
            >
              {item.label}
            </NavLink>
          ))}
          {user && (
            <Link to={AUTH_NAV.href} className="ds-nav-link font-medium text-primary hover:text-primary/80">
              {AUTH_NAV.label}
            </Link>
          )}
        </nav>

        <div className="flex items-center gap-4">
          {!isLoading && user ? (
            <>
              <Link
                to={`${DASHBOARD_URL}/events`}
                className="hidden text-[13px] font-medium uppercase tracking-wider text-primary transition-colors hover:text-primary/80 sm:block lg:hidden"
              >
                My Events
              </Link>
              <button
                type="button"
                onClick={() => void logout()}
                className="text-[13px] font-medium uppercase tracking-wider text-muted-foreground transition-colors hover:text-foreground"
              >
                Sign out
              </button>
            </>
          ) : (
            <Link
              to="/login"
              className="hidden border border-foreground px-4 py-2 text-[12px] font-medium uppercase tracking-wider text-foreground transition-colors duration-normal hover:bg-foreground hover:text-background sm:inline-block"
            >
              Sign in
            </Link>
          )}
          <button
            type="button"
            className="-mr-1 flex h-10 w-10 items-center justify-center text-foreground lg:hidden"
            onClick={() => setOpen((v) => !v)}
            aria-label={open ? 'Close menu' : 'Open menu'}
          >
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </Container>

      <div className={cn('border-t border-border bg-background lg:hidden', !open && 'hidden')}>
        <Container className="flex flex-col gap-0.5 py-4">
          {NAV.map((item) => (
            <NavLink
              key={item.href}
              to={item.href}
              onClick={() => setOpen(false)}
              className={({ isActive }) =>
                cn(
                  'py-2.5 font-body text-sm font-medium transition-colors',
                  isActive ? 'text-primary' : 'text-foreground hover:text-primary',
                )
              }
            >
              {item.label}
            </NavLink>
          ))}
          {user && (
            <Link
              to={`${DASHBOARD_URL}/events`}
              onClick={() => setOpen(false)}
              className="py-2.5 font-body text-sm font-medium text-primary"
            >
              My Events
            </Link>
          )}
          {!user && (
            <Link
              to="/login"
              onClick={() => setOpen(false)}
              className="mt-3 border border-foreground py-2.5 text-center text-xs font-medium uppercase tracking-wider transition-colors hover:bg-foreground hover:text-background"
            >
              Sign in
            </Link>
          )}
        </Container>
      </div>
    </header>
  );
}
