import { Link } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { ArrowUpRight, CalendarDays, RefreshCw } from 'lucide-react';
import { EmptyState, StatusBadge } from '@venue-manager/ui';
import { Button } from '@/components/design-system';
import {
  fetchCustomerEvents,
  formatMoney,
  type CustomerEventListItem,
} from '@/lib/customer';

export function CustomerEventsPage() {
  const [events, setEvents] = useState<CustomerEventListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      setEvents(await fetchCustomerEvents());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load events');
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
          <p className="ds-eyebrow">My Events</p>
          <h1 className="mt-2 font-display text-3xl text-foreground md:text-4xl">
            Event Command Center
          </h1>
          <p className="ds-body mt-2 max-w-xl">
            Manage timelines, payments, and tasks for every celebration you have booked.
          </p>
        </div>
        <Button variant="outline" onClick={() => void load()} className="gap-2">
          <RefreshCw className="h-4 w-4" />
          Refresh
        </Button>
      </div>

      {loading ? (
        <div className="ds-panel px-6 py-12 text-center text-sm text-muted-foreground">
          Loading events…
        </div>
      ) : error ? (
        <div className="rounded-card border border-destructive/30 bg-destructive/5 px-6 py-12 text-center text-sm text-destructive">
          {error}
          <div className="mt-4">
            <Button variant="outline" onClick={() => void load()}>
              Retry
            </Button>
          </div>
        </div>
      ) : events.length === 0 ? (
        <EmptyState
          title="No events yet"
          description="When you confirm a venue booking, your event dashboard appears here."
          icon={<CalendarDays className="h-6 w-6" />}
          action={
            <Link to="/venues">
              <Button>Browse venues</Button>
            </Link>
          }
        />
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {events.map((event) => (
            <Link
              key={event.id}
              to={`/app/events/${event.id}`}
              className="group ds-card-interactive overflow-hidden"
            >
              <div className="aspect-[16/10] bg-muted">
                {event.imageUrl ? (
                  <img
                    src={event.imageUrl}
                    alt=""
                    className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                  />
                ) : (
                  <div className="flex h-full items-center justify-center text-muted-foreground">
                    <CalendarDays className="h-8 w-8" strokeWidth={1.5} />
                  </div>
                )}
              </div>
              <div className="space-y-3 p-5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate font-display text-base text-foreground">{event.eventName}</p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {event.venueName} · {event.daysRemaining} days left
                    </p>
                  </div>
                  <ArrowUpRight className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground transition-colors group-hover:text-primary" />
                </div>
                <div className="flex items-center justify-between gap-2">
                  <StatusBadge status={event.bookingStatus} />
                  <p className="text-xs font-medium text-foreground">{formatMoney(event.totalAmount)}</p>
                </div>
                <p className="text-xs text-muted-foreground">
                  {new Date(event.eventDate).toLocaleDateString('en-IN', {
                    weekday: 'short',
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric',
                  })}{' '}
                  · {event.guestCount} guests
                </p>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
