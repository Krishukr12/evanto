import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Building2,
  CalendarDays,
  Loader2,
  Package,
  Search,
  UserRound,
  Users,
  X,
} from 'lucide-react';
import { useEntitlementsOptional } from '@/lib/entitlement-context';
import { useVenue } from '@/lib/venue-context';
import {
  fetchOwnerBookings,
  fetchOwnerBusinesses,
  fetchOwnerCustomers,
  fetchOwnerInventory,
  fetchOwnerLeads,
  fetchOwnerStaff,
} from '@/lib/owner';

type SearchHit = {
  id: string;
  group: string;
  title: string;
  subtitle: string;
  href: string;
  icon: typeof Search;
};

export function GlobalSearchDialog({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const navigate = useNavigate();
  const { businessIdParam } = useVenue();
  const entitlements = useEntitlementsOptional();
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [hits, setHits] = useState<SearchHit[]>([]);
  const [active, setActive] = useState(0);

  useEffect(() => {
    if (!open) return;
    setQuery('');
    setHits([]);
    setActive(0);
    const t = window.setTimeout(() => inputRef.current?.focus(), 20);
    return () => window.clearTimeout(t);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  useEffect(() => {
    if (!open) return;
    const q = query.trim().toLowerCase();
    if (q.length < 1) {
      setHits([]);
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    const timer = window.setTimeout(() => {
      void (async () => {
        try {
          const canCrm = entitlements?.hasFeature('module.crm') ?? true;
          const canStaff = entitlements?.hasFeature('module.staff') ?? true;
          const canInventory = entitlements?.hasFeature('module.inventory') ?? true;

          const [bookings, businesses, leads, customers, staff, inventory] = await Promise.all([
            fetchOwnerBookings(businessIdParam),
            fetchOwnerBusinesses(),
            canCrm
              ? fetchOwnerLeads(businessIdParam ? { businessId: businessIdParam } : undefined)
              : Promise.resolve([]),
            canCrm ? fetchOwnerCustomers(q, businessIdParam) : Promise.resolve([]),
            canStaff ? fetchOwnerStaff(businessIdParam) : Promise.resolve([]),
            canInventory ? fetchOwnerInventory(businessIdParam) : Promise.resolve([]),
          ]);
          if (cancelled) return;

          const next: SearchHit[] = [];

          for (const b of businesses) {
            const hay = `${b.businessName} ${b.city} ${b.state} ${b.slug}`.toLowerCase();
            if (!hay.includes(q)) continue;
            next.push({
              id: `biz-${b.id}`,
              group: 'Venues',
              title: b.businessName,
              subtitle: `${b.city}, ${b.state} · ${b.status}`,
              href: `/businesses/${b.id}`,
              icon: Building2,
            });
          }

          for (const b of bookings) {
            const name = `${b.customer?.firstName || ''} ${b.customer?.lastName || ''}`.trim();
            const hay =
              `${b.bookingNumber} ${name} ${b.customer?.email || ''} ${b.customer?.phone || ''} ${b.business?.businessName || ''} ${b.eventType} ${b.status}`.toLowerCase();
            if (!hay.includes(q)) continue;
            next.push({
              id: `bk-${b.id}`,
              group: 'Bookings',
              title: b.bookingNumber,
              subtitle: `${name || 'Guest'} · ${b.business?.businessName || 'Venue'} · ${b.status}`,
              href: '/bookings',
              icon: CalendarDays,
            });
          }

          for (const l of leads) {
            const name = `${String(l.firstName || '')} ${String(l.lastName || '')}`.trim();
            const biz = (l.business as { businessName?: string } | undefined)?.businessName || '';
            const hay =
              `${name} ${String(l.phone || '')} ${String(l.email || '')} ${String(l.leadNumber || '')} ${biz}`.toLowerCase();
            if (!hay.includes(q)) continue;
            next.push({
              id: `lead-${String(l.id)}`,
              group: 'Leads',
              title: name || String(l.leadNumber || 'Lead'),
              subtitle: `${String(l.phone || '')}${biz ? ` · ${biz}` : ''} · ${String(l.status || '')}`,
              href: '/leads',
              icon: Users,
            });
          }

          for (const c of customers) {
            next.push({
              id: `cus-${c.id}`,
              group: 'Customers',
              title: `${c.firstName} ${c.lastName}`.trim(),
              subtitle: `${c.email}${c.phone ? ` · ${c.phone}` : ''} · ${c.bookingCount} bookings`,
              href: '/customers',
              icon: UserRound,
            });
          }

          for (const s of staff) {
            const biz = (s.business as { businessName?: string } | undefined)?.businessName || '';
            const hay = `${String(s.name || '')} ${String(s.phone || '')} ${String(s.role || '')} ${biz}`.toLowerCase();
            if (!hay.includes(q)) continue;
            next.push({
              id: `staff-${String(s.id)}`,
              group: 'Staff',
              title: String(s.name),
              subtitle: `${String(s.role || 'Staff')}${biz ? ` · ${biz}` : ''}`,
              href: '/staff',
              icon: Users,
            });
          }

          for (const item of inventory) {
            const biz =
              (item.business as { businessName?: string } | undefined)?.businessName || '';
            const hay = `${String(item.name || '')} ${String(item.category || '')} ${biz}`.toLowerCase();
            if (!hay.includes(q)) continue;
            next.push({
              id: `inv-${String(item.id)}`,
              group: 'Inventory',
              title: String(item.name),
              subtitle: `${String(item.quantity || 0)} ${String(item.unit || 'pcs')}${biz ? ` · ${biz}` : ''}`,
              href: '/inventory',
              icon: Package,
            });
          }

          setHits(next.slice(0, 40));
          setActive(0);
        } catch {
          if (!cancelled) setHits([]);
        } finally {
          if (!cancelled) setLoading(false);
        }
      })();
    }, 220);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [open, query, businessIdParam, entitlements?.status, entitlements?.planCode]);

  const grouped = useMemo(() => {
    const map = new Map<string, SearchHit[]>();
    for (const hit of hits) {
      const list = map.get(hit.group) || [];
      list.push(hit);
      map.set(hit.group, list);
    }
    return Array.from(map.entries());
  }, [hits]);

  const go = (hit: SearchHit) => {
    onClose();
    navigate(hit.href);
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[80] flex items-start justify-center px-4 pt-[12vh]">
      <button
        type="button"
        className="absolute inset-0 bg-[hsl(var(--ws-primary)/0.35)] backdrop-blur-[2px]"
        aria-label="Close search"
        onClick={onClose}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Search workspace"
        className="relative z-10 flex w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-[hsl(var(--ws-surface-muted))] bg-white shadow-[0_24px_80px_rgb(5_91_101_/_0.22)]"
      >
        <div className="flex items-center gap-2 border-b border-[hsl(var(--ws-surface-muted))] px-3">
          <Search className="h-4 w-4 shrink-0 text-[hsl(var(--ws-secondary))]" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search bookings, venues, leads, customers…"
            className="h-12 w-full bg-transparent text-sm text-[hsl(var(--ws-ink))] outline-none placeholder:text-[hsl(var(--ws-ink-muted))]"
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') {
                e.preventDefault();
                setActive((i) => Math.min(i + 1, Math.max(0, hits.length - 1)));
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setActive((i) => Math.max(i - 1, 0));
              } else if (e.key === 'Enter' && hits[active]) {
                e.preventDefault();
                go(hits[active]!);
              }
            }}
          />
          {loading ? (
            <Loader2 className="h-4 w-4 shrink-0 animate-spin text-[hsl(var(--ws-secondary))]" />
          ) : (
            <button
              type="button"
              onClick={onClose}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[hsl(var(--ws-ink-muted))] hover:bg-[hsl(var(--ws-canvas))]"
              aria-label="Close"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <div className="max-h-[min(60vh,420px)] overflow-y-auto p-2">
          {query.trim().length === 0 ? (
            <p className="px-3 py-8 text-center text-sm text-[hsl(var(--ws-ink-muted))]">
              Type to search across your CRM. Results respect the venue switcher.
            </p>
          ) : loading && hits.length === 0 ? (
            <p className="px-3 py-8 text-center text-sm text-[hsl(var(--ws-ink-muted))]">
              Searching…
            </p>
          ) : hits.length === 0 ? (
            <p className="px-3 py-8 text-center text-sm text-[hsl(var(--ws-ink-muted))]">
              No matches for “{query.trim()}”.
            </p>
          ) : (
            grouped.map(([group, rows]) => (
              <div key={group} className="mb-2">
                <p className="px-2.5 py-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-[hsl(var(--ws-secondary))]">
                  {group}
                </p>
                <ul>
                  {rows.map((hit) => {
                    const flatIndex = hits.findIndex((h) => h.id === hit.id);
                    const selected = flatIndex === active;
                    const Icon = hit.icon;
                    return (
                      <li key={hit.id}>
                        <button
                          type="button"
                          onMouseEnter={() => setActive(flatIndex)}
                          onClick={() => go(hit)}
                          className={`flex w-full items-center gap-3 rounded-xl px-2.5 py-2.5 text-left transition ${
                            selected
                              ? 'bg-[hsl(var(--ws-primary))] text-white'
                              : 'hover:bg-[hsl(var(--ws-canvas))]'
                          }`}
                        >
                          <span
                            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                              selected
                                ? 'bg-white/15 text-white'
                                : 'bg-[hsl(var(--ws-mist)/0.4)] text-[hsl(var(--ws-primary))]'
                            }`}
                          >
                            <Icon className="h-4 w-4" />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm font-semibold">{hit.title}</span>
                            <span
                              className={`block truncate text-[11px] ${
                                selected ? 'text-white/75' : 'text-[hsl(var(--ws-ink-muted))]'
                              }`}
                            >
                              {hit.subtitle}
                            </span>
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
