import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CalendarCheck2, Plus, UserRound, X } from 'lucide-react';
import { StatusBadge, TableFrame, TablePagination, useClientPagination } from '@venue-manager/ui';
import { CrmPageFrame } from '@/components/crm-page-frame';
import { useEntitlements } from '@/lib/entitlement-context';
import { formatSaasApiError } from '@/lib/saas-errors';
import { useVenue } from '@/lib/venue-context';
import {
  convertOwnerLead,
  createOwnerLead,
  fetchOwnerLeads,
  formatMoney,
  updateOwnerLead,
} from '@/lib/owner';

const STATUSES = [
  '',
  'NEW',
  'ASSIGNED',
  'CONTACTED',
  'CUSTOMER_INTERESTED',
  'VENUE_SHORTLISTED',
  'NEGOTIATION',
  'QUOTATION_SENT',
  'WAITING_FOR_CUSTOMER',
  'WAITING_FOR_VENUE',
  'BOOKING_CONFIRMED',
  'LOST',
  'CANCELLED',
] as const;

const OWNER_UPDATE_STATUSES = [
  'CONTACTED',
  'NEGOTIATION',
  'QUOTATION_SENT',
  'WAITING_FOR_CUSTOMER',
  'WAITING_FOR_VENUE',
  'BOOKING_CONFIRMED',
  'LOST',
] as const;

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

function statusLabel(s: string) {
  return s.replace(/_/g, ' ');
}

export function LeadsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const focusId = searchParams.get('focus');
  const { venues, businessIdParam, selectedId, isAllVenues } = useVenue();
  const { canConsume, getUsage, refresh } = useEntitlements();
  const quotaOk = canConsume('leads.monthly');
  const quota = getUsage('leads.monthly');
  const [items, setItems] = useState<Array<Record<string, unknown>>>([]);
  const [status, setStatus] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({
    firstName: '',
    lastName: '',
    phone: '',
    email: '',
    businessId: '',
    notes: '',
  });
  const [convertLead, setConvertLead] = useState<Record<string, unknown> | null>(null);
  const [converting, setConverting] = useState(false);
  const [convertError, setConvertError] = useState<string | null>(null);
  const [convertedBooking, setConvertedBooking] = useState<{
    id: string;
    bookingNumber: string;
  } | null>(null);
  const [convertForm, setConvertForm] = useState({
    businessId: '',
    eventType: 'WEDDING',
    eventDate: '',
    guestCount: '',
    quotedAmount: '',
    specialRequests: '',
  });

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      setItems(
        await fetchOwnerLeads({
          ...(status ? { status } : {}),
          ...(businessIdParam ? { businessId: businessIdParam } : {}),
        }),
      );
    } catch (err) {
      setError(formatSaasApiError(err, 'Failed to load leads'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, businessIdParam]);

  useEffect(() => {
    const preferred =
      (!isAllVenues && venues.find((b) => b.id === selectedId)?.id) || venues[0]?.id || '';
    if (preferred) setForm((f) => ({ ...f, businessId: preferred }));
  }, [selectedId, isAllVenues, venues]);

  const orderedItems = useMemo(() => {
    if (!focusId) return items;
    const focused = items.find((l) => String(l.id) === focusId);
    if (!focused) return items;
    return [focused, ...items.filter((l) => String(l.id) !== focusId)];
  }, [items, focusId]);

  const counts = useMemo(() => {
    const all = items;
    return {
      total: all.length,
      new: all.filter((l) => ['NEW', 'ASSIGNED'].includes(String(l.status))).length,
      active: all.filter((l) =>
        [
          'CONTACTED',
          'CUSTOMER_INTERESTED',
          'VENUE_SHORTLISTED',
          'NEGOTIATION',
          'QUOTATION_SENT',
          'WAITING_FOR_CUSTOMER',
          'WAITING_FOR_VENUE',
        ].includes(String(l.status)),
      ).length,
      won: all.filter((l) => String(l.status) === 'BOOKING_CONFIRMED').length,
    };
  }, [items]);

  const { page, pageSize, total, pageItems, setPage } = useClientPagination(orderedItems, 10);

  useEffect(() => {
    if (!focusId || loading) return;
    const el = document.getElementById(`lead-${focusId}`);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, [focusId, loading, pageItems]);

  const openConvert = (lead: Record<string, unknown>) => {
    setConvertedBooking(null);
    setConvertError(null);
    setConvertLead(lead);
    setConvertForm({
      businessId: String(lead.businessId || venues[0]?.id || ''),
      eventType: String(lead.eventType || 'WEDDING'),
      eventDate: lead.eventDate ? String(lead.eventDate).slice(0, 10) : '',
      guestCount: lead.guestCount != null ? String(lead.guestCount) : '',
      quotedAmount:
        lead.quotationAmount != null
          ? String(Number(lead.quotationAmount))
          : lead.budget != null
            ? String(Number(lead.budget))
            : '',
      specialRequests: lead.notes ? String(lead.notes) : '',
    });
  };

  const onConvert = async (e: FormEvent) => {
    e.preventDefault();
    if (!convertLead) return;
    setConverting(true);
    setConvertError(null);
    try {
      const booking = (await convertOwnerLead(String(convertLead.id), {
        businessId: convertForm.businessId || undefined,
        eventType: convertForm.eventType,
        eventDate: convertForm.eventDate,
        guestCount: convertForm.guestCount ? Number(convertForm.guestCount) : undefined,
        quotedAmount: convertForm.quotedAmount ? Number(convertForm.quotedAmount) : undefined,
        specialRequests: convertForm.specialRequests.trim() || undefined,
      })) as { id?: string; bookingNumber?: string };
      setConvertedBooking({
        id: String(booking.id || ''),
        bookingNumber: String(booking.bookingNumber || ''),
      });
      await load();
      await refresh();
    } catch (err) {
      setConvertError(formatSaasApiError(err, 'Could not create the booking'));
    } finally {
      setConverting(false);
    }
  };

  const onCreate = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await createOwnerLead({
        firstName: form.firstName.trim(),
        lastName: form.lastName.trim() || undefined,
        phone: form.phone.trim(),
        email: form.email.trim() || undefined,
        businessId: form.businessId || undefined,
        notes: form.notes.trim() || undefined,
        source: 'WALK_IN',
      });
      setForm((f) => ({ ...f, firstName: '', lastName: '', phone: '', email: '', notes: '' }));
      setShowCreate(false);
      await load();
      await refresh();
    } catch (err) {
      setError(formatSaasApiError(err, 'Failed to create lead'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <CrmPageFrame
      eyebrow="CRM"
      title="Leads"
      subtitle="Shared Master Enquiries — the same record Lead Executives work on. Status and notes stay in sync."
      onRefresh={() => void load()}
      featureKey="module.crm"
      actions={
        <button
          type="button"
          disabled={!quotaOk}
          onClick={() => setShowCreate((v) => !v)}
          className="inline-flex h-10 items-center gap-2 rounded-xl bg-[hsl(var(--ws-primary))] px-4 text-sm font-semibold text-white hover:opacity-95 disabled:opacity-50"
        >
          <Plus className="h-4 w-4" />
          {showCreate ? 'Close' : 'Add lead'}
        </button>
      }
    >
      {!quotaOk ? (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          Monthly lead quota reached
          {quota && !quota.unlimited
            ? ` (${quota.used ?? '—'} of ${quota.limit ?? '—'} used)`
            : ''}
          . Upgrade your plan to add more.
        </div>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-4">
        {(
          [
            ['Total', counts.total],
            ['New', counts.new],
            ['In progress', counts.active],
            ['Won', counts.won],
          ] as const
        ).map(([label, value]) => (
          <div
            key={label}
            className="rounded-2xl border border-[hsl(var(--ws-surface-muted))] bg-white px-4 py-3"
          >
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[hsl(var(--ws-ink-muted))]">
              {label}
            </p>
            <p className="mt-1 text-2xl font-semibold tabular-nums tracking-tight text-[hsl(var(--ws-ink))]">
              {loading ? '—' : value}
            </p>
          </div>
        ))}
      </div>

      {showCreate ? (
        <form
          onSubmit={(e) => void onCreate(e)}
          className="ws-card space-y-4 p-5"
        >
          <div>
            <h2 className="text-sm font-semibold text-[hsl(var(--ws-ink))]">New walk-in lead</h2>
            <p className="mt-0.5 text-xs text-[hsl(var(--ws-ink-muted))]">
              Capture contact details — you can update status from the list.
            </p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label className={labelClass}>First name</label>
              <input
                required
                value={form.firstName}
                onChange={(e) => setForm({ ...form, firstName: e.target.value })}
                className={fieldClass}
              />
            </div>
            <div>
              <label className={labelClass}>Last name</label>
              <input
                value={form.lastName}
                onChange={(e) => setForm({ ...form, lastName: e.target.value })}
                className={fieldClass}
              />
            </div>
            <div>
              <label className={labelClass}>Phone</label>
              <input
                required
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className={fieldClass}
              />
            </div>
            <div>
              <label className={labelClass}>Email</label>
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className={fieldClass}
              />
            </div>
            <div>
              <label className={labelClass}>Venue</label>
              <select
                value={form.businessId}
                onChange={(e) => setForm({ ...form, businessId: e.target.value })}
                className={fieldClass}
              >
                <option value="">Any / unassigned</option>
                {venues.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.businessName}
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-2 lg:col-span-1">
              <label className={labelClass}>Notes</label>
              <input
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                placeholder="Optional"
                className={fieldClass}
              />
            </div>
          </div>
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving || !quotaOk}
              className="ws-btn-primary disabled:opacity-50"
            >
              {saving ? 'Saving…' : 'Save lead'}
            </button>
          </div>
        </form>
      ) : null}

      <div className="flex flex-wrap gap-1.5">
        {STATUSES.map((s) => {
          const active = status === s;
          return (
            <button
              key={s || 'all'}
              type="button"
              onClick={() => setStatus(s)}
              className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                active
                  ? 'bg-[hsl(var(--ws-ink))] text-white'
                  : 'bg-white text-[hsl(var(--ws-ink-muted))] ring-1 ring-[hsl(var(--ws-surface-muted))] hover:bg-[hsl(var(--ws-canvas))]'
              }`}
            >
              {s ? statusLabel(s) : 'All'}
            </button>
          );
        })}
      </div>

      <section className="ws-card overflow-hidden">
        {loading ? (
          <p className="px-6 py-14 text-center text-sm text-[hsl(var(--ws-ink-muted))]">
            Loading leads…
          </p>
        ) : error ? (
          <p className="px-6 py-14 text-center text-sm text-red-600">{error}</p>
        ) : orderedItems.length === 0 ? (
          <div className="flex flex-col items-center px-6 py-16 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[hsl(var(--ws-canvas))] text-[hsl(var(--ws-ink-muted))]">
              <UserRound className="h-5 w-5" />
            </div>
            <p className="mt-4 text-sm font-medium text-[hsl(var(--ws-ink))]">No leads yet</p>
            <p className="mt-1 max-w-sm text-sm text-[hsl(var(--ws-ink-muted))]">
              Add a walk-in or wait for marketplace enquiries to show up here.
            </p>
            {quotaOk ? (
              <button
                type="button"
                onClick={() => setShowCreate(true)}
                className="mt-5 inline-flex h-9 items-center gap-1.5 rounded-xl border border-[hsl(var(--ws-surface-muted))] bg-white px-3 text-xs font-semibold text-[hsl(var(--ws-ink))]"
              >
                <Plus className="h-3.5 w-3.5" />
                Add first lead
              </button>
            ) : null}
          </div>
        ) : (
          <TableFrame
            footer={
              <TablePagination
                page={page}
                pageSize={pageSize}
                total={total}
                onPageChange={setPage}
              />
            }
          >
            <table className="w-full min-w-[800px] text-left text-sm">
              <thead className="border-b border-[hsl(var(--ws-surface-muted))] bg-[hsl(var(--ws-canvas))]/80 text-[11px] uppercase tracking-[0.12em] text-[hsl(var(--ws-ink-muted))]">
                <tr>
                  <th className="px-5 py-3 font-semibold">Lead</th>
                  <th className="px-5 py-3 font-semibold">Venue</th>
                  <th className="px-5 py-3 font-semibold">Contact</th>
                  <th className="px-5 py-3 font-semibold">Budget</th>
                  <th className="px-5 py-3 font-semibold">Status</th>
                  <th className="px-5 py-3 font-semibold">Update</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[hsl(var(--ws-surface-muted))]">
                {pageItems.map((l) => {
                  const biz = l.business as { businessName?: string } | undefined;
                  const isFocused = focusId === String(l.id);
                  return (
                    <tr
                      key={String(l.id)}
                      id={`lead-${String(l.id)}`}
                      className={
                        isFocused
                          ? 'bg-emerald-50/60'
                          : 'transition-colors hover:bg-[hsl(var(--ws-canvas))]/70'
                      }
                    >
                      <td className="px-5 py-4">
                        <p className="font-semibold text-[hsl(var(--ws-ink))]">
                          {String(l.firstName)} {String(l.lastName || '')}
                        </p>
                        <p className="mt-0.5 text-xs text-[hsl(var(--ws-ink-muted))]">
                          {String(l.leadNumber)}
                        </p>
                        {isFocused ? (
                          <button
                            type="button"
                            onClick={() => {
                              const next = new URLSearchParams(searchParams);
                              next.delete('focus');
                              setSearchParams(next, { replace: true });
                            }}
                            className="mt-1.5 text-[11px] font-semibold text-emerald-800 underline-offset-2 hover:underline"
                          >
                            Dismiss highlight
                          </button>
                        ) : null}
                      </td>
                      <td className="px-5 py-4 text-[hsl(var(--ws-ink-muted))]">
                        {biz?.businessName || '—'}
                      </td>
                      <td className="px-5 py-4">
                        <p className="text-[hsl(var(--ws-ink))]">{String(l.phone)}</p>
                        <p
                          className={`mt-1 inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                            l.phoneVerified
                              ? 'bg-emerald-50 text-emerald-800'
                              : 'bg-amber-50 text-amber-900'
                          }`}
                        >
                          {l.phoneVerified ? 'Verified' : 'Not verified'}
                        </p>
                        {l.email ? (
                          <p className="mt-0.5 text-xs text-[hsl(var(--ws-ink-muted))]">
                            {String(l.email)}
                          </p>
                        ) : null}
                      </td>
                      <td className="px-5 py-4 tabular-nums text-[hsl(var(--ws-ink))]">
                        {formatMoney(l.budget as string | number)}
                      </td>
                      <td className="px-5 py-4">
                        <StatusBadge status={String(l.status)} />
                      </td>
                      <td className="px-5 py-4">
                        <select
                          className="h-9 w-full max-w-[10rem] rounded-lg border border-[hsl(var(--ws-surface-muted))] bg-white px-2 text-xs font-medium text-[hsl(var(--ws-ink))]"
                          value={String(l.status)}
                          onChange={(e) =>
                            void updateOwnerLead(String(l.id), { status: e.target.value }).then(
                              load,
                            )
                          }
                        >
                          {OWNER_UPDATE_STATUSES.map((s) => (
                            <option key={s} value={s}>
                              {statusLabel(s)}
                            </option>
                          ))}
                          {!OWNER_UPDATE_STATUSES.includes(
                            String(l.status) as (typeof OWNER_UPDATE_STATUSES)[number],
                          ) ? (
                            <option value={String(l.status)}>{statusLabel(String(l.status))}</option>
                          ) : null}
                        </select>
                        {l.convertedBookingId ? (
                          <Link
                            to={`/bookings?focus=${String(l.convertedBookingId)}`}
                            className="mt-2 inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-100"
                          >
                            <CalendarCheck2 className="h-3 w-3" />
                            Booked — view
                          </Link>
                        ) : !['LOST', 'CANCELLED'].includes(String(l.status)) ? (
                          <button
                            type="button"
                            onClick={() => openConvert(l)}
                            className="mt-2 inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-800 transition hover:bg-emerald-100"
                          >
                            <CalendarCheck2 className="h-3 w-3" />
                            Convert to booking
                          </button>
                        ) : null}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </TableFrame>
        )}
      </section>

      {convertLead ? (
        <div className="fixed inset-0 z-50 flex justify-end">
          <button
            type="button"
            aria-label="Close"
            className="absolute inset-0 bg-black/30"
            onClick={() => setConvertLead(null)}
          />
          <div className="relative flex h-full w-full max-w-lg flex-col overflow-y-auto bg-white shadow-2xl">
            <div className="flex items-start justify-between border-b border-[hsl(var(--ws-surface-muted))] px-6 py-5">
              <div>
                <h2 className="text-base font-semibold text-[hsl(var(--ws-ink))]">
                  Convert lead to booking
                </h2>
                <p className="mt-0.5 text-xs text-[hsl(var(--ws-ink-muted))]">
                  {String(convertLead.firstName)} {String(convertLead.lastName || '')} ·{' '}
                  {String(convertLead.phone)} · {String(convertLead.leadNumber)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setConvertLead(null)}
                className="rounded-lg p-1.5 text-[hsl(var(--ws-ink-muted))] hover:bg-[hsl(var(--ws-canvas))]"
                aria-label="Close panel"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {convertedBooking ? (
              <div className="flex flex-1 flex-col items-center justify-center px-6 py-12 text-center">
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700">
                  <CalendarCheck2 className="h-6 w-6" />
                </div>
                <p className="mt-5 text-base font-semibold text-[hsl(var(--ws-ink))]">
                  Booking created
                </p>
                <p className="mt-1 text-sm text-[hsl(var(--ws-ink-muted))]">
                  {convertedBooking.bookingNumber} is confirmed. The customer and your team have
                  been notified.
                </p>
                <div className="mt-6 flex gap-3">
                  <Link
                    to={
                      convertedBooking.id
                        ? `/bookings?focus=${convertedBooking.id}`
                        : '/bookings'
                    }
                    className="ws-btn-primary"
                  >
                    Open booking
                  </Link>
                  <button
                    type="button"
                    onClick={() => setConvertLead(null)}
                    className="inline-flex h-10 items-center rounded-xl border border-[hsl(var(--ws-surface-muted))] bg-white px-4 text-sm font-semibold text-[hsl(var(--ws-ink))]"
                  >
                    Done
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={(e) => void onConvert(e)} className="flex flex-1 flex-col">
                <div className="flex-1 space-y-4 px-6 py-5">
                  <p className="rounded-xl bg-[hsl(var(--ws-canvas))] px-4 py-3 text-xs leading-relaxed text-[hsl(var(--ws-ink-muted))]">
                    Customer agreed? Confirm the details below — this creates a confirmed booking
                    on your Bookings page and marks the lead as won.
                  </p>
                  <div>
                    <label className={labelClass}>Venue</label>
                    <select
                      required
                      value={convertForm.businessId}
                      onChange={(e) =>
                        setConvertForm({ ...convertForm, businessId: e.target.value })
                      }
                      className={fieldClass}
                    >
                      {venues.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.businessName}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label className={labelClass}>Event date</label>
                      <input
                        required
                        type="date"
                        value={convertForm.eventDate}
                        onChange={(e) =>
                          setConvertForm({ ...convertForm, eventDate: e.target.value })
                        }
                        className={fieldClass}
                      />
                    </div>
                    <div>
                      <label className={labelClass}>Event type</label>
                      <select
                        value={convertForm.eventType}
                        onChange={(e) =>
                          setConvertForm({ ...convertForm, eventType: e.target.value })
                        }
                        className={fieldClass}
                      >
                        {EVENT_TYPES.map((t) => (
                          <option key={t} value={t}>
                            {statusLabel(t)}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className={labelClass}>Guests</label>
                      <input
                        required
                        type="number"
                        min={1}
                        value={convertForm.guestCount}
                        onChange={(e) =>
                          setConvertForm({ ...convertForm, guestCount: e.target.value })
                        }
                        className={fieldClass}
                      />
                    </div>
                    <div>
                      <label className={labelClass}>Agreed amount (₹)</label>
                      <input
                        type="number"
                        min={0}
                        placeholder="Optional — defaults to base price"
                        value={convertForm.quotedAmount}
                        onChange={(e) =>
                          setConvertForm({ ...convertForm, quotedAmount: e.target.value })
                        }
                        className={fieldClass}
                      />
                    </div>
                  </div>
                  <div>
                    <label className={labelClass}>Special requests</label>
                    <textarea
                      rows={3}
                      value={convertForm.specialRequests}
                      onChange={(e) =>
                        setConvertForm({ ...convertForm, specialRequests: e.target.value })
                      }
                      className={`${fieldClass} h-auto py-2.5`}
                    />
                  </div>
                  {convertError ? (
                    <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                      {convertError}
                    </p>
                  ) : null}
                </div>
                <div className="flex justify-end gap-3 border-t border-[hsl(var(--ws-surface-muted))] px-6 py-4">
                  <button
                    type="button"
                    onClick={() => setConvertLead(null)}
                    className="inline-flex h-10 items-center rounded-xl border border-[hsl(var(--ws-surface-muted))] bg-white px-4 text-sm font-semibold text-[hsl(var(--ws-ink))]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={converting}
                    className="ws-btn-primary disabled:opacity-50"
                  >
                    {converting ? 'Creating booking…' : 'Create confirmed booking'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      ) : null}
    </CrmPageFrame>
  );
}
