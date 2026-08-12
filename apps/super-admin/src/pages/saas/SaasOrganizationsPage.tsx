import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { StatusBadge } from '@venue-manager/ui';
import { SaasPageChrome } from '@/components/saas-page-chrome';
import { fetchSaasOrganizations } from '@/lib/saas';

export function SaasOrganizationsPage() {
  const [items, setItems] = useState<Array<Record<string, unknown>>>([]);
  const [error, setError] = useState<string | null>(null);
  const [q, setQ] = useState('');

  const load = async () => {
    setError(null);
    try {
      const res = await fetchSaasOrganizations({ q: q || undefined });
      setItems(res.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load organizations');
    }
  };

  useEffect(() => {
    void load();
  }, []);

  return (
    <SaasPageChrome
      title="SaaS customers"
      subtitle="Organizations (tenants) billed for Evanto subscriptions — not marketplace end-customers."
      onRefresh={() => void load()}
      activePath="/saas/organizations"
    >
      {error ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      ) : null}

      <div className="flex gap-2">
        <input
          className="h-10 flex-1 rounded-lg border border-slate-200 px-3 text-sm"
          placeholder="Search name, slug, billing email…"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') void load();
          }}
        />
        <button
          type="button"
          onClick={() => void load()}
          className="h-10 rounded-lg bg-slate-900 px-4 text-sm font-medium text-white"
        >
          Search
        </button>
      </div>

      <div className="sa-card overflow-hidden">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-xs uppercase text-slate-500">
            <tr>
              <th className="px-4 py-3">Organization</th>
              <th className="px-4 py-3">Owner</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Businesses</th>
              <th className="px-4 py-3">Subs</th>
            </tr>
          </thead>
          <tbody>
            {items.map((org) => {
              const owner = org.owner as Record<string, unknown> | undefined;
              const counts = org._count as Record<string, number> | undefined;
              return (
                <tr key={String(org.id)} className="border-t border-slate-100">
                  <td className="px-4 py-3">
                    <Link
                      to={`/saas/organizations/${org.id}`}
                      className="font-medium text-emerald-700"
                    >
                      {String(org.name)}
                    </Link>
                    <div className="font-mono text-xs text-slate-500">{String(org.slug)}</div>
                  </td>
                  <td className="px-4 py-3">
                    {owner
                      ? `${owner.firstName || ''} ${owner.lastName || ''}`.trim()
                      : '—'}
                    <div className="text-xs text-slate-500">{String(owner?.email || '')}</div>
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={String(org.status)} />
                  </td>
                  <td className="px-4 py-3 tabular-nums">{counts?.businesses ?? '—'}</td>
                  <td className="px-4 py-3 tabular-nums">{counts?.subscriptions ?? '—'}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </SaasPageChrome>
  );
}
