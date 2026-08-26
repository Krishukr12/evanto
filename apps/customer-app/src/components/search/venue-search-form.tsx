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
  'h-full w-full min-w-0 bg-transparent font-body text-sm leading-none text-foreground outline-none placeholder:text-muted-foreground';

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
            <p className="px-2 py-1 font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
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
                <span className="mt-0.5 block text-xs text-muted-foreground">
                  {v.city?.name || v.address}
                </span>
              </button>
            ))}
          </div>
        ) : null}
        {suggestions.cities.length > 0 ? (
          <div className="border-b border-border p-2">
            <p className="px-2 py-1 font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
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
            <p className="px-2 py-1 font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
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
          <p className="px-4 py-3 text-sm text-muted-foreground">No matches</p>
        ) : null}
      </div>
    ) : null;

  if (compact) {
    return (
      <div ref={wrapRef} className={cn('relative', className)}>
        <form
          onSubmit={handleSubmit}
          className="flex h-11 max-w-md overflow-hidden border border-border bg-card"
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
            className="flex h-11 w-11 shrink-0 items-center justify-center bg-primary text-primary-foreground"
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
    <div ref={wrapRef} className={cn('relative w-full', className)}>
      <form
        onSubmit={handleSubmit}
        className="grid border border-border bg-card p-5 shadow-search sm:grid-cols-2 lg:grid-cols-[1.2fr_1.4fr_0.8fr_auto] lg:items-end lg:gap-0 lg:p-[21px]"
      >
        <div className="border-b border-border py-3 lg:border-b-0 lg:border-r lg:py-0 lg:pr-[17px]">
          <label htmlFor="search-city" className="mb-2 block text-[11px] text-muted-foreground">
            Where?
          </label>
          <select id="search-city" value={city} onChange={(e) => setCity(e.target.value)} className={controlClass}>
            <option value="">Any city</option>
            {CITIES.map((c) => (
              <option key={c.slug} value={c.slug}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
        <div className="border-b border-border py-3 lg:border-b-0 lg:border-r lg:px-[17px] lg:py-0">
          <label htmlFor="search-query" className="mb-2 block text-[11px] text-muted-foreground">
            Venue or locality
          </label>
          <input
            id="search-query"
            type="text"
            placeholder="Search venues…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onFocus={() => suggestions && setOpen(true)}
            className={controlClass}
          />
        </div>
        <div className="border-b border-border py-3 lg:border-b-0 lg:px-[17px] lg:py-0">
          <label htmlFor="search-guests" className="mb-2 block text-[11px] text-muted-foreground">
            Guests
          </label>
          <input
            id="search-guests"
            type="number"
            min={1}
            placeholder="Any"
            value={guests}
            onChange={(e) => setGuests(e.target.value)}
            className={controlClass}
          />
        </div>
        <button
          type="submit"
          className="mt-3 inline-flex h-12 items-center justify-center gap-2 bg-primary px-5 text-[13px] font-semibold text-white transition-all hover:-translate-y-0.5 hover:bg-primary-hover lg:ml-[17px] lg:mt-0 lg:whitespace-nowrap"
        >
          <Search className="h-4 w-4" />
          Search venues
        </button>
      </form>
      {dropdown}
    </div>
  );
}
