import { Link } from 'react-router-dom';
import { Lock } from 'lucide-react';
import { SUPPORT_MAILTO } from '@/lib/saas';

export function LockedModule({
  title,
  reason,
  planName,
  featureKey,
}: {
  title: string;
  reason: string;
  planName?: string | null;
  featureKey?: string;
}) {
  return (
    <div className="ws-card flex flex-col items-center px-6 py-14 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-600">
        <Lock className="h-5 w-5" />
      </div>
      <h2 className="mt-4 text-lg font-semibold text-slate-900">{title} is locked</h2>
      <p className="mt-2 max-w-md text-sm text-slate-600">{reason}</p>
      {planName || featureKey ? (
        <p className="mt-2 text-xs text-slate-500">
          {planName ? `Current plan: ${planName}` : null}
          {planName && featureKey ? ' · ' : null}
          {featureKey ? <span className="font-mono">{featureKey}</span> : null}
        </p>
      ) : null}
      <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
        <Link
          to="/subscription/plans"
          className="inline-flex h-10 items-center rounded-xl bg-[hsl(var(--ws-primary))] px-4 text-sm font-semibold text-white"
        >
          Choose a plan
        </Link>
        <a
          href={SUPPORT_MAILTO}
          className="inline-flex h-10 items-center rounded-xl border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700"
        >
          Contact Evanto
        </a>
        <Link
          to="/subscription"
          className="inline-flex h-10 items-center rounded-xl px-3 text-sm font-medium text-emerald-700"
        >
          View subscription
        </Link>
      </div>
    </div>
  );
}
