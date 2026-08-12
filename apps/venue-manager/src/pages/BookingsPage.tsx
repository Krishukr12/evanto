import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  Loader2,
  Plus,
  Search,
  Users,
  Wallet,
  X,
  XCircle,
} from 'lucide-react';
import { StatusBadge, TablePagination, useClientPagination } from '@venue-manager/ui';
import { CrmPageFrame } from '@/components/crm-page-frame';
import { useEntitlements } from '@/lib/entitlement-context';
import { formatSaasApiError } from '@/lib/saas-errors';
import { useVenue } from '@/lib/venue-context';
import {
  createOwnerBooking,
  fetchOwnerBookings,
  formatMoney,
  ownerBookingAction,
  updateOwnerBooking,
  type OwnerBooking,
} from '@/lib/owner';

type Filter = 'NEEDS_YOU' | 'TODAY' | 'UPCOMING' | 'ALL';

const EVENT_TYPES = [
  'WEDDING',
  'RECEPTION',
  'BIRTHDAY',
  'CORPORATE',
  'CONFERENCE',
  'ENGAGEMENT',
  'ANNIVERSARY',
  'OTHER',
] as const;

const fieldClass =
  'mt-1.5 h-10 w-full rounded-xl border border-[hsl(var(--ws-surface-muted))] bg-white px-3 text-sm text-[hsl(var(--ws-ink))] outline-none transition focus:border-emerald-400 focus:ring-2 focus:ring-emerald-100';
const labelClass =
  'text-[11px] font-semibold uppercase tracking-[0.12em] text-[hsl(var(--ws-ink-muted))]';

function eventLabel(type: string) {
  return type.replace(/_/g, ' ');
}

function startOfDay(d: Date) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

function eventDay(iso: string) {
  return startOfDay(new Date(iso));
}

function isNeedsYou(b: OwnerBooking) {
  return b.status === 'PENDING_OWNER_APPROVAL' || b.status === 'INQUIRY';
}

function isUpcoming(b: OwnerBooking) {
  if (['CANCELLED', 'COMPLETED'].includes(b.status)) return false;
  return eventDay(b.eventDate).getTime() >= startOfDay(new Date()).getTime();
}

function isToday(b: OwnerBooking) {
  return eventDay(b.eventDate).getTime() === startOfDay(new Date()).getTime();
}

function formatEventDate(iso: string) {
  return new Date(iso).toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function whenHint(b: OwnerBooking): 'Today' | 'Tomorrow' | null {
  const today = startOfDay(new Date());
  const day = eventDay(b.eventDate);
  const diff = Math.round((day.getTime() - today.getTime()) / (24 * 60 * 60 * 1000));
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Tomorrow';
  return null;
}

function statusHelper(status: string) {
  switch (status) {
    case 'INQUIRY':
      return 'Confirm if the date is available, or cancel if it is not.';
    case 'PENDING_OWNER_APPROVAL':
      return 'This customer booked online. Approve to confirm the date, or decline with a short reason.';
    case 'CONFIRMED':
      return 'Update payment when you receive money from the customer.';
    case 'PARTIALLY_PAID':
      return 'Mark fully paid when the balance is cleared, or note when the event starts.';
    case 'FULLY_PAID':
      return 'Mark when the event starts, then complete it after the day is done.';
    case 'IN_PROGRESS':
      return 'Mark completed once the event has finished.';
    case 'COMPLETED':
      return 'This booking is done — no further action needed.';
    case 'CANCELLED':
      return 'This booking was cancelled — no further action needed.';
    default:
      return 'Pick a clear next step below.';
  }
}

type NextAction = { label: string; to: string; tone?: 'primary' | 'danger' | 'muted' };

function nextActions(status: string): NextAction[] {
  switch (status) {
    case 'INQUIRY':
      return [
        { label: 'Confirm booking', to: 'CONFIRMED', tone: 'primary' },
        { label: 'Cancel', to: 'CANCELLED', tone: 'danger' },
      ];
    case 'CONFIRMED':
      return [
        { label: 'Mark partially paid', to: 'PARTIALLY_PAID', tone: 'primary' },
        { label: 'Mark fully paid', to: 'FULLY_PAID' },
        { label: 'Cancel', to: 'CANCELLED', tone: 'danger' },
      ];
    case 'PARTIALLY_PAID':
      return [
        { label: 'Mark fully paid', to: 'FULLY_PAID', tone: 'primary' },
        { label: 'Event started', to: 'IN_PROGRESS' },
        { label: 'Cancel', to: 'CANCELLED', tone: 'danger' },
      ];
    case 'FULLY_PAID':
      return [
        { label: 'Event started', to: 'IN_PROGRESS', tone: 'primary' },
        { label: 'Mark completed', to: 'COMPLETED' },
      ];
    case 'IN_PROGRESS':
      return [{ label: 'Mark completed', to: 'COMPLETED', tone: 'primary' }];
    default:
      return [];
  }
}

function emptyCopy(filter: Filter, hasQuery: boolean) {
  if (hasQuery) {
    return {
      title: 'No matching bookings',
      body: 'Try another name, phone, or booking number — or clear the search.',
    };
  }
  switch (filter) {
    case 'NEEDS_YOU':
      return {
        title: 'You’re all caught up',
        body: 'No bookings waiting on you. Online requests and inquiries will show up here.',
      };
    case 'TODAY':
      return {
        title: 'Nothing on today',
        body: 'No events scheduled for today’s date.',
      };
    case 'UPCOMING':
      return {
        title: 'No upcoming bookings',
        body: 'Future bookings will appear here once confirmed or still open.',
      };
    default:
      return {
        title: 'No bookings yet',
        body: 'Add a walk-in or phone booking, or wait for online requests that need your reply.',
      };
  }
}

export function BookingsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const focusId = searchParams.get('focus') || searchParams.get('id');
  const { venues, businessIdParam, selectedId, isAllVenues } = useVenue();
  const { canConsume, getUsage, refresh } = useEntitlements();
  const quotaOk = canConsume('bookings.monthly');
  const quota = getUsage('bookings.monthly');
  const approvedVenues = useMemo(
    () => venues.filter((b) => b.status === 'APPROVED'),
    [venues],
  );
  const [items, setItems] = useState<OwnerBooking[]>([]);
  const [filter, setFilter] = useState<Filter>('ALL');
  const [filterReady, setFilterReady] = useState(false);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actingId, setActingId] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [rejectNotes, setRejectNotes] = useState<Record<string, string>>({});
  const [showCreate, setShowCreate] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    businessId: '',
    eventType: 'WEDDING',
    eventDate: '',
    guestCount: '100',
    customerFirstName: '',
    customerLastName: '',
    customerPhone: '',
    customerEmail: '',
    quotedAmount: '',
    specialRequests: '',
    status: 'CONFIRMED' as 'INQUIRY' | 'CONFIRMED' | 'PENDING_OWNER_APPROVAL',
  });

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      setItems(await fetchOwnerBookings(businessIdParam));
    } catch (err) {
      setError(formatSaasApiError(err, 'Failed to load bookings'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [businessIdParam]);

  useEffect(() => {
    const preferred =
      (!isAllVenues && approvedVenues.find((b) => b.id === selectedId)?.id) ||
      approvedVenues[0]?.id ||
      '';
    if (preferred) setForm((f) => ({ ...f, businessId: preferred }));
  }, [selectedId, isAllVenues, approvedVenues]);

  useEffect(() => {
    if (focusId) setExpandedId(focusId);
  }, [focusId]);

  const counts = useMemo(() => {
    return {
      needsYou: items.filter(isNeedsYou).length,
      upcoming: items.filter(isUpcoming).length,
      today: items.filter(isToday).length,
      all: items.length,
    };
  }, [items]);

  // Smart default once data loads: Needs you if any, else Upcoming
  useEffect(() => {
    if (loading || filterReady) return;
    setFilter(counts.needsYou > 0 ? 'NEEDS_YOU' : 'UPCOMING');
    setFilterReady(true);
  }, [loading, filterReady, counts.needsYou]);

  const filtered = useMemo(() => {
    let list = [...items];
    if (filter === 'NEEDS_YOU') list = list.filter(isNeedsYou);
    else if (filter === 'UPCOMING') list = list.filter(isUpcoming);
    else if (filter === 'TODAY') list = list.filter(isToday);

    const q = query.trim().toLowerCase();
    if (q) {
      list = list.filter((b) => {
        const name = b.customer
          ? `${b.customer.firstName} ${b.customer.lastName}`.toLowerCase()
          : '';
        return (
          b.bookingNumber.toLowerCase().includes(q) ||
          name.includes(q) ||
          (b.customer?.phone || '').includes(q) ||
          (b.business?.businessName || '').toLowerCase().includes(q)
        );
      });
    }

    list.sort((a, b) => {
      const aAction = isNeedsYou(a) ? 0 : 1;
      const bAction = isNeedsYou(b) ? 0 : 1;
      if (aAction !== bAction) return aAction - bAction;
      return eventDay(a.eventDate).getTime() - eventDay(b.eventDate).getTime();
    });

    if (focusId) {
      const focused = list.find((b) => b.id === focusId);
      if (focused) return [focused, ...list.filter((b) => b.id !== focusId)];
      const fromAll = items.find((b) => b.id === focusId);
      if (fromAll) return [fromAll, ...list.filter((b) => b.id !== focusId)];
    }
    return list;
  }, [items, filter, query, focusId]);

  const { page, pageSize, total, pageItems, setPage } = useClientPagination(filtered, 8);

  useEffect(() => {
    setPage(1);
  }, [filter, query, setPage]);

  useEffect(() => {
    if (!focusId || loading) return;
    const el = document.getElementById(`booking-${focusId}`);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, [focusId, loading, pageItems]);

  useEffect(() => {
    if (!showCreate) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowCreate(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [showCreate]);

  const runAction = async (id: string, action: 'APPROVE' | 'REJECT') => {
    if (action === 'REJECT' && !rejectNotes[id]?.trim()) {
      setError('Add a short reason before declining.');
      setExpandedId(id);
      return;
    }
    setActingId(id);
    setError(null);
    try {
      await ownerBookingAction(id, action, { reason: rejectNotes[id]?.trim() });
      await load();
    } catch (err) {
      setError(formatSaasApiError(err, 'Action failed'));
    } finally {
      setActingId(null);
    }
  };

  const setStatus = async (id: string, status: string) => {
    setActingId(id);
    setError(null);
    try {
      await updateOwnerBooking(id, {
        status,
        cancelReason: status === 'CANCELLED' ? 'Cancelled by venue' : undefined,
      });
      await load();
    } catch (err) {
      setError(formatSaasApiError(err, 'Failed to update booking'));
    } finally {
      setActingId(null);
    }
  };

  const onCreate = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await createOwnerBooking({
        businessId: form.businessId,
        eventType: form.eventType,
        eventDate: form.eventDate,
        guestCount: Number(form.guestCount) || 1,
        customerFirstName: form.customerFirstName.trim(),
        customerLastName: form.customerLastName.trim() || undefined,
        customerPhone: form.customerPhone.trim(),
        customerEmail: form.customerEmail.trim() || undefined,
        quotedAmount: form.quotedAmount ? Number(form.quotedAmount) : undefined,
        specialRequests: form.specialRequests.trim() || undefined,
        status: form.status,
      });
      setShowCreate(false);
      setForm((f) => ({
        ...f,
        customerFirstName: '',
        customerLastName: '',
        customerPhone: '',
        customerEmail: '',
        quotedAmount: '',
        specialRequests: '',
        eventDate: '',
        status: 'CONFIRMED',
      }));
      setFilter('ALL');
      await load();
      await refresh();
    } catch (err) {
      setError(formatSaasApiError(err, 'Failed to create booking'));
    } finally {
      setSaving(false);
    }
  };

  const dismissFocus = () => {
    const next = new URLSearchParams(searchParams);
    next.delete('focus');
    next.delete('id');
    setSearchParams(next, { replace: true });
  };

  const empty = emptyCopy(filter, Boolean(query.trim()));

  return (
    <CrmPageFrame
      eyebrow="Bookings"
      title="Bookings"
      subtitle="See who needs a reply, what’s happening today, and what’s coming up."
      onRefresh={() => void load()}
      actions={
        <button
          type="button"
          onClick={() => setShowCreate(true)}
          disabled={!quotaOk}
          className="inline-flex h-10 items-center gap-2 rounded-xl bg-[hsl(var(--ws-primary))] px-4 text-sm font-semibold text-white hover:opacity-95 disabled:opacity-50"
          title={
            !quotaOk ? 'Monthly booking quota reached — upgrade to create more' : undefined
          }
        >
          <Plus className="h-4 w-4" />
          New booking
        </button>
      }
    >
      {!quotaOk ? (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          Monthly booking quota reached
          {quota && !quota.unlimited
            ? ` (${quota.used ?? '—'} of ${quota.limit ?? '—'} used)`
            : ''}
          . Upgrade your plan to create more bookings.
        </div>
      ) : null}

      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="grid flex-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {(
            [
              {
                key: 'NEEDS_YOU' as Filter,
                label: 'Needs you',
                value: counts.needsYou,
                hint: 'Approvals & inquiries',
              },
              {
                key: 'TODAY' as Filter,
                label: 'Today',
                value: counts.today,
                hint: 'Events today',
              },
              {
                key: 'UPCOMING' as Filter,
                label: 'Upcoming',
                value: counts.upcoming,
                hint: 'Future dates',
              },
              {
                key: 'ALL' as Filter,
                label: 'All',
                value: counts.all,
                hint: 'Entire list',
              },
            ] as const
          ).map((card) => {
            const active = filter === card.key;
            return (
              <button
                key={card.key}
                type="button"
                onClick={() => setFilter(card.key)}
                className={`rounded-2xl border px-4 py-3 text-left transition ${
                  active
                    ? 'border-[hsl(var(--ws-primary)/0.35)] bg-[rgb(232_243_244)] shadow-sm'
                    : 'border-[hsl(var(--ws-surface-muted))] bg-white hover:bg-[hsl(var(--ws-canvas))]'
                }`}
              >
                <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[hsl(var(--ws-ink-muted))]">
                  {card.label}
                </p>
                <p className="mt-1 text-2xl font-semibold tabular-nums tracking-tight text-[hsl(var(--ws-ink))]">
                  {loading ? '—' : card.value}
                </p>
                <p className="mt-0.5 text-xs text-[hsl(var(--ws-ink-muted))]">{card.hint}</p>
              </button>
            );
          })}
        </div>
        <div className="relative w-full shrink-0 lg:max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[hsl(var(--ws-ink-muted))]" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search name, phone, booking #"
            className="h-11 w-full rounded-xl border border-[hsl(var(--ws-surface-muted))] bg-white pl-9 pr-3 text-sm outline-none focus:border-emerald-400 focus:ring-2 focus:ring-emerald-100"
          />
        </div>
      </div>

      {error ? (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      ) : null}

      <section className="space-y-3">
        {loading ? (
          <div className="ws-card flex items-center justify-center gap-2 px-6 py-16 text-sm text-[hsl(var(--ws-ink-muted))]">
            <Loader2 className="h-4 w-4 animate-spin" />
            Loading bookings…
          </div>
        ) : filtered.length === 0 ? (
          <div className="ws-card flex flex-col items-center px-6 py-16 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[hsl(var(--ws-canvas))] text-[hsl(var(--ws-ink-muted))]">
              <CalendarDays className="h-5 w-5" />
            </div>
            <p className="mt-4 text-sm font-semibold text-[hsl(var(--ws-ink))]">{empty.title}</p>
            <p className="mt-1 max-w-sm text-sm text-[hsl(var(--ws-ink-muted))]">{empty.body}</p>
            {quotaOk && !query.trim() && filter === 'ALL' ? (
              <button
                type="button"
                onClick={() => setShowCreate(true)}
                className="mt-5 inline-flex h-9 items-center gap-1.5 rounded-xl border border-[hsl(var(--ws-surface-muted))] bg-white px-3 text-xs font-semibold text-[hsl(var(--ws-ink))]"
              >
                <Plus className="h-3.5 w-3.5" />
                New booking
              </button>
            ) : null}
          </div>
        ) : (
          <>
            <div className="space-y-3">
              {pageItems.map((b) => {
                const pending = b.status === 'PENDING_OWNER_APPROVAL';
                const isFocused = focusId === b.id;
                const when = whenHint(b);
                const expanded = expandedId === b.id || isFocused || pending;
                const customerName = b.customer
                  ? `${b.customer.firstName} ${b.customer.lastName || ''}`.trim()
                  : 'Customer';
                const actions = nextActions(b.status);
                const primary = actions.find((a) => a.tone === 'primary') || actions[0];
                const secondary = actions.filter((a) => a.to !== primary?.to);

                return (
                  <article
                    key={b.id}
                    id={`booking-${b.id}`}
                    className={`ws-card overflow-hidden transition ${
                      isFocused
                        ? 'ring-2 ring-emerald-400/60'
                        : pending
                          ? 'ring-1 ring-amber-300/80'
                          : ''
                    }`}
                  >
                    <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-start sm:justify-between">
                      <div className="min-w-0 flex-1 space-y-3">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <h2 className="truncate text-base font-semibold text-[hsl(var(--ws-ink))]">
                                {customerName}
                              </h2>
                              <StatusBadge status={b.status} />
                              {pending ? (
                                <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-900">
                                  Needs approval
                                </span>
                              ) : null}
                              {when ? (
                                <span className="rounded-full bg-[hsl(var(--ws-canvas))] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[hsl(var(--ws-ink-muted))] ring-1 ring-[hsl(var(--ws-surface-muted))]">
                                  {when}
                                </span>
                              ) : null}
                            </div>
                            <p className="mt-1 text-xs text-[hsl(var(--ws-ink-muted))]">
                              {b.customer?.phone ? `${b.customer.phone} · ` : ''}
                              {b.bookingNumber}
                            </p>
                          </div>
                        </div>

                        <div className="grid gap-2 sm:grid-cols-3">
                          <div className="flex items-start gap-2 rounded-xl bg-[hsl(var(--ws-canvas))]/80 px-3 py-2.5">
                            <CalendarDays className="mt-0.5 h-4 w-4 shrink-0 text-[hsl(var(--ws-ink-muted))]" />
                            <div>
                              <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[hsl(var(--ws-ink-muted))]">
                                When
                              </p>
                              <p className="mt-0.5 text-sm font-medium text-[hsl(var(--ws-ink))]">
                                {formatEventDate(b.eventDate)}
                              </p>
                            </div>
                          </div>
                          <div className="flex items-start gap-2 rounded-xl bg-[hsl(var(--ws-canvas))]/80 px-3 py-2.5">
                            <Users className="mt-0.5 h-4 w-4 shrink-0 text-[hsl(var(--ws-ink-muted))]" />
                            <div>
                              <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[hsl(var(--ws-ink-muted))]">
                                Event
                              </p>
                              <p className="mt-0.5 text-sm font-medium capitalize text-[hsl(var(--ws-ink))]">
                                {eventLabel(b.eventType).toLowerCase()} · {b.guestCount} guests
                              </p>
                            </div>
                          </div>
                          <div className="flex items-start gap-2 rounded-xl bg-[hsl(var(--ws-canvas))]/80 px-3 py-2.5">
                            <Wallet className="mt-0.5 h-4 w-4 shrink-0 text-[hsl(var(--ws-ink-muted))]" />
                            <div>
                              <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[hsl(var(--ws-ink-muted))]">
                                Amount
                              </p>
                              <p className="mt-0.5 text-sm font-medium text-[hsl(var(--ws-ink))]">
                                {formatMoney(b.totalAmount)}
                              </p>
                            </div>
                          </div>
                        </div>

                        {b.business?.businessName ? (
                          <p className="text-xs text-[hsl(var(--ws-ink-muted))]">
                            Venue: <span className="font-medium text-[hsl(var(--ws-ink))]">{b.business.businessName}</span>
                          </p>
                        ) : null}
                        {b.specialRequests ? (
                          <p className="line-clamp-2 text-xs text-[hsl(var(--ws-ink-muted))]">
                            Note: {b.specialRequests}
                          </p>
                        ) : null}
                        {isFocused ? (
                          <button
                            type="button"
                            onClick={dismissFocus}
                            className="text-[11px] font-semibold text-emerald-800 underline-offset-2 hover:underline"
                          >
                            Dismiss highlight
                          </button>
                        ) : null}
                      </div>

                      <div className="flex shrink-0 flex-wrap items-center gap-2 sm:flex-col sm:items-stretch">
                        {pending ? (
                          <button
                            type="button"
                            disabled={actingId === b.id}
                            onClick={() => void runAction(b.id, 'APPROVE')}
                            className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-[hsl(var(--ws-primary))] px-4 text-xs font-semibold text-white hover:opacity-95 disabled:opacity-60"
                          >
                            {actingId === b.id ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <CheckCircle2 className="h-3.5 w-3.5" />
                            )}
                            Approve
                          </button>
                        ) : primary ? (
                          <button
                            type="button"
                            disabled={actingId === b.id}
                            onClick={() => void setStatus(b.id, primary.to)}
                            className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-[hsl(var(--ws-primary))] px-4 text-xs font-semibold text-white hover:opacity-95 disabled:opacity-60"
                          >
                            {actingId === b.id ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : null}
                            {primary.label}
                          </button>
                        ) : null}
                        <button
                          type="button"
                          onClick={() => setExpandedId((id) => (id === b.id ? null : b.id))}
                          className="inline-flex h-10 items-center justify-center gap-1 rounded-xl border border-[hsl(var(--ws-surface-muted))] bg-white px-4 text-xs font-semibold text-[hsl(var(--ws-ink))] hover:bg-[hsl(var(--ws-canvas))]"
                        >
                          Details
                          <ChevronDown
                            className={`h-3.5 w-3.5 transition ${expanded ? 'rotate-180' : ''}`}
                          />
                        </button>
                      </div>
                    </div>

                    {expanded ? (
                      <div className="border-t border-[hsl(var(--ws-surface-muted))] bg-[hsl(var(--ws-canvas))]/50 px-5 py-4">
                        <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[hsl(var(--ws-ink-muted))]">
                          {pending ? 'Reply to this request' : 'Next steps'}
                        </p>
                        <p className="mt-1 text-sm text-[hsl(var(--ws-ink-muted))]">
                          {statusHelper(b.status)}
                        </p>

                        {pending ? (
                          <div className="mt-3 space-y-2">
                            <input
                              value={rejectNotes[b.id] || ''}
                              onChange={(e) =>
                                setRejectNotes((prev) => ({
                                  ...prev,
                                  [b.id]: e.target.value,
                                }))
                              }
                              placeholder="Decline reason (required to decline)"
                              className="w-full rounded-xl border border-[hsl(var(--ws-surface-muted))] bg-white px-3 py-2.5 text-sm outline-none focus:border-emerald-400 focus:ring-2 focus:ring-emerald-100"
                            />
                            <div className="flex flex-wrap gap-2">
                              <button
                                type="button"
                                disabled={actingId === b.id}
                                onClick={() => void runAction(b.id, 'APPROVE')}
                                className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[hsl(var(--ws-primary))] px-3 text-xs font-semibold text-white disabled:opacity-60"
                              >
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                Approve request
                              </button>
                              <button
                                type="button"
                                disabled={actingId === b.id}
                                onClick={() => void runAction(b.id, 'REJECT')}
                                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-red-200 bg-white px-3 text-xs font-semibold text-red-700 disabled:opacity-60"
                              >
                                <XCircle className="h-3.5 w-3.5" />
                                Decline
                              </button>
                            </div>
                          </div>
                        ) : secondary.length > 0 || primary ? (
                          <div className="mt-3 flex flex-wrap gap-2">
                            {secondary.map((action) => (
                              <button
                                key={action.to}
                                type="button"
                                disabled={actingId === b.id}
                                onClick={() => void setStatus(b.id, action.to)}
                                className={
                                  action.tone === 'danger'
                                    ? 'inline-flex h-9 items-center rounded-xl border border-red-200 bg-white px-3 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:opacity-60'
                                    : 'inline-flex h-9 items-center rounded-xl border border-[hsl(var(--ws-surface-muted))] bg-white px-3 text-xs font-semibold text-[hsl(var(--ws-ink))] hover:bg-white disabled:opacity-60'
                                }
                              >
                                {action.label}
                              </button>
                            ))}
                          </div>
                        ) : (
                          <p className="mt-2 text-xs text-[hsl(var(--ws-ink-muted))]">
                            No further steps for this booking.
                          </p>
                        )}
                      </div>
                    ) : null}
                  </article>
                );
              })}
            </div>
            <div className="ws-card px-2 py-1">
              <TablePagination
                page={page}
                pageSize={pageSize}
                total={total}
                onPageChange={setPage}
              />
            </div>
          </>
        )}
      </section>

      {showCreate ? (
        <div className="fixed inset-0 z-[70] flex justify-end">
          <button
            type="button"
            aria-label="Close new booking panel"
            className="absolute inset-0 bg-[hsl(var(--ws-ink)/0.35)] backdrop-blur-[1px]"
            onClick={() => setShowCreate(false)}
          />
          <div className="relative flex h-full w-full max-w-lg flex-col bg-white shadow-2xl animate-in slide-in-from-right">
            <div className="flex items-start justify-between gap-3 border-b border-[hsl(var(--ws-surface-muted))] px-5 py-4">
              <div>
                <h2 className="text-lg font-semibold text-[hsl(var(--ws-ink))]">
                  Add walk-in or phone booking
                </h2>
                <p className="mt-1 text-sm text-[hsl(var(--ws-ink-muted))]">
                  For customers who called or visited. Online requests show in Needs you.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[hsl(var(--ws-surface-muted))] text-[hsl(var(--ws-ink-muted))] hover:bg-[hsl(var(--ws-canvas))]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form
              onSubmit={(e) => void onCreate(e)}
              className="flex flex-1 flex-col overflow-hidden"
            >
              <div className="flex-1 space-y-4 overflow-y-auto px-5 py-5">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <label className={labelClass}>Venue</label>
                    <select
                      required
                      value={form.businessId}
                      onChange={(e) => setForm({ ...form, businessId: e.target.value })}
                      className={fieldClass}
                    >
                      <option value="">Select venue</option>
                      {approvedVenues.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.businessName}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className={labelClass}>Event type</label>
                    <select
                      value={form.eventType}
                      onChange={(e) => setForm({ ...form, eventType: e.target.value })}
                      className={fieldClass}
                    >
                      {EVENT_TYPES.map((t) => (
                        <option key={t} value={t}>
                          {eventLabel(t)}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className={labelClass}>Event date</label>
                    <input
                      required
                      type="date"
                      value={form.eventDate}
                      onChange={(e) => setForm({ ...form, eventDate: e.target.value })}
                      className={fieldClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>First name</label>
                    <input
                      required
                      value={form.customerFirstName}
                      onChange={(e) => setForm({ ...form, customerFirstName: e.target.value })}
                      className={fieldClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Last name</label>
                    <input
                      value={form.customerLastName}
                      onChange={(e) => setForm({ ...form, customerLastName: e.target.value })}
                      className={fieldClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Phone</label>
                    <input
                      required
                      value={form.customerPhone}
                      onChange={(e) => setForm({ ...form, customerPhone: e.target.value })}
                      className={fieldClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Email</label>
                    <input
                      type="email"
                      value={form.customerEmail}
                      onChange={(e) => setForm({ ...form, customerEmail: e.target.value })}
                      className={fieldClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Guests</label>
                    <input
                      required
                      type="number"
                      min={1}
                      value={form.guestCount}
                      onChange={(e) => setForm({ ...form, guestCount: e.target.value })}
                      className={fieldClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Quoted amount</label>
                    <input
                      type="number"
                      min={1}
                      placeholder="Optional"
                      value={form.quotedAmount}
                      onChange={(e) => setForm({ ...form, quotedAmount: e.target.value })}
                      className={fieldClass}
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className={labelClass}>Save as</label>
                    <select
                      value={form.status}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          status: e.target.value as
                            | 'INQUIRY'
                            | 'CONFIRMED'
                            | 'PENDING_OWNER_APPROVAL',
                        })
                      }
                      className={fieldClass}
                    >
                      <option value="CONFIRMED">Confirmed now</option>
                      <option value="INQUIRY">Inquiry (follow up later)</option>
                      <option value="PENDING_OWNER_APPROVAL">Needs follow-up</option>
                    </select>
                  </div>
                  <div className="sm:col-span-2">
                    <label className={labelClass}>Notes / special requests</label>
                    <input
                      value={form.specialRequests}
                      onChange={(e) => setForm({ ...form, specialRequests: e.target.value })}
                      placeholder="Optional"
                      className={fieldClass}
                    />
                  </div>
                </div>
              </div>
              <div className="flex items-center justify-end gap-2 border-t border-[hsl(var(--ws-surface-muted))] px-5 py-4">
                <button
                  type="button"
                  onClick={() => setShowCreate(false)}
                  className="inline-flex h-10 items-center rounded-xl border border-[hsl(var(--ws-surface-muted))] bg-white px-4 text-sm font-semibold text-[hsl(var(--ws-ink))]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving || !form.businessId || !quotaOk}
                  className="ws-btn-primary disabled:opacity-50"
                >
                  {saving ? 'Creating…' : 'Create booking'}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </CrmPageFrame>
  );
}
