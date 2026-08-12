import { useCallback, useEffect, useState } from 'react';
import { LocateFixed, MapPin, Sparkles } from 'lucide-react';
import { Button, Input } from '@/components/design-system';
import { RecommendationCard } from '@/components/venues/recommendation-card';
import {
  fetchRecommendations,
  type RecommendationCardData,
} from '@/lib/recommendations';
import { Skeleton, cn } from '@venue-manager/ui';

const EVENT_TYPES = [
  { label: 'Wedding', value: 'WEDDING' },
  { label: 'Reception', value: 'RECEPTION' },
  { label: 'Engagement', value: 'ENGAGEMENT' },
  { label: 'Birthday', value: 'BIRTHDAY' },
  { label: 'Corporate', value: 'CORPORATE' },
  { label: 'Baby Shower', value: 'BABY_SHOWER' },
  { label: 'Others', value: 'OTHER' },
] as const;

type FormState = {
  eventType: string;
  city: string;
  guestCount: string;
  budget: string;
  preferredDate: string;
  indoorOutdoor: string;
  latitude?: number;
  longitude?: number;
};

type RecMode = 'suggestions' | 'recommended';

const fieldClass =
  'h-11 w-full border border-border bg-background/80 px-3 text-sm outline-none transition focus:border-primary';

interface Props {
  className?: string;
}

export function RequirementForm({ className }: Props) {
  const [form, setForm] = useState<FormState>({
    eventType: 'WEDDING',
    city: '',
    guestCount: '',
    budget: '',
    preferredDate: '',
    indoorOutdoor: '',
  });
  const [recs, setRecs] = useState<RecommendationCardData[]>([]);
  const [nearby, setNearby] = useState<RecommendationCardData[]>([]);
  const [recMode, setRecMode] = useState<RecMode>('suggestions');
  const [loading, setLoading] = useState(true);
  const [locating, setLocating] = useState(false);
  const [locError, setLocError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const loadPopularSuggestions = useCallback(async () => {
    setLoading(true);
    setRecMode('suggestions');
    try {
      const data = await fetchRecommendations({
        mode: 'popular',
        limit: 12,
      });
      setRecs(data);
    } catch {
      setRecs([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadPopularSuggestions();
  }, [loadPopularSuggestions]);

  const hasAnyPreference =
    Boolean(form.city.trim()) ||
    Boolean(form.guestCount) ||
    Boolean(form.budget) ||
    Boolean(form.preferredDate) ||
    Boolean(form.indoorOutdoor) ||
    form.latitude != null;

  const findRecommendations = async () => {
    if (!hasAnyPreference) {
      setSubmitError('Add at least a city, guests, budget, or date — then find matches.');
      return;
    }
    setSubmitError(null);
    setLoading(true);
    setRecMode('recommended');
    try {
      const data = await fetchRecommendations({
        city: form.city || undefined,
        eventType: form.eventType || undefined,
        guestCount: form.guestCount ? Number(form.guestCount) : undefined,
        budget: form.budget ? Number(form.budget) : undefined,
        preferredDate: form.preferredDate || undefined,
        indoorOutdoor: form.indoorOutdoor || undefined,
        latitude: form.latitude,
        longitude: form.longitude,
        mode: 'recommend',
        limit: 12,
      });
      setRecs(data);
    } catch {
      setRecs([]);
    } finally {
      setLoading(false);
    }
  };

  const detectLocation = () => {
    if (!navigator.geolocation) {
      setLocError('Geolocation is not supported on this device');
      return;
    }
    setLocating(true);
    setLocError(null);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const latitude = pos.coords.latitude;
        const longitude = pos.coords.longitude;
        setForm((f) => ({ ...f, latitude, longitude }));
        try {
          const near = await fetchRecommendations({
            latitude,
            longitude,
            mode: 'nearby',
            limit: 8,
          });
          setNearby(near);
          if (!form.city && near[0]?.city) {
            setForm((f) => ({ ...f, city: near[0]!.city, latitude, longitude }));
          }
        } catch {
          /* ignore */
        } finally {
          setLocating(false);
        }
      },
      () => {
        setLocError('Location permission denied — enter city manually');
        setLocating(false);
      },
      { enableHighAccuracy: false, timeout: 10000 },
    );
  };

  return (
    <div className={cn('space-y-8', className)}>
      <div className="border border-border/70 bg-card/70 p-5 shadow-soft backdrop-blur-md md:p-7">
        <div className="mb-5 flex items-center gap-2 text-primary">
          <Sparkles className="h-4 w-4" />
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em]">Tell us your event</p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div className="sm:col-span-2 lg:col-span-1">
            <label className="mb-1.5 block text-[10px] font-semibold uppercase tracking-wider text-subtle">
              Event type
            </label>
            <select
              className={fieldClass}
              value={form.eventType}
              onChange={(e) => setForm({ ...form, eventType: e.target.value })}
            >
              {EVENT_TYPES.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-[10px] font-semibold uppercase tracking-wider text-subtle">
              City / location
            </label>
            <div className="flex gap-2">
              <Input
                value={form.city}
                onChange={(e) => setForm({ ...form, city: e.target.value })}
                placeholder="e.g. South Bangalore"
                className="h-11"
              />
              <Button
                type="button"
                variant="outline"
                className="h-11 shrink-0 px-3"
                onClick={detectLocation}
                disabled={locating}
                aria-label="Detect location"
              >
                <LocateFixed className={cn('h-4 w-4', locating && 'animate-pulse')} />
              </Button>
            </div>
            {locError ? <p className="mt-1 text-[11px] text-red-600">{locError}</p> : null}
          </div>

          <div>
            <label className="mb-1.5 block text-[10px] font-semibold uppercase tracking-wider text-subtle">
              Guests
            </label>
            <Input
              type="number"
              min={1}
              value={form.guestCount}
              onChange={(e) => setForm({ ...form, guestCount: e.target.value })}
              placeholder="500"
              className="h-11"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-[10px] font-semibold uppercase tracking-wider text-subtle">
              Budget (₹)
            </label>
            <Input
              type="number"
              min={0}
              value={form.budget}
              onChange={(e) => setForm({ ...form, budget: e.target.value })}
              placeholder="1500000"
              className="h-11"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-[10px] font-semibold uppercase tracking-wider text-subtle">
              Preferred date
            </label>
            <Input
              type="date"
              value={form.preferredDate}
              onChange={(e) => setForm({ ...form, preferredDate: e.target.value })}
              className="h-11"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-[10px] font-semibold uppercase tracking-wider text-subtle">
              Indoor / outdoor
            </label>
            <select
              className={fieldClass}
              value={form.indoorOutdoor}
              onChange={(e) => setForm({ ...form, indoorOutdoor: e.target.value })}
            >
              <option value="">Either</option>
              <option value="INDOOR">Indoor</option>
              <option value="OUTDOOR">Outdoor</option>
              <option value="EITHER">Flexible</option>
            </select>
          </div>
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-3">
          <Button type="button" onClick={() => void findRecommendations()} disabled={loading}>
            Find matching venues
          </Button>
          {recMode === 'recommended' ? (
            <Button
              type="button"
              variant="outline"
              onClick={() => void loadPopularSuggestions()}
              disabled={loading}
            >
              Show popular suggestions
            </Button>
          ) : null}
          {submitError ? <p className="text-[11px] text-red-600">{submitError}</p> : null}
        </div>
      </div>

      {nearby.length > 0 ? (
        <section>
          <div className="mb-4 flex items-center gap-2">
            <MapPin className="h-4 w-4 text-primary" />
            <h2 className="font-display text-xl text-foreground">Popular venues near you</h2>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {nearby.map((v) => (
              <RecommendationCard key={`near-${v.id}`} venue={v} />
            ))}
          </div>
        </section>
      ) : null}

      <section>
        <div className="mb-4 flex items-end justify-between gap-3">
          <div>
            <h2 className="font-display text-xl text-foreground">
              {recMode === 'recommended' ? 'Recommended for you' : 'Popular suggestions'}
            </h2>
            <p className="mt-1 text-sm text-subtle">
              {recMode === 'recommended'
                ? 'Ranked by capacity, budget, location, and popularity based on your preferences.'
                : 'Featured and trending venues to explore — add your preferences above and click Find matching venues for a personalised shortlist.'}
            </p>
          </div>
        </div>

        {loading ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="h-72 w-full" />
            ))}
          </div>
        ) : recs.length === 0 ? (
          <div className="border border-dashed border-border px-6 py-12 text-center">
            <p className="text-sm text-subtle">
              {recMode === 'recommended'
                ? 'No matches yet — try adjusting city, guests, or budget.'
                : 'No venues available yet. Check back soon.'}
            </p>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {recs.map((v) => (
              <RecommendationCard key={v.id} venue={v} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
