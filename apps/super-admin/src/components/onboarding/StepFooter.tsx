import { Loader2 } from 'lucide-react';

type Props = {
  onBack?: () => void;
  onContinue: () => void;
  backLabel?: string;
  continueLabel?: string;
  continueDisabled?: boolean;
  busy?: boolean;
  hideBack?: boolean;
};

export function StepFooter({
  onBack,
  onContinue,
  backLabel = 'Back',
  continueLabel = 'Continue',
  continueDisabled,
  busy,
  hideBack,
}: Props) {
  return (
    <div className={`flex gap-3 ${hideBack ? 'justify-end' : ''}`}>
      {!hideBack ? (
        <button
          type="button"
          onClick={onBack}
          disabled={busy}
          className="inline-flex h-11 flex-1 items-center justify-center rounded-xl border border-[hsl(var(--ws-surface-muted))] bg-white px-4 text-sm font-semibold text-[hsl(var(--ws-ink))] transition hover:bg-[hsl(var(--ws-surface-muted)/0.4)] disabled:opacity-50 sm:flex-none sm:min-w-[7.5rem]"
        >
          {backLabel}
        </button>
      ) : null}
      <button
        type="button"
        onClick={onContinue}
        disabled={continueDisabled || busy}
        className="ws-btn-primary h-11 flex-[1.4] px-5 disabled:cursor-not-allowed disabled:opacity-50 sm:flex-none sm:min-w-[11rem]"
      >
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
        {continueLabel}
      </button>
    </div>
  );
}
