import { useEffect, useId, useRef, useState } from 'react';
import { Building2, Check, ChevronDown, LayoutGrid, Loader2 } from 'lucide-react';
import { cn } from '@venue-manager/ui';
import { ALL_VENUES, useVenue } from '@/lib/venue-context';

/** Persistent venue scope control — lives in the workspace header. */
export function VenueSwitcher() {
  const { venues, selectedId, setSelectedId, scopeLabel, isAllVenues, loading } = useVenue();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const listId = useId();

  useEffect(() => {
    if (!open) return;
    const onPointer = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  if (loading && venues.length === 0) {
    return (
      <div className="inline-flex h-9 items-center gap-2 rounded-xl border border-[hsl(var(--ws-surface-muted))] bg-[hsl(var(--ws-canvas))] px-2.5 text-xs text-[hsl(var(--ws-ink-muted))]">
        <Loader2 className="h-3.5 w-3.5 animate-spin text-[hsl(var(--ws-secondary))]" />
        <span className="font-medium">Loading…</span>
      </div>
    );
  }

  if (venues.length === 0) {
    return (
      <div className="inline-flex h-9 items-center gap-2 rounded-xl border border-dashed border-[hsl(var(--ws-mist))] bg-white px-2.5 text-xs text-[hsl(var(--ws-ink-muted))]">
        <Building2 className="h-3.5 w-3.5 text-[hsl(var(--ws-secondary))]" />
        <span className="font-medium">No venues</span>
      </div>
    );
  }

  const pick = (id: string) => {
    setSelectedId(id);
    setOpen(false);
  };

  return (
    <div ref={rootRef} className="relative min-w-0 max-w-[220px]">
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        title={`Working in ${scopeLabel}`}
        onClick={() => setOpen((v) => !v)}
        className={cn(
          'group flex h-9 w-full min-w-[160px] items-center gap-2 rounded-xl border bg-white pl-1 pr-2 text-left transition',
          open
            ? 'border-[hsl(var(--ws-mist))] ring-2 ring-[hsl(var(--ws-accent)/0.2)]'
            : 'border-[hsl(var(--ws-surface-muted))] hover:border-[hsl(var(--ws-mist))]',
        )}
      >
        <span
          className={cn(
            'flex h-6 w-6 shrink-0 items-center justify-center rounded-lg',
            isAllVenues
              ? 'bg-[hsl(var(--ws-mist)/0.45)] text-[hsl(var(--ws-primary))]'
              : 'bg-[hsl(var(--ws-primary))] text-white',
          )}
        >
          {isAllVenues ? <LayoutGrid className="h-3 w-3" /> : <Building2 className="h-3 w-3" />}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[9px] font-semibold uppercase leading-none tracking-[0.12em] text-[hsl(var(--ws-secondary))]">
            Working in
          </span>
          <span className="mt-0.5 block truncate text-xs font-semibold leading-tight text-[hsl(var(--ws-ink))]">
            {scopeLabel}
          </span>
        </span>
        <ChevronDown
          className={cn(
            'h-3.5 w-3.5 shrink-0 text-[hsl(var(--ws-secondary))] transition duration-200',
            open && 'rotate-180',
          )}
        />
      </button>

      {open ? (
        <div
          id={listId}
          role="listbox"
          aria-label="Select venue"
          className="absolute left-0 top-[calc(100%+0.35rem)] z-50 w-[min(100vw-2rem,260px)] overflow-hidden rounded-xl border border-[hsl(var(--ws-surface-muted))] bg-white shadow-[0_8px_28px_rgb(5_91_101_/_0.12)]"
        >
          <div className="border-b border-[hsl(var(--ws-surface-muted))] bg-[hsl(var(--ws-canvas))] px-3 py-2">
            <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[hsl(var(--ws-secondary))]">
              Switch venue
            </p>
          </div>
          <ul className="max-h-[min(50vh,280px)] overflow-y-auto p-1">
            {venues.length > 1 ? (
              <li>
                <button
                  type="button"
                  role="option"
                  aria-selected={isAllVenues}
                  onClick={() => pick(ALL_VENUES)}
                  className={cn(
                    'flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left transition',
                    isAllVenues
                      ? 'bg-[hsl(var(--ws-primary))] text-white'
                      : 'hover:bg-[hsl(var(--ws-canvas))]',
                  )}
                >
                  <span
                    className={cn(
                      'flex h-7 w-7 shrink-0 items-center justify-center rounded-lg',
                      isAllVenues
                        ? 'bg-white/15 text-white'
                        : 'bg-[hsl(var(--ws-mist)/0.4)] text-[hsl(var(--ws-primary))]',
                    )}
                  >
                    <LayoutGrid className="h-3.5 w-3.5" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-xs font-semibold">All venues</span>
                    <span
                      className={cn(
                        'block truncate text-[10px]',
                        isAllVenues ? 'text-white/75' : 'text-[hsl(var(--ws-ink-muted))]',
                      )}
                    >
                      {venues.length} properties
                    </span>
                  </span>
                  {isAllVenues ? <Check className="h-3.5 w-3.5 shrink-0" /> : null}
                </button>
              </li>
            ) : null}

            {venues.map((v) => {
              const active = selectedId === v.id;
              return (
                <li key={v.id}>
                  <button
                    type="button"
                    role="option"
                    aria-selected={active}
                    onClick={() => pick(v.id)}
                    className={cn(
                      'flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left transition',
                      active
                        ? 'bg-[hsl(var(--ws-primary))] text-white'
                        : 'hover:bg-[hsl(var(--ws-canvas))]',
                    )}
                  >
                    <span
                      className={cn(
                        'flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[10px] font-bold',
                        active
                          ? 'bg-white/15 text-white'
                          : 'bg-[hsl(var(--ws-primary))] text-white',
                      )}
                    >
                      {v.businessName.slice(0, 1).toUpperCase()}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-xs font-semibold">{v.businessName}</span>
                      <span
                        className={cn(
                          'block truncate text-[10px]',
                          active ? 'text-white/75' : 'text-[hsl(var(--ws-ink-muted))]',
                        )}
                      >
                        {[v.city, v.state].filter(Boolean).join(', ') || v.type}
                        {v.status !== 'APPROVED' ? ` · ${v.status}` : ''}
                      </span>
                    </span>
                    {active ? <Check className="h-3.5 w-3.5 shrink-0" /> : null}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      ) : null}

      <span className="sr-only" aria-live="polite">
        Viewing {scopeLabel}
      </span>
    </div>
  );
}
