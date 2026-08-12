import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Loader2, Sparkles } from 'lucide-react';
import { cn } from '@venue-manager/ui';
import { CITIES } from '@/lib/constants';
import { fetchApi } from '@/lib/api';

const EVENT_TYPES = [
  'WEDDING',
  'RECEPTION',
  'BIRTHDAY',
  'CORPORATE',
  'CONFERENCE',
  'ENGAGEMENT',
  'ANNIVERSARY',
  'COCKTAIL',
  'OTHER',
] as const;

type MatchResponse = {
  lead: { id: string; leadNumber: string; status: string };
  suggestions: {
    matchMode?: string;
    preferredCity?: string | null;
    candidateCount?: number;
    items: Array<{
      score: number;
      reasons: string[];
      business: {
        id: string;
        businessName: string;
        slug: string;
        city: string;
        capacityMax?: number | null;
        basePrice?: number | string | null;
        rating?: number | null;
      };
    }>;
  } | null;
};

const fieldClass =
  'mt-1.5 h-10 w-full border border-border bg-card px-3 text-sm text-foreground outline-none focus:border-primary';
const labelClass = 'text-[10px] font-medium uppercase tracking-[0.14em] text-subtle';

export function VenueMatchForm({ className }: { className?: string }) {
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [customerName, setCustomerName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [city, setCity] = useState('Bangalore');
  const [guests, setGuests] = useState('80');
  const [eventType, setEventType] = useState<string>('WEDDING');
  const [date, setDate] = useState('');
  const [budgetMin, setBudgetMin] = useState('');
  const [budgetMax, setBudgetMax] = useState('');
  const [indoorOutdoor, setIndoorOutdoor] = useState('');
  const [parking, setParking] = useState(false);
  const [rooms, setRooms] = useState(false);
  const [decoration, setDecoration] = useState(false);
  const [notes, setNotes] = useState('');

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!customerName.trim() || !phone.trim() || !city.trim()) {
      setError('Name, phone, and city are required.');
      return;
    }
    setBusy(true);
    try {
      const payload: Record<string, unknown> = {
        customerName: customerName.trim(),
        phone: phone.replace(/\D/g, '').slice(-10),
        preferredCity: city.trim(),
        source: 'NEED_HELP_BOOKING',
        limit: 12,
      };
      if (email.trim()) payload.email = email.trim().toLowerCase();
      if (guests) payload.guestCount = Number(guests);
      if (eventType) payload.eventType = eventType;
      if (date) payload.preferredDate = date;
      if (budgetMin) payload.budgetMin = Number(budgetMin);
      if (budgetMax) payload.budgetMax = Number(budgetMax);
      if (indoorOutdoor) payload.indoorOutdoor = indoorOutdoor;
      if (parking) payload.parkingRequired = true;
      if (rooms) payload.roomsRequired = true;
      if (decoration) payload.decorationRequired = true;
      if (notes.trim()) payload.additionalNotes = notes.trim();

      const data = await fetchApi<MatchResponse>('/public/venue-matches', {
        method: 'POST',
        body: JSON.stringify(payload),
      });

      navigate('/matches', { state: { match: data } });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not find matches');
    } finally {
      setBusy(false);
    }
  };

  return (
    <form
      onSubmit={(e) => void onSubmit(e)}
      className={cn('space-y-4 border border-border bg-card p-4 shadow-soft md:p-5', className)}
    >
      <div className="flex items-start gap-2">
        <Sparkles className="mt-0.5 h-4 w-4 text-primary" />
        <div>
          <p className="text-sm font-semibold text-foreground">Get matched venues</p>
          <p className="mt-0.5 text-xs text-subtle">
            Tell us your event needs — we suggest venues and a booking consultant can help you
            finalize.
          </p>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className={labelClass}>Your name</label>
          <input
            className={fieldClass}
            value={customerName}
            onChange={(e) => setCustomerName(e.target.value)}
            required
          />
        </div>
        <div>
          <label className={labelClass}>Phone</label>
          <input
            className={fieldClass}
            inputMode="numeric"
            value={phone}
            onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
            placeholder="10-digit mobile"
            required
          />
        </div>
        <div>
          <label className={labelClass}>Email (optional)</label>
          <input
            className={fieldClass}
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>
        <div>
          <label className={labelClass}>City</label>
          <select
            className={fieldClass}
            value={city}
            onChange={(e) => setCity(e.target.value)}
            required
          >
            {CITIES.map((c) => (
              <option key={c.slug} value={c.name}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className={labelClass}>Event type</label>
          <select
            className={fieldClass}
            value={eventType}
            onChange={(e) => setEventType(e.target.value)}
          >
            {EVENT_TYPES.map((t) => (
              <option key={t} value={t}>
                {t.replace(/_/g, ' ')}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className={labelClass}>Guests</label>
          <input
            className={fieldClass}
            inputMode="numeric"
            value={guests}
            onChange={(e) => setGuests(e.target.value.replace(/\D/g, ''))}
          />
        </div>
        <div>
          <label className={labelClass}>Preferred date</label>
          <input
            className={fieldClass}
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
        </div>
        <div>
          <label className={labelClass}>Indoor / outdoor</label>
          <select
            className={fieldClass}
            value={indoorOutdoor}
            onChange={(e) => setIndoorOutdoor(e.target.value)}
          >
            <option value="">Either</option>
            <option value="INDOOR">Indoor</option>
            <option value="OUTDOOR">Outdoor</option>
            <option value="EITHER">Both ok</option>
          </select>
        </div>
        <div>
          <label className={labelClass}>Budget min (₹)</label>
          <input
            className={fieldClass}
            inputMode="numeric"
            value={budgetMin}
            onChange={(e) => setBudgetMin(e.target.value.replace(/\D/g, ''))}
          />
        </div>
        <div>
          <label className={labelClass}>Budget max (₹)</label>
          <input
            className={fieldClass}
            inputMode="numeric"
            value={budgetMax}
            onChange={(e) => setBudgetMax(e.target.value.replace(/\D/g, ''))}
          />
        </div>
      </div>

      <div className="flex flex-wrap gap-4 text-sm text-foreground">
        <label className="inline-flex items-center gap-2">
          <input type="checkbox" checked={parking} onChange={(e) => setParking(e.target.checked)} />
          Parking
        </label>
        <label className="inline-flex items-center gap-2">
          <input type="checkbox" checked={rooms} onChange={(e) => setRooms(e.target.checked)} />
          Rooms
        </label>
        <label className="inline-flex items-center gap-2">
          <input
            type="checkbox"
            checked={decoration}
            onChange={(e) => setDecoration(e.target.checked)}
          />
          Decoration
        </label>
      </div>

      <div>
        <label className={labelClass}>Notes</label>
        <textarea
          className="mt-1.5 w-full border border-border bg-card px-3 py-2 text-sm outline-none focus:border-primary"
          rows={2}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Looking for something big…"
        />
      </div>

      {error ? <p className="text-sm text-destructive">{error}</p> : null}

      <button
        type="submit"
        disabled={busy}
        className="inline-flex h-11 w-full items-center justify-center gap-2 bg-primary px-4 text-xs font-medium uppercase tracking-wider text-primary-foreground transition hover:bg-primary-hover disabled:opacity-60"
      >
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
        Match venues for me
      </button>
    </form>
  );
}
