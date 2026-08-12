import { cn } from '../lib/utils';

export interface FormSectionProps {
  title: string;
  description?: string;
  children: React.ReactNode;
  className?: string;
  required?: boolean;
}

export function FormSection({ title, description, children, className, required }: FormSectionProps) {
  return (
    <section className={cn('rounded-xl border border-border/50 bg-card p-6 shadow-sm', className)}>
      <div className="mb-5 border-b border-border/40 pb-4">
        <h3 className="text-h4 text-foreground">
          {title}
          {required && <span className="ml-1 text-destructive" aria-hidden>*</span>}
        </h3>
        {description && <p className="mt-1 text-body text-muted-foreground">{description}</p>}
      </div>
      <div className="space-y-4">{children}</div>
    </section>
  );
}

export function FormFieldGroup({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cn('grid gap-4 sm:grid-cols-2', className)}>{children}</div>;
}

export interface FormFieldProps {
  label: string;
  htmlFor?: string;
  required?: boolean;
  error?: string;
  helper?: string;
  children: React.ReactNode;
  className?: string;
}

export function FormField({ label, htmlFor, required, error, helper, children, className }: FormFieldProps) {
  return (
    <div className={cn('space-y-1.5', className)}>
      <label htmlFor={htmlFor} className="text-body font-medium text-foreground">
        {label}
        {required && (
          <span className="ml-0.5 text-destructive" aria-label="required">
            *
          </span>
        )}
      </label>
      {children}
      {helper && !error && <p className="text-caption text-muted-foreground">{helper}</p>}
      {error && (
        <p className="text-caption text-destructive" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

export interface StepIndicatorProps {
  steps: { label: string; description?: string }[];
  currentStep: number;
  className?: string;
}

export function StepIndicator({ steps, currentStep, className }: StepIndicatorProps) {
  return (
    <nav aria-label="Progress" className={cn('mb-8', className)}>
      <ol className="flex items-center gap-2 sm:gap-4">
        {steps.map((step, i) => {
          const done = i < currentStep;
          const active = i === currentStep;
          return (
            <li key={step.label} className="flex flex-1 items-center gap-2">
              <span
                className={cn(
                  'flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-caption font-semibold transition-colors',
                  done && 'bg-primary text-primary-foreground',
                  active && 'bg-primary/15 text-primary ring-2 ring-primary/30',
                  !done && !active && 'bg-muted text-muted-foreground',
                )}
                aria-current={active ? 'step' : undefined}
              >
                {done ? '✓' : i + 1}
              </span>
              <div className="hidden min-w-0 sm:block">
                <p className={cn('truncate text-body font-medium', active ? 'text-foreground' : 'text-muted-foreground')}>
                  {step.label}
                </p>
                {step.description && (
                  <p className="truncate text-caption text-muted-foreground">{step.description}</p>
                )}
              </div>
              {i < steps.length - 1 && (
                <div className={cn('hidden h-px flex-1 sm:block', done ? 'bg-primary/40' : 'bg-border')} aria-hidden />
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
