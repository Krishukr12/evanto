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
    <header className="sticky top-0 z-50 h-[76px] border-b border-border bg-[rgba(255,253,248,0.94)] backdrop-blur-[14px]">
      <Container className="flex h-full items-center gap-8 lg:gap-14">
        <Logo />

        <nav className="hidden flex-1 items-center gap-[30px] lg:flex">
          {NAV.map((item) => (
            <NavLink
              key={item.href}
              to={item.href}
              className={({ isActive }) =>
                cn(
                  'relative py-7 text-sm text-muted-foreground transition-colors duration-normal hover:text-foreground',
                  isActive &&
                    'text-foreground after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:bg-primary',
                )
              }
            >
              {item.label}
            </NavLink>
          ))}
          {user && (
            <Link to={AUTH_NAV.href} className="ds-nav-link font-medium text-primary hover:text-primary-hover">
              {AUTH_NAV.label}
            </Link>
          )}
        </nav>

        <div className="ml-auto flex items-center gap-5">
          {!isLoading && user ? (
            <>
              <Link
                to={`${DASHBOARD_URL}/events`}
                className="hidden text-sm text-foreground sm:block lg:hidden"
              >
                My Events
              </Link>
              <button
                type="button"
                onClick={() => void logout()}
                className="text-sm text-muted-foreground transition-colors hover:text-foreground"
              >
                Sign out
              </button>
            </>
          ) : (
            <Link
              to="/login"
              className="hidden items-center gap-2 text-sm text-foreground sm:inline-flex"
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

      <div
        className={cn(
          'absolute left-0 right-0 top-[75px] z-50 border-b border-border bg-card lg:hidden',
          !open && 'hidden',
        )}
      >
        <Container className="flex flex-col items-start gap-1 py-5">
          {NAV.map((item) => (
            <NavLink
              key={item.href}
              to={item.href}
              onClick={() => setOpen(false)}
              className={({ isActive }) =>
                cn(
                  'py-2 font-body text-sm transition-colors',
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
              className="py-2 font-body text-sm font-medium text-primary"
            >
              My Events
            </Link>
          )}
          {!user && (
            <Link
              to="/login"
              onClick={() => setOpen(false)}
              className="mt-2 py-2 text-sm font-semibold text-primary"
            >
              Sign in
            </Link>
          )}
        </Container>
      </div>
    </header>
  );
}
