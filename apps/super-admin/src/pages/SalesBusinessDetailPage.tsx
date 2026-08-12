import { Link, useParams } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { ArrowLeft, RefreshCw } from 'lucide-react';
import { StatusBadge } from '@venue-manager/ui';
import { AppWorkspaceShell } from '@/components/workspace-shell';
import { navForRole, workspaceTitleForRole } from '@/lib/nav';
import { useAuth } from '@/lib/auth';
import {
  fetchSalesBusiness,
  formatBusinessType,
  formatMoney,
  type BusinessDetail,
} from '@/lib/business';

export function SalesBusinessDetailPage() {
  const { id = '' } = useParams();
  const { user, logout } = useAuth();
  const [business, setBusiness] = useState<BusinessDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      setBusiness(await fetchSalesBusiness(id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load business');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, [id]);

  if (!user) return null;
  const chrome = workspaceTitleForRole(String(user.role));

  return (
    <AppWorkspaceShell
      title={chrome.title}
      tagline={chrome.tagline}
      navGroups={navForRole(String(user.role))}
      userName={`${user.firstName} ${user.lastName}`}
      userEmail={user.email}
      userInitials={`${user.firstName[0]}${user.lastName[0]}`}
      onLogout={logout}
    >
      <div className="mx-auto max-w-4xl space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <Link
              to="/sales/submitted"
              className="mb-2 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-800"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to list
            </Link>
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
              {loading ? 'Loading…' : business?.businessName || 'Business'}
            </h1>
            {business ? (
              <p className="mt-1 text-sm text-slate-500">
                {formatBusinessType(String(business.type))} · {business.city}, {business.state}
              </p>
            ) : null}
          </div>
          <div className="flex gap-2">
            {business &&
            (business.status === 'DRAFT' || business.status === 'CHANGES_REQUESTED') ? (
              <Link
                to={`/sales/venues/${business.id}/edit`}
                className="inline-flex h-10 items-center rounded-xl bg-blue-600 px-4 text-sm font-semibold text-white hover:bg-blue-700"
              >
                Continue editing
              </Link>
            ) : null}
            <button
              type="button"
              onClick={() => void load()}
              className="inline-flex h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              <RefreshCw className="h-4 w-4" />
              Refresh
            </button>
          </div>
        </div>

        {loading ? (
          <div className="sa-card px-6 py-12 text-center text-sm text-slate-500">Loading business…</div>
        ) : error ? (
          <div className="sa-card px-6 py-12 text-center text-sm text-red-600">{error}</div>
        ) : business ? (
          <>
            <div className="flex flex-wrap items-center gap-3">
              <StatusBadge status={String(business.status)} />
              {business.changeRequestNotes ? (
                <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
                  Changes requested: {business.changeRequestNotes}
                </p>
              ) : null}
              {business.rejectionReason ? (
                <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                  Rejected: {business.rejectionReason}
                </p>
              ) : null}
            </div>

            <div className="grid gap-6 lg:grid-cols-5">
              <section className="sa-card space-y-4 p-5 lg:col-span-3">
                <h2 className="text-sm font-semibold text-slate-900">Profile</h2>
                <dl className="grid gap-3 sm:grid-cols-2 text-sm">
                  {[
                    ['Owner', business.ownerName],
                    ['Email', business.ownerEmail],
                    ['Phone', business.ownerPhone],
                    ['Base price', formatMoney(business.basePrice)],
                    ['Capacity', business.capacityMax ? `${business.capacityMin ?? '—'}–${business.capacityMax}` : '—'],
                    ['GST', business.gstNumber || '—'],
                    ['Address', `${business.address}, ${business.city}, ${business.state} ${business.pincode}`],
                  ].map(([label, value]) => (
                    <div key={label} className={label === 'Address' ? 'sm:col-span-2' : undefined}>
                      <dt className="text-xs font-semibold uppercase tracking-[0.12em] text-slate-500">
                        {label}
                      </dt>
                      <dd className="mt-1 text-slate-900">{value}</dd>
                    </div>
                  ))}
                </dl>
                {business.description ? (
                  <p className="border-t border-slate-100 pt-4 text-sm leading-relaxed text-slate-600">
                    {business.description}
                  </p>
                ) : null}
              </section>

              <section className="sa-card lg:col-span-2">
                <div className="border-b border-slate-100 px-5 py-4">
                  <h2 className="text-sm font-semibold text-slate-900">Verification history</h2>
                </div>
                <ul className="divide-y divide-slate-100">
                  {(business.verifications || []).length === 0 ? (
                    <li className="px-5 py-8 text-center text-sm text-slate-500">No history yet</li>
                  ) : (
                    (business.verifications || []).map((v) => (
                      <li key={v.id} className="px-5 py-3">
                        <p className="text-sm font-semibold text-slate-900">{v.action}</p>
                        <p className="mt-0.5 text-xs text-slate-500">
                          → {v.toStatus}
                          {v.actor ? ` · ${v.actor.firstName} ${v.actor.lastName}` : ''}
                        </p>
                        {v.notes ? <p className="mt-1 text-xs text-slate-600">{v.notes}</p> : null}
                        <p className="mt-1 text-[11px] text-slate-400">
                          {new Date(v.createdAt).toLocaleString('en-IN')}
                        </p>
                      </li>
                    ))
                  )}
                </ul>
              </section>
            </div>

            {(business.images || []).length > 0 ? (
              <section className="sa-card p-5">
                <h2 className="mb-4 text-sm font-semibold text-slate-900">Photos</h2>
                <div className="grid gap-3 sm:grid-cols-3">
                  {business.images!.map((img, idx) => (
                    <img
                      key={img.id || `${img.url}-${idx}`}
                      src={img.url}
                      alt={img.caption || ''}
                      className="aspect-video w-full rounded-xl object-cover"
                    />
                  ))}
                </div>
              </section>
            ) : null}
          </>
        ) : null}
      </div>
    </AppWorkspaceShell>
  );
}
