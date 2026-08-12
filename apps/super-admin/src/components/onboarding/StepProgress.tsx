import { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';
import { ONBOARDING_STEPS } from '@/lib/onboarding-schema';

type Props = {
  stepIndex: number;
  maxReachedStep: number;
  onJump: (index: number) => void;
  /** Set of step indices that have validation errors */
  errorSteps?: Set<number>;
};

export function StepProgress({ stepIndex, maxReachedStep, onJump, errorSteps }: Props) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDoc = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, []);

  return (
    <div className="relative" ref={ref}>
      {/* Desktop: compact step dots */}
      <div className="hidden items-center gap-1.5 sm:flex">
        {ONBOARDING_STEPS.map((s, i) => {
          const reachable = i <= maxReachedStep;
          const active = i === stepIndex;
          const done = i < stepIndex;
          const hasError = errorSteps?.has(i) && !active;
          return (
            <button
              key={s.id}
              type="button"
              title={hasError ? `Step ${i + 1}: ${s.label} — has errors` : s.label}
              disabled={!reachable}
              onClick={() => reachable && onJump(i)}
              className={`relative flex h-7 w-7 items-center justify-center rounded-full text-[10px] font-bold transition ${
                active
                  ? 'bg-[hsl(var(--ws-primary))] text-white shadow-sm'
                  : hasError
                    ? 'bg-[hsl(var(--ws-danger)/0.12)] text-[hsl(var(--ws-danger))] ring-1 ring-[hsl(var(--ws-danger)/0.5)] hover:bg-[hsl(var(--ws-danger)/0.2)]'
                    : done
                      ? 'bg-[rgb(232_243_244)] text-[hsl(var(--ws-primary))] hover:bg-[hsl(var(--ws-mist)/0.45)]'
                      : reachable
                        ? 'bg-[hsl(var(--ws-surface-muted))] text-[hsl(var(--ws-ink-muted))] hover:bg-[hsl(var(--ws-mist)/0.5)]'
                        : 'bg-[hsl(var(--ws-surface-muted)/0.5)] text-[hsl(var(--ws-ink-muted)/0.4)]'
              }`}
            >
              {done && !hasError ? <Check className="h-3 w-3" strokeWidth={3} /> : i + 1}
              {hasError ? (
                <span className="absolute -right-0.5 -top-0.5 flex h-2.5 w-2.5 items-center justify-center rounded-full bg-[hsl(var(--ws-danger))] text-[7px] font-bold text-white">
                  !
                </span>
              ) : null}
            </button>
          );
        })}
      </div>

      {/* Mobile: jump menu */}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="inline-flex items-center gap-1 rounded-lg border border-[hsl(var(--ws-surface-muted))] bg-white px-2.5 py-1.5 text-xs font-semibold text-[hsl(var(--ws-ink))] sm:hidden"
        aria-expanded={open}
      >
        Jump
        <ChevronDown className={`h-3.5 w-3.5 transition ${open ? 'rotate-180' : ''}`} />
      </button>

      {open ? (
        <ul
          role="listbox"
          className="absolute right-0 top-[calc(100%+8px)] z-30 w-52 overflow-hidden rounded-xl border border-[hsl(var(--ws-surface-muted))] bg-white py-1 shadow-lg sm:left-auto"
        >
          {ONBOARDING_STEPS.map((s, i) => {
            const reachable = i <= maxReachedStep;
            const active = i === stepIndex;
            const done = i < stepIndex;
            const hasError = errorSteps?.has(i) && !active;
            return (
              <li key={s.id}>
                <button
                  type="button"
                  role="option"
                  aria-selected={active}
                  disabled={!reachable}
                  onClick={() => {
                    if (!reachable) return;
                    onJump(i);
                    setOpen(false);
                  }}
                  className={`flex w-full items-center gap-2.5 px-3 py-2.5 text-left text-sm ${
                    active
                      ? 'bg-[rgb(232_243_244)] font-semibold text-[hsl(var(--ws-primary))]'
                      : hasError
                        ? 'text-[hsl(var(--ws-danger))] hover:bg-[hsl(var(--ws-danger)/0.06)]'
                        : reachable
                          ? 'text-[hsl(var(--ws-ink))] hover:bg-[hsl(var(--ws-surface-muted)/0.45)]'
                          : 'cursor-not-allowed text-[hsl(var(--ws-ink-muted)/0.4)]'
                  }`}
                >
                  <span
                    className={`relative flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-bold ${
                      active
                        ? 'bg-[hsl(var(--ws-primary))] text-white'
                        : hasError
                          ? 'bg-[hsl(var(--ws-danger)/0.12)] text-[hsl(var(--ws-danger))] ring-1 ring-[hsl(var(--ws-danger)/0.4)]'
                          : done
                            ? 'bg-[rgb(232_243_244)] text-[hsl(var(--ws-primary))]'
                            : 'bg-[hsl(var(--ws-surface-muted))] text-[hsl(var(--ws-ink-muted))]'
                    }`}
                  >
                    {done && !hasError ? <Check className="h-3 w-3" /> : i + 1}
                  </span>
                  <span className="flex-1">{s.label}</span>
                  {hasError ? (
                    <span className="text-xs font-semibold text-[hsl(var(--ws-danger))]">Fix errors</span>
                  ) : null}
                </button>
              </li>
            );
          })}
        </ul>
      ) : null}
    </div>
  );
}
