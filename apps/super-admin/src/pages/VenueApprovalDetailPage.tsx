import { Link, useNavigate, useParams } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { ArrowLeft, CheckCircle2, Loader2, MessageSquareWarning, XCircle } from 'lucide-react';
import { StatusBadge } from '@venue-manager/ui';
import { AppWorkspaceShell } from '@/components/workspace-shell';
import { navForRole, workspaceTitleForRole } from '@/lib/nav';
import { useAuth } from '@/lib/auth';
import {
  fetchAdminBusiness,
  formatBusinessType,
  formatMoney,
  verifyBusiness,
  type BusinessDetail,
  type OwnerPortalAccess,
} from '@/lib/business';

type VerifyAction = 'APPROVE' | 'REJECT' | 'REQUEST_CHANGES';

export function VenueApprovalDetailPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const [business, setBusiness] = useState<BusinessDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notes, setNotes] = useState('');
  const [acting, setActing] = useState<VerifyAction | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [accessInfo, setAccessInfo] = useState<OwnerPortalAccess | null>(null);
  const load = async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      setBusiness(await fetchAdminBusiness(id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load business');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, [id]);

  const runAction = async (action: VerifyAction) => {
    if (!id) return;
    if ((action === 'REJECT' || action === 'REQUEST_CHANGES') && !notes.trim()) {
      setActionError('Add notes before rejecting or requesting changes.');
      return;
    }
    setActing(action);
    setActionError(null);
    try {
      const updated = await verifyBusiness(id, action, notes.trim() || undefined);
      setBusiness(updated);
      if (action === 'APPROVE' && updated.access) {
        setAccessInfo(updated.access);
        setNotes('');
        return;
      }
      if (action === 'APPROVE' || action === 'REJECT') {
        navigate('/venue-approval');
      } else {
        setNotes('');
        await load();
      }
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Verification failed');
    } finally {
      setActing(null);
    }
  };

  if (!user) return null;
  const chrome = workspaceTitleForRole(String(user.role));
  const canDecide =
    business &&
    ['PENDING_VERIFICATION', 'CHANGES_REQUESTED'].includes(String(business.status));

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
        <div>
          <Link
            to="/venue-approval"
            className="mb-2 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-800"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Verification queue
          </Link>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            {loading ? 'Loading…' : business?.businessName || 'Review business'}
          </h1>
          {business ? (
            <p className="mt-1 text-sm text-slate-500">
              {formatBusinessType(String(business.type))} · submitted{' '}
              {new Date(business.createdAt).toLocaleString('en-IN')}
            </p>
          ) : null}
        </div>

        {loading ? (
          <div className="sa-card px-6 py-12 text-center text-sm text-slate-500">Loading…</div>
        ) : error ? (
          <div className="sa-card px-6 py-12 text-center text-sm text-red-600">{error}</div>
        ) : business ? (
          <>
            <div className="flex flex-wrap items-center gap-3">
              <StatusBadge status={String(business.status)} />
              {business.onboardedBy ? (
                <span className="text-xs text-slate-500">
                  Sales: {business.onboardedBy.firstName} {business.onboardedBy.lastName}
                  {business.onboardedBy.email ? ` · ${business.onboardedBy.email}` : ''}
                </span>
              ) : null}
            </div>

            {accessInfo ? (
              <section className="sa-card flex items-center justify-between gap-4 border border-emerald-200 bg-emerald-50/60 p-5">
                <p className="text-sm text-emerald-800">
                  {accessInfo.accountCreated
                    ? accessInfo.emailSent
                      ? 'Approved — welcome email with login details sent to the owner.'
                      : 'Approved — owner account created. Configure SMTP to send login details.'
                    : 'Approved — owner notified by email.'}
                </p>
                <button
                  type="button"
                  onClick={() => navigate('/venue-approval')}
                  className="inline-flex h-10 shrink-0 items-center justify-center rounded-xl bg-emerald-700 px-4 text-sm font-semibold text-white hover:bg-emerald-800"
                >
                  Done — back to queue
                </button>
              </section>
            ) : null}

            <div className="grid gap-6 lg:grid-cols-5">
              <section className="sa-card space-y-4 p-5 lg:col-span-3">
                <h2 className="text-sm font-semibold text-slate-900">Submission details</h2>
                <dl className="grid gap-3 sm:grid-cols-2 text-sm">
                  {[
                    ['Owner', business.ownerName],
                    ['Email', business.ownerEmail],
                    ['Phone', business.ownerPhone],
                    ['Base price', formatMoney(business.basePrice)],
                    [
                      'Capacity',
                      business.capacityMax
                        ? `${business.capacityMin ?? '—'}–${business.capacityMax}`
                        : '—',
                    ],
                    ['Venue type', business.venueType?.replace(/_/g, ' ') || '—'],
                    ['GST', business.gstNumber || '—'],
                    ['PAN', business.panNumber || '—'],
                    [
                      'Address',
                      `${business.address}, ${business.city}, ${business.state} ${business.pincode}`,
                    ],
                  ].map(([label, value]) => (
                    <div key={label} className={label === 'Address' ? 'sm:col-span-2' : undefined}>
                      <dt className="text-xs font-semibold uppercase tracking-[0.12em] text-slate-500">
                        {label}
                      </dt>
                      <dd className="mt-1 text-slate-900">{value}</dd>
                    </div>
                  ))}
                </dl>
                {business.shortDescription || business.description ? (
                  <div className="border-t border-slate-100 pt-4 text-sm text-slate-600">
                    {business.shortDescription ? (
                      <p className="font-medium text-slate-800">{business.shortDescription}</p>
                    ) : null}
                    {business.description ? (
                      <p className="mt-2 leading-relaxed">{business.description}</p>
                    ) : null}
                  </div>
                ) : null}

                {(business.images || []).length > 0 ? (
                  <div className="grid gap-3 border-t border-slate-100 pt-4 sm:grid-cols-2">
                    {business.images!.map((img, idx) => (
                      <img
                        key={img.id || `${img.url}-${idx}`}
                        src={img.url}
                        alt={img.caption || ''}
                        className="aspect-video w-full rounded-xl object-cover"
                      />
                    ))}
                  </div>
                ) : null}
              </section>

              <div className="space-y-6 lg:col-span-2">
                {canDecide ? (
                  <section className="sa-card space-y-4 p-5">
                    <h2 className="text-sm font-semibold text-slate-900">Decision</h2>
                    <div>
                      <label className="text-xs font-semibold uppercase tracking-[0.12em] text-slate-500">
                        Notes
                      </label>
                      <textarea
                        rows={4}
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        placeholder="Required for reject / request changes"
                        className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
                      />
                    </div>
                    {actionError ? (
                      <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                        {actionError}
                      </p>
                    ) : null}
                    <div className="flex flex-col gap-2">
                      <button
                        type="button"
                        disabled={!!acting}
                        onClick={() => void runAction('APPROVE')}
                        className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-emerald-600 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                      >
                        {acting === 'APPROVE' ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <CheckCircle2 className="h-4 w-4" />
                        )}
                        Approve
                      </button>
                      <button
                        type="button"
                        disabled={!!acting}
                        onClick={() => void runAction('REQUEST_CHANGES')}
                        className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-amber-200 bg-amber-50 text-sm font-semibold text-amber-900 hover:bg-amber-100 disabled:opacity-60"
                      >
                        {acting === 'REQUEST_CHANGES' ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <MessageSquareWarning className="h-4 w-4" />
                        )}
                        Request changes
                      </button>
                      <button
                        type="button"
                        disabled={!!acting}
                        onClick={() => void runAction('REJECT')}
                        className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-red-200 bg-red-50 text-sm font-semibold text-red-700 hover:bg-red-100 disabled:opacity-60"
                      >
                        {acting === 'REJECT' ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <XCircle className="h-4 w-4" />
                        )}
                        Reject
                      </button>
                    </div>
                  </section>
                ) : (
                  <section className="sa-card space-y-3 px-5 py-6">
                    <StatusBadge status={String(business.status)} />
                    <p className="text-sm text-slate-500">
                      This business is outside the active verification queue.
                    </p>
                  </section>
                )}

                <section className="sa-card">
                  <div className="border-b border-slate-100 px-5 py-4">
                    <h2 className="text-sm font-semibold text-slate-900">History</h2>
                  </div>
                  <ul className="divide-y divide-slate-100">
                    {(business.verifications || []).map((v) => (
                      <li key={v.id} className="px-5 py-3">
                        <p className="text-sm font-semibold text-slate-900">{v.action}</p>
                        <p className="mt-0.5 text-xs text-slate-500">→ {v.toStatus}</p>
                        {v.notes ? <p className="mt-1 text-xs text-slate-600">{v.notes}</p> : null}
                        <p className="mt-1 text-[11px] text-slate-400">
                          {new Date(v.createdAt).toLocaleString('en-IN')}
                        </p>
                      </li>
                    ))}
                  </ul>
                </section>
              </div>
            </div>
          </>
        ) : null}
      </div>
    </AppWorkspaceShell>
  );
}
