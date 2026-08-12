import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';

type Props = {
  title: string;
  subtitle?: string;
  stepLabel: string;
  stepIndex: number;
  stepCount: number;
  progress: ReactNode;
  saveStatus?: ReactNode;
  exitTo?: string;
  children: ReactNode;
  footer: ReactNode;
};

/** Multi-step panel inside AppWorkspaceShell — keeps sidebar, uses workspace palette. */
export function OnboardingShell({
  title,
  subtitle,
  stepLabel,
  stepIndex,
  stepCount,
  progress,
  saveStatus,
  exitTo = '/sales',
  children,
  footer,
}: Props) {
  const pct = Math.round(((stepIndex + 1) / stepCount) * 100);

  return (
    <div className="mx-auto w-full max-w-3xl space-y-5 pb-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <Link
            to={exitTo}
            className="mb-2 inline-flex items-center gap-1.5 text-xs font-semibold text-[hsl(var(--ws-ink-muted))] hover:text-[hsl(var(--ws-primary))]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Sales dashboard
          </Link>
          <h1 className="text-2xl font-semibold tracking-tight text-[hsl(var(--ws-ink))]">{title}</h1>
          {subtitle ? (
            <p className="mt-1 text-sm text-[hsl(var(--ws-ink-muted))]">{subtitle}</p>
          ) : null}
        </div>
        {saveStatus ? (
          <span className="mt-1 inline-flex items-center rounded-full border border-[hsl(var(--ws-surface-muted))] bg-white px-2.5 py-1 text-[11px] font-medium text-[hsl(var(--ws-ink-muted))]">
            {saveStatus}
          </span>
        ) : null}
      </div>

      <div className="sa-card overflow-hidden">
        <div className="border-b border-[hsl(var(--ws-surface-muted)/0.9)] bg-[hsl(var(--ws-canvas))] px-4 py-4 sm:px-6">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="ws-eyebrow !text-[10px]">
                Step {stepIndex + 1} of {stepCount}
              </p>
              <p className="mt-0.5 truncate text-sm font-semibold text-[hsl(var(--ws-ink))]">
                {stepLabel}
              </p>
            </div>
            <div className="shrink-0">{progress}</div>
          </div>
          <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-[hsl(var(--ws-surface-muted))]">
            <div
              className="h-full rounded-full bg-[hsl(var(--ws-primary))] transition-[width] duration-300 ease-out"
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>

        <div className="space-y-5 px-4 py-5 sm:px-6 sm:py-6">{children}</div>

        <div className="border-t border-[hsl(var(--ws-surface-muted)/0.9)] bg-white px-4 py-4 sm:px-6">
          {footer}
        </div>
      </div>
    </div>
  );
}
