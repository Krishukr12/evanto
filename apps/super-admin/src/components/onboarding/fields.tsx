import type { ReactNode, HTMLAttributes } from 'react';
import type { FieldPath, UseFormRegister, FieldErrors } from 'react-hook-form';
import type { OnboardingFormValues } from '@/lib/onboarding-schema';

export const fieldClass =
  'mt-1.5 w-full rounded-xl border border-[hsl(var(--ws-surface-muted))] bg-[hsl(var(--ws-canvas))] px-3.5 py-3 text-sm font-medium text-[hsl(var(--ws-ink))] outline-none transition placeholder:font-normal placeholder:text-[hsl(var(--ws-ink-muted)/0.65)] hover:border-[hsl(var(--ws-mist))] focus:border-[hsl(var(--ws-primary))] focus:bg-white focus:ring-2 focus:ring-[rgb(5_91_101_/0.12)]';
export const fieldErrorClass =
  'mt-1.5 w-full rounded-xl border border-[hsl(var(--ws-danger)/0.5)] bg-white px-3.5 py-3 text-sm font-medium text-[hsl(var(--ws-ink))] outline-none transition focus:border-[hsl(var(--ws-danger))] focus:ring-2 focus:ring-[hsl(var(--ws-danger)/0.15)]';
export const labelClass =
  'text-xs font-semibold text-[hsl(var(--ws-ink))]';

export function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return <p className="mt-1.5 text-xs font-medium text-[hsl(var(--ws-danger))]">{message}</p>;
}

export function StepIntro({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="space-y-1">
      <h2 className="text-lg font-semibold tracking-tight text-[hsl(var(--ws-ink))]">{title}</h2>
      <p className="text-sm leading-relaxed text-[hsl(var(--ws-ink-muted))]">{children}</p>
    </div>
  );
}

type TextFieldProps = {
  name: FieldPath<OnboardingFormValues>;
  label: string;
  register: UseFormRegister<OnboardingFormValues>;
  errors: FieldErrors<OnboardingFormValues>;
  placeholder?: string;
  type?: string;
  inputMode?: HTMLAttributes<HTMLInputElement>['inputMode'];
  maxLength?: number;
  as?: 'input' | 'textarea' | 'select';
  rows?: number;
  children?: ReactNode;
  optional?: boolean;
  className?: string;
  /** Persist draft when the field loses focus. */
  onBlurSave?: () => void;
};

export function TextField({
  name,
  label,
  register,
  errors,
  placeholder,
  type = 'text',
  inputMode,
  maxLength,
  as = 'input',
  rows = 3,
  children,
  optional,
  className,
  onBlurSave,
}: TextFieldProps) {
  const fieldState = errors[name];
  const err =
    typeof fieldState?.message === 'string'
      ? fieldState.message
      : fieldState
        ? 'Invalid value'
        : undefined;
  const cls = err ? fieldErrorClass : fieldClass;
  const reg = register(name, {
    onBlur: () => {
      onBlurSave?.();
    },
    ...(type === 'number' ? { valueAsNumber: true } : {}),
  });
  return (
    <div className={className}>
      <label className={labelClass} htmlFor={name}>
        {label}
        {optional ? (
          <span className="ml-1.5 text-[11px] font-normal text-[hsl(var(--ws-ink-muted))]">
            optional
          </span>
        ) : null}
      </label>
      {as === 'textarea' ? (
        <textarea
          id={name}
          rows={rows}
          className={cls}
          placeholder={placeholder}
          aria-invalid={Boolean(err)}
          {...reg}
        />
      ) : as === 'select' ? (
        <select id={name} className={cls} aria-invalid={Boolean(err)} {...reg}>
          {children}
        </select>
      ) : (
        <input
          id={name}
          type={type}
          className={cls}
          placeholder={placeholder}
          inputMode={inputMode}
          maxLength={maxLength}
          aria-invalid={Boolean(err)}
          {...reg}
        />
      )}
      <FieldError message={err} />
    </div>
  );
}
