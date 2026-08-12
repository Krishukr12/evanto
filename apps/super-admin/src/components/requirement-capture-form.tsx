import { useEffect, useState, type FormEvent } from 'react';
import { Loader2, Save } from 'lucide-react';
import {
  CONCIERGE_EVENT_TYPES,
  CONCIERGE_FOOD_PREFERENCES,
  CONCIERGE_INDOOR_OUTDOOR,
  CONCIERGE_VENUE_TYPES,
  formatConciergeLabel,
  type ConciergeIndoorOutdoor,
  type ConciergeLead,
  type ConciergeLeadUpdatePayload,
} from '@/lib/concierge-leads';

const inputClass =
  'mt-1.5 h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100';
const labelClass = 'text-xs font-semibold uppercase tracking-[0.12em] text-slate-500';
const textareaClass =
  'mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100';

type FormState = {
  customerName: string;
  phone: string;
  email: string;
  preferredContactTime: string;
  eventType: string;
  preferredCity: string;
  preferredLocality: string;
  preferredDate: string;
  dateFlexible: boolean;
  guestCount: string;
  budgetMin: string;
  budgetMax: string;
  indoorOutdoor: string;
  venueTypePreference: string;
  foodPreference: string;
  decorationRequired: boolean | null;
  photographyRequired: boolean | null;
  entertainmentRequired: boolean | null;
  parkingRequired: boolean | null;
  roomsRequired: boolean | null;
  roomsCount: string;
  accommodationRequired: boolean | null;
  specialRequirements: string;
  additionalNotes: string;
};

function dateInputValue(iso?: string | null) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso).slice(0, 10);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function numStr(v?: string | number | null) {
  if (v == null || v === '') return '';
  return String(v);
}

function leadToForm(lead: ConciergeLead): FormState {
  return {
    customerName: lead.customerName || '',
    phone: lead.phone || '',
    email: lead.email || '',
    preferredContactTime: lead.preferredContactTime || '',
    eventType: lead.eventType || '',
    preferredCity: lead.preferredCity || '',
    preferredLocality: lead.preferredLocality || '',
    preferredDate: dateInputValue(lead.preferredDate),
    dateFlexible: Boolean(lead.dateFlexible),
    guestCount: lead.guestCount != null ? String(lead.guestCount) : '',
    budgetMin: numStr(lead.budgetMin ?? lead.budget),
    budgetMax: numStr(lead.budgetMax),
    indoorOutdoor: lead.indoorOutdoor || '',
    venueTypePreference: lead.venueTypePreference || '',
    foodPreference: lead.foodPreference || '',
    decorationRequired: lead.decorationRequired ?? null,
    photographyRequired: lead.photographyRequired ?? null,
    entertainmentRequired: lead.entertainmentRequired ?? null,
    parkingRequired: lead.parkingRequired ?? null,
    roomsRequired: lead.roomsRequired ?? null,
    roomsCount: lead.roomsCount != null ? String(lead.roomsCount) : '',
    accommodationRequired: lead.accommodationRequired ?? null,
    specialRequirements: lead.specialRequirements || '',
    additionalNotes: lead.additionalNotes || '',
  };
}

function parseOptionalNumber(value: string): number | null {
  if (!value.trim()) return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

function triState(
  value: boolean | null,
  onChange: (v: boolean | null) => void,
  label: string,
) {
  return (
    <label className="flex items-center gap-2 rounded-xl border border-slate-100 bg-slate-50/80 px-3 py-2.5 text-sm text-slate-700">
      <input
        type="checkbox"
        className="h-4 w-4 rounded border-slate-300"
        checked={value === true}
        onChange={(e) => onChange(e.target.checked ? true : null)}
      />
      <span>{label}</span>
    </label>
  );
}

type Props = {
  lead: ConciergeLead;
  canEdit: boolean;
  busy: boolean;
  onSave: (payload: ConciergeLeadUpdatePayload) => Promise<void>;
};

export function RequirementCaptureForm({ lead, canEdit, busy, onSave }: Props) {
  const [form, setForm] = useState<FormState>(() => leadToForm(lead));
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setForm(leadToForm(lead));
  }, [lead.id, lead.updatedAt]);

  const completeness = lead.requirementsCompleteness ?? 0;

  const submit = async (e: FormEvent, markCaptured = false) => {
    e.preventDefault();
    if (!canEdit) return;
    setSaving(true);
    try {
      const payload: ConciergeLeadUpdatePayload = {
        customerName: form.customerName.trim(),
        phone: form.phone.trim(),
        email: form.email.trim() || null,
        preferredContactTime: form.preferredContactTime.trim() || null,
        eventType: form.eventType || null,
        preferredCity: form.preferredCity.trim() || null,
        preferredLocality: form.preferredLocality.trim() || null,
        preferredDate: form.preferredDate || null,
        dateFlexible: form.dateFlexible,
        guestCount: parseOptionalNumber(form.guestCount),
        budgetMin: parseOptionalNumber(form.budgetMin),
        budgetMax: parseOptionalNumber(form.budgetMax),
        indoorOutdoor: (form.indoorOutdoor || null) as ConciergeIndoorOutdoor | null,
        venueTypePreference: form.venueTypePreference || null,
        foodPreference: form.foodPreference || null,
        decorationRequired: form.decorationRequired,
        photographyRequired: form.photographyRequired,
        entertainmentRequired: form.entertainmentRequired,
        parkingRequired: form.parkingRequired,
        roomsRequired: form.roomsRequired,
        roomsCount: parseOptionalNumber(form.roomsCount),
        accommodationRequired: form.accommodationRequired,
        specialRequirements: form.specialRequirements.trim() || null,
        additionalNotes: form.additionalNotes.trim() || null,
        markRequirementsCaptured: markCaptured || undefined,
      };
      await onSave(payload);
    } finally {
      setSaving(false);
    }
  };

  const disabled = !canEdit || busy || saving;

  return (
    <form onSubmit={(e) => void submit(e, false)} className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">Requirements</h2>
          <p className="mt-0.5 text-xs text-slate-500">
            City + guests (or budget / event) unlocks venue suggestions.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <div className="text-right">
            <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-500">
              Complete
            </p>
            <p className="text-sm font-semibold tabular-nums text-slate-900">{completeness}%</p>
          </div>
          <div className="h-1.5 w-20 overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full rounded-full bg-slate-800 transition-[width]"
              style={{ width: `${Math.min(100, completeness)}%` }}
            />
          </div>
        </div>
      </div>

      <fieldset disabled={disabled} className="space-y-5 disabled:opacity-70">
        <div>
          <p className={labelClass}>Contact</p>
          <div className="mt-2 grid gap-3 sm:grid-cols-2">
            <div>
              <label className="text-xs text-slate-500">Customer name</label>
              <input
                required
                className={inputClass}
                value={form.customerName}
                onChange={(e) => setForm({ ...form, customerName: e.target.value })}
              />
            </div>
            <div>
              <label className="text-xs text-slate-500">Phone</label>
              <input
                required
                className={inputClass}
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
              />
            </div>
            <div>
              <label className="text-xs text-slate-500">Email</label>
              <input
                className={inputClass}
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
              />
            </div>
            <div>
              <label className="text-xs text-slate-500">Preferred contact time</label>
              <input
                className={inputClass}
                value={form.preferredContactTime}
                onChange={(e) => setForm({ ...form, preferredContactTime: e.target.value })}
              />
            </div>
          </div>
        </div>

        <div>
          <p className={labelClass}>Event basics</p>
          <div className="mt-2 grid gap-3 sm:grid-cols-2">
            <div>
              <label className="text-xs text-slate-500">Event type</label>
              <select
                className={inputClass}
                value={form.eventType}
                onChange={(e) => setForm({ ...form, eventType: e.target.value })}
              >
                <option value="">Select…</option>
                {CONCIERGE_EVENT_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {formatConciergeLabel(t)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-xs text-slate-500">Guest count</label>
              <input
                type="number"
                min={1}
                className={inputClass}
                value={form.guestCount}
                onChange={(e) => setForm({ ...form, guestCount: e.target.value })}
              />
            </div>
          </div>
        </div>

        <div>
          <p className={labelClass}>Location & date</p>
          <div className="mt-2 grid gap-3 sm:grid-cols-2">
            <div>
              <label className="text-xs text-slate-500">Preferred city</label>
              <input
                className={inputClass}
                value={form.preferredCity}
                onChange={(e) => setForm({ ...form, preferredCity: e.target.value })}
              />
            </div>
            <div>
              <label className="text-xs text-slate-500">Locality / area</label>
              <input
                className={inputClass}
                value={form.preferredLocality}
                onChange={(e) => setForm({ ...form, preferredLocality: e.target.value })}
              />
            </div>
            <div>
              <label className="text-xs text-slate-500">Event date</label>
              <input
                type="date"
                className={inputClass}
                value={form.preferredDate}
                onChange={(e) => setForm({ ...form, preferredDate: e.target.value })}
              />
            </div>
            <label className="mt-6 flex items-center gap-2 text-sm text-slate-700">
              <input
                type="checkbox"
                className="h-4 w-4 rounded border-slate-300"
                checked={form.dateFlexible}
                onChange={(e) => setForm({ ...form, dateFlexible: e.target.checked })}
              />
              Date is flexible
            </label>
          </div>
        </div>

        <div>
          <p className={labelClass}>Budget range (₹)</p>
          <div className="mt-2 grid gap-3 sm:grid-cols-2">
            <div>
              <label className="text-xs text-slate-500">Minimum</label>
              <input
                type="number"
                min={0}
                className={inputClass}
                value={form.budgetMin}
                onChange={(e) => setForm({ ...form, budgetMin: e.target.value })}
              />
            </div>
            <div>
              <label className="text-xs text-slate-500">Maximum</label>
              <input
                type="number"
                min={0}
                className={inputClass}
                value={form.budgetMax}
                onChange={(e) => setForm({ ...form, budgetMax: e.target.value })}
              />
            </div>
          </div>
        </div>

        <div>
          <p className={labelClass}>Venue preferences</p>
          <div className="mt-2 grid gap-3 sm:grid-cols-3">
            <div>
              <label className="text-xs text-slate-500">Indoor / outdoor</label>
              <select
                className={inputClass}
                value={form.indoorOutdoor}
                onChange={(e) => setForm({ ...form, indoorOutdoor: e.target.value })}
              >
                <option value="">Select…</option>
                {CONCIERGE_INDOOR_OUTDOOR.map((v) => (
                  <option key={v} value={v}>
                    {formatConciergeLabel(v)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-xs text-slate-500">Venue type</label>
              <select
                className={inputClass}
                value={form.venueTypePreference}
                onChange={(e) => setForm({ ...form, venueTypePreference: e.target.value })}
              >
                <option value="">Select…</option>
                {CONCIERGE_VENUE_TYPES.map((v) => (
                  <option key={v} value={v}>
                    {formatConciergeLabel(v)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-xs text-slate-500">Food preference</label>
              <select
                className={inputClass}
                value={form.foodPreference}
                onChange={(e) => setForm({ ...form, foodPreference: e.target.value })}
              >
                <option value="">Select…</option>
                {CONCIERGE_FOOD_PREFERENCES.map((v) => (
                  <option key={v} value={v}>
                    {formatConciergeLabel(v)}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        <div>
          <p className={labelClass}>Services needed</p>
          <div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {triState(form.decorationRequired, (v) => setForm({ ...form, decorationRequired: v }), 'Decoration')}
            {triState(form.photographyRequired, (v) => setForm({ ...form, photographyRequired: v }), 'Photography')}
            {triState(form.entertainmentRequired, (v) => setForm({ ...form, entertainmentRequired: v }), 'Entertainment')}
            {triState(form.parkingRequired, (v) => setForm({ ...form, parkingRequired: v }), 'Parking')}
            {triState(form.roomsRequired, (v) => setForm({ ...form, roomsRequired: v }), 'Rooms required')}
            {triState(form.accommodationRequired, (v) => setForm({ ...form, accommodationRequired: v }), 'Accommodation')}
          </div>
          {form.roomsRequired ? (
            <div className="mt-3 max-w-xs">
              <label className="text-xs text-slate-500">Rooms count</label>
              <input
                type="number"
                min={1}
                className={inputClass}
                value={form.roomsCount}
                onChange={(e) => setForm({ ...form, roomsCount: e.target.value })}
              />
            </div>
          ) : null}
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className={labelClass}>Special requirements</label>
            <textarea
              className={textareaClass}
              rows={3}
              value={form.specialRequirements}
              onChange={(e) => setForm({ ...form, specialRequirements: e.target.value })}
            />
          </div>
          <div>
            <label className={labelClass}>Additional notes</label>
            <textarea
              className={textareaClass}
              rows={3}
              value={form.additionalNotes}
              onChange={(e) => setForm({ ...form, additionalNotes: e.target.value })}
            />
          </div>
        </div>
      </fieldset>

      {canEdit ? (
        <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-4">
          <button
            type="submit"
            disabled={disabled}
            className="inline-flex h-10 items-center gap-2 rounded-xl bg-slate-900 px-4 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            Save
          </button>
          <button
            type="button"
            disabled={disabled}
            onClick={(e) => void submit(e, true)}
            className="inline-flex h-10 items-center rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-60"
          >
            Mark discovery done
          </button>
        </div>
      ) : (
        <p className="text-xs text-amber-700">Claim this lead to edit requirements.</p>
      )}
    </form>
  );
}

export function ConciergeJourneyStrip({ activeStep = 0 }: { activeStep?: number }) {
  const steps = ['Discovery', 'Recommend', 'Assist', 'Book'];
  return (
    <ol className="flex flex-wrap gap-1.5">
      {steps.map((label, index) => {
        const active = index === activeStep;
        const done = index < activeStep;
        return (
          <li
            key={label}
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium ${
              active
                ? 'bg-slate-900 text-white'
                : done
                  ? 'bg-slate-100 text-slate-700'
                  : 'bg-slate-50 text-slate-400'
            }`}
          >
            <span className="tabular-nums opacity-70">{index + 1}</span>
            {label}
          </li>
        );
      })}
    </ol>
  );
}
