import { Link } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { ArrowUpRight, Bell, CalendarDays, CreditCard, RefreshCw } from 'lucide-react';
import { StatusBadge } from '@venue-manager/ui';
import { Button } from '@/components/design-system';
import { useAuth } from '@/lib/auth';
import {
  fetchCustomerDashboard,
  venueLabel,
  type CustomerDashboardData,
} from '@/lib/customer';

export function CustomerOverviewPage() {
  const { user } = useAuth();
  const [data, setData] = useState<CustomerDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await fetchCustomerDashboard());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load dashboard');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="ds-eyebrow">Overview</p>
          <h1 className="mt-2 font-display text-4xl font-semibold tracking-tight text-foreground md:text-5xl">
            Welcome back, <em className="text-primary">{user?.firstName}</em>
          </h1>
          <p className="ds-body mt-2 max-w-xl">
            Track upcoming celebrations, payments, and Event Command Center updates.
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => void load()} className="gap-2">
            <RefreshCw className="h-4 w-4" />
            Refresh
          </Button>
          <Link to="/venues">
            <Button>Browse venues</Button>
          </Link>
        </div>
      </div>

      {loading ? (
        <div className="ds-panel px-6 py-12 text-center text-sm text-muted-foreground">
          Loading your dashboard…
        </div>
      ) : error ? (
        <div className="rounded-card border border-destructive/30 bg-destructive/5 px-6 py-12 text-center text-sm text-destructive">
          {error}
        </div>
      ) : data ? (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            {[
              {
                label: 'Upcoming events',
                value: data.attention.upcomingCount,
                icon: CalendarDays,
                href: '/app/events',
              },
              {
                label: 'Pending payment',
                value: data.attention.pendingPayment,
                icon: CreditCard,
                href: '/app/events',
              },
              {
                label: 'Unread updates',
                value: data.attention.unreadNotifications,
                icon: Bell,
                href: '/app/events',
              },
            ].map((card) => (
              <Link
                key={card.label}
                to={card.href}
                className="ds-card-stat transition-all duration-normal hover:-translate-y-0.5 hover:shadow-card-hover"
              >
                <div className="flex items-start justify-between">
                  <p className="ds-stat-label">{card.label}</p>
                  <card.icon className="h-4 w-4 text-primary" strokeWidth={1.75} />
                </div>
                <p className="mt-3 font-display text-3xl text-foreground">{card.value}</p>
              </Link>
            ))}
          </div>

          <div className="grid gap-6 lg:grid-cols-5">
            <section className="ds-panel lg:col-span-3">
              <div className="ds-panel-header">
                <h2 className="ds-panel-title">Upcoming events</h2>
                <Link
                  to="/app/events"
                  className="text-xs font-medium uppercase tracking-wider text-primary hover:text-primary/80"
                >
                  View all
                </Link>
              </div>
              <div className="divide-y divide-border">
                {data.upcomingEvents.length === 0 ? (
                  <p className="px-5 py-10 text-center text-sm text-muted-foreground">
                    No upcoming events. Book a venue to open your Event Command Center.
                  </p>
                ) : (
                  data.upcomingEvents.map((b) => (
                    <Link
                      key={b.id}
                      to={`/app/events/${b.id}`}
                      className="flex items-center justify-between gap-3 px-5 py-3.5 transition hover:bg-muted/40"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-foreground">
                          {venueLabel(b)}
                        </p>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          {b.bookingNumber} ·{' '}
                          {new Date(b.eventDate).toLocaleDateString('en-IN', {
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric',
                          })}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <StatusBadge status={b.status} />
                        <ArrowUpRight className="h-4 w-4 text-muted-foreground" />
                      </div>
                    </Link>
                  ))
                )}
              </div>
            </section>

            <section className="ds-panel lg:col-span-2">
              <div className="ds-panel-header">
                <h2 className="ds-panel-title">Recent updates</h2>
              </div>
              <ul className="divide-y divide-border">
                {data.notifications.length === 0 ? (
                  <li className="px-5 py-10 text-center text-sm text-muted-foreground">
                    No notifications yet
                  </li>
                ) : (
                  data.notifications.slice(0, 6).map((n) => (
                    <li key={n.id} className="px-5 py-3">
                      <p className="text-sm font-medium text-foreground">{n.title}</p>
                      <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">{n.message}</p>
                    </li>
                  ))
                )}
              </ul>
            </section>
          </div>

          {data.recentBookings.length > 0 ? (
            <section className="ds-panel">
              <div className="ds-panel-header">
                <h2 className="ds-panel-title">Recent bookings</h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[640px] text-left text-sm">
                  <thead className="border-b border-border bg-muted/40 text-[11px] uppercase tracking-[0.12em] text-muted-foreground">
                    <tr>
                      <th className="px-5 py-3 font-semibold">Booking</th>
                      <th className="px-5 py-3 font-semibold">Venue</th>
                      <th className="px-5 py-3 font-semibold">Date</th>
                      <th className="px-5 py-3 font-semibold">Status</th>
                      <th className="px-5 py-3 font-semibold" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {data.recentBookings.map((b) => (
                      <tr key={b.id}>
                        <td className="px-5 py-3 font-medium">{b.bookingNumber}</td>
                        <td className="px-5 py-3">{venueLabel(b)}</td>
                        <td className="px-5 py-3 text-muted-foreground">
                          {new Date(b.eventDate).toLocaleDateString('en-IN')}
                        </td>
                        <td className="px-5 py-3">
                          <StatusBadge status={b.status} />
                        </td>
                        <td className="px-5 py-3 text-right">
                          <Link
                            to={`/app/events/${b.id}`}
                            className="text-xs font-medium uppercase tracking-wider text-primary hover:text-primary/80"
                          >
                            Open
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          ) : null}
        </>
      ) : null}
    </div>
  );
}
