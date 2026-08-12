import { useNavigate } from 'react-router-dom';
import { useEffect, useRef, useState } from 'react';
import { Search } from 'lucide-react';
import { cn } from '@venue-manager/ui';
import { CITIES } from '@/lib/constants';
import { fetchAutocomplete } from '@/lib/recommendations';

interface VenueSearchFormProps {
  defaultCity?: string;
  defaultQuery?: string;
  defaultGuests?: string;
  compact?: boolean;
  className?: string;
}

const controlClass =
  'h-full w-full min-w-0 bg-transparent font-body text-[13px] leading-none text-foreground outline-none placeholder:text-subtle';

export function VenueSearchForm({
  defaultCity = '',
  defaultQuery = '',
  defaultGuests = '',
  compact = false,
  className,
}: VenueSearchFormProps) {
  const navigate = useNavigate();
  const [city, setCity] = useState(defaultCity);
  const [query, setQuery] = useState(defaultQuery);
  const [guests, setGuests] = useState(defaultGuests);
  const [suggestions, setSuggestions] = useState<Awaited<ReturnType<typeof fetchAutocomplete>> | null>(
    null,
  );
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (query.trim().length < 2) {
      setSuggestions(null);
      return;
    }
    const t = window.setTimeout(() => {
      void fetchAutocomplete(query.trim())
        .then((data) => {
          setSuggestions(data);
          setOpen(true);
        })
        .catch(() => setSuggestions(null));
    }, 250);
    return () => window.clearTimeout(t);
  }, [query]);

  useEffect(() => {
    const onDoc = (e: MouseEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (city) params.set('city', city);
    if (query.trim()) params.set('query', query.trim());
    if (guests) params.set('minCapacity', guests);
    navigate(`/venues${params.toString() ? `?${params}` : ''}`);
    setOpen(false);
  };

  const dropdown =
    open && suggestions ? (
      <div className="absolute left-0 right-0 top-[calc(100%+4px)] z-30 max-h-72 overflow-auto border border-border bg-card shadow-card">
        {suggestions.venues.length > 0 ? (
          <div className="border-b border-border p-2">
            <p className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-subtle">
              Venues
            </p>
            {suggestions.venues.map((v) => (
              <button
                key={v.id}
                type="button"
                className="block w-full px-2 py-2 text-left text-sm hover:bg-surface"
                onClick={() => {
                  navigate(`/venues/${v.slug}`);
                  setOpen(false);
                }}
              >
                <span className="font-medium">{v.name}</span>
                <span className="mt-0.5 block text-xs text-subtle">
                  {v.city?.name || v.address}
                </span>
              </button>
            ))}
          </div>
        ) : null}
        {suggestions.cities.length > 0 ? (
          <div className="border-b border-border p-2">
            <p className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-subtle">
              Cities
            </p>
            {suggestions.cities.map((c) => (
              <button
                key={c.id}
                type="button"
                className="block w-full px-2 py-2 text-left text-sm hover:bg-surface"
                onClick={() => {
                  setCity(c.slug);
                  setQuery('');
                  setOpen(false);
                  navigate(`/venues?city=${encodeURIComponent(c.slug)}`);
                }}
              >
                {c.name}, {c.state}
              </button>
            ))}
          </div>
        ) : null}
        {suggestions.localities.length > 0 ? (
          <div className="p-2">
            <p className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-subtle">
              Localities
            </p>
            {suggestions.localities.map((l) => (
              <button
                key={l.id}
                type="button"
                className="block w-full px-2 py-2 text-left text-sm hover:bg-surface"
                onClick={() => {
                  setQuery(l.name);
                  if (l.city?.slug) setCity(l.city.slug);
                  setOpen(false);
                }}
              >
                {l.name}
                {l.city?.name ? ` · ${l.city.name}` : ''}
              </button>
            ))}
          </div>
        ) : null}
        {!suggestions.venues.length && !suggestions.cities.length && !suggestions.localities.length ? (
          <p className="px-4 py-3 text-sm text-subtle">No matches</p>
        ) : null}
      </div>
    ) : null;

  if (compact) {
    return (
      <div ref={wrapRef} className={cn('relative', className)}>
        <form
          onSubmit={handleSubmit}
          className="flex h-10 max-w-md overflow-hidden border border-border bg-card"
        >
          <input
            type="text"
            placeholder="Search venues…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onFocus={() => suggestions && setOpen(true)}
            className={cn(controlClass, 'px-3')}
          />
          <button
            type="submit"
            className="flex h-10 w-10 shrink-0 items-center justify-center bg-primary text-primary-foreground"
            aria-label="Search"
          >
            <Search className="h-3.5 w-3.5" />
          </button>
        </form>
        {dropdown}
      </div>
    );
  }

  return (
    <div ref={wrapRef} className={cn('relative w-full max-w-xl', className)}>
      <form
        onSubmit={handleSubmit}
        className="flex h-11 w-full overflow-hidden border border-border bg-card shadow-soft"
      >
        <div className="flex h-11 min-w-0 flex-[0.9] items-center gap-2 border-r border-border px-3">
          <label htmlFor="search-city" className="sr-only">
            City
          </label>
          <span className="hidden shrink-0 text-[9px] font-medium uppercase tracking-[0.14em] text-subtle md:inline">
            City
          </span>
          <select
            id="search-city"
            value={city}
            onChange={(e) => setCity(e.target.value)}
            className={controlClass}
          >
            <option value="">Any</option>
            {CITIES.map((c) => (
              <option key={c.slug} value={c.slug}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
        <div className="flex h-11 min-w-0 flex-[1.4] items-center border-r border-border px-3">
          <input
            type="text"
            placeholder="Venue, locality, landmark…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onFocus={() => suggestions && setOpen(true)}
            className={controlClass}
          />
        </div>
        <div className="flex h-11 w-20 items-center px-2 md:w-24">
          <input
            type="number"
            min={1}
            placeholder="Guests"
            value={guests}
            onChange={(e) => setGuests(e.target.value)}
            className={controlClass}
          />
        </div>
        <button
          type="submit"
          className="flex h-11 w-11 shrink-0 items-center justify-center bg-primary text-primary-foreground"
          aria-label="Search"
        >
          <Search className="h-4 w-4" />
        </button>
      </form>
      {dropdown}
    </div>
  );
}
