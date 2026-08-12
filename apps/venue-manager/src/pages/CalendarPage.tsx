import { useEffect, useMemo, useState } from 'react';
import { StatusBadge } from '@venue-manager/ui';
import { CrmPageFrame } from '@/components/crm-page-frame';
import { formatSaasApiError } from '@/lib/saas-errors';
import { useVenue } from '@/lib/venue-context';
import { fetchOwnerCalendar, setBusinessAvailability } from '@/lib/owner';

function monthBounds(base = new Date()) {
  const from = new Date(base.getFullYear(), base.getMonth(), 1);
  const to = new Date(base.getFullYear(), base.getMonth() + 1, 0);
  return {
    from: from.toISOString(),
    to: to.toISOString(),
    label: from.toLocaleString('en-IN', { month: 'long', year: 'numeric' }),
  };
}

export function CalendarPage() {
  const { businessIdParam, isAllVenues, selectedId, venues } = useVenue();
  const [cursor, setCursor] = useState(() => new Date());
  const bounds = useMemo(() => monthBounds(cursor), [cursor]);
  const [bookings, setBookings] = useState<Array<Record<string, unknown>>>([]);
  const [availability, setAvailability] = useState<Array<Record<string, unknown>>>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const blockVenueId = businessIdParam || venues[0]?.id || '';

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchOwnerCalendar(bounds.from, bounds.to, businessIdParam);
      setBookings(data.bookings);
      setAvailability(data.availability);
    } catch (err) {
      setError(formatSaasApiError(err, 'Failed to load calendar'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bounds.from, bounds.to, businessIdParam]);

  const daysInMonth = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 0).getDate();
  const byDay = useMemo(() => {
    const map = new Map<number, Array<Record<string, unknown>>>();
    for (const b of bookings) {
      const d = new Date(String(b.eventDate)).getDate();
      const list = map.get(d) || [];
      list.push(b);
      map.set(d, list);
    }
    return map;
  }, [bookings]);

  const blocked = useMemo(() => {
    const set = new Set<number>();
    for (const a of availability) {
      if (a.isAvailable === false) set.add(new Date(String(a.date)).getDate());
    }
    return set;
  }, [availability]);

  const toggleBlock = async (day: number) => {
    if (isAllVenues || !blockVenueId) {
      setError('Select a single venue in the top bar to block dates.');
      return;
    }
    const date = new Date(cursor.getFullYear(), cursor.getMonth(), day).toISOString().slice(0, 10);
    const currentlyBlocked = blocked.has(day);
    try {
      await setBusinessAvailability(blockVenueId, { date, isAvailable: currentlyBlocked });
      await load();
    } catch (err) {
      setError(formatSaasApiError(err, 'Failed to update availability'));
    }
  };

  return (
    <CrmPageFrame
      eyebrow="CRM"
      title="Calendar"
      featureKey="module.calendar"
      subtitle={`${bounds.label} — bookings and blocked dates${selectedId !== 'all' ? '' : ' across venues'}.`}
      onRefresh={() => void load()}
      actions={
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className="h-10 rounded-xl border border-[hsl(var(--ws-surface-muted))] px-3 text-sm"
            onClick={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() - 1, 1))}
          >
            Prev
          </button>
          <button
            type="button"
            className="h-10 rounded-xl border border-[hsl(var(--ws-surface-muted))] px-3 text-sm"
            onClick={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1))}
          >
            Next
          </button>
        </div>
      }
    >
      {isAllVenues ? (
        <p className="text-sm text-[hsl(var(--ws-ink-muted))]">
          Viewing all venues. Switch to one venue in the top bar to block or unblock dates.
        </p>
      ) : null}
      {error ? <p className="text-sm text-red-600">{error}</p> : null}
      {loading ? (
        <p className="ws-card px-6 py-12 text-center text-sm text-slate-500">Loading calendar…</p>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7">
          {Array.from({ length: daysInMonth }, (_, i) => i + 1).map((day) => {
            const events = byDay.get(day) || [];
            const isBlocked = blocked.has(day);
            return (
              <div
                key={day}
                className={`ws-card p-3 ${isBlocked ? 'border-red-200 bg-red-50/40' : ''}`}
              >
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-sm font-semibold text-[hsl(var(--ws-ink))]">{day}</span>
                  <button
                    type="button"
                    onClick={() => void toggleBlock(day)}
                    className="text-[11px] font-medium text-[hsl(var(--ws-secondary))] hover:text-[hsl(var(--ws-primary))]"
                  >
                    {isBlocked ? 'Unblock' : 'Block'}
                  </button>
                </div>
                <div className="space-y-1">
                  {events.slice(0, 3).map((ev) => (
                    <div key={String(ev.id)} className="rounded-lg bg-[hsl(var(--ws-canvas))] px-2 py-1">
                      <p className="truncate text-[11px] font-medium text-[hsl(var(--ws-ink))]">
                        {String((ev.business as { businessName?: string } | undefined)?.businessName || '')}
                      </p>
                      <StatusBadge status={String(ev.status)} />
                    </div>
                  ))}
                  {events.length === 0 ? (
                    <p className="text-[11px] text-[hsl(var(--ws-ink-muted))]">—</p>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </CrmPageFrame>
  );
}
