import { cn } from '@venue-manager/ui';

interface SearchBarProps {
  children: React.ReactNode;
  className?: string;
  onSubmit?: (e: React.FormEvent) => void;
}

export function SearchBar({ children, className, onSubmit }: SearchBarProps) {
  return (
    <form
      onSubmit={onSubmit}
      className={cn(
        'flex flex-col gap-2 rounded-search border border-border bg-card p-2 shadow-search md:flex-row md:items-center md:gap-0 md:p-2',
        className,
      )}
    >
      {children}
    </form>
  );
}

interface SearchFieldProps {
  label: string;
  children: React.ReactNode;
  className?: string;
}

export function SearchField({ label, children, className }: SearchFieldProps) {
  return (
    <div className={cn('flex flex-1 flex-col px-4 py-3 md:border-r md:border-border md:py-2 last:md:border-r-0', className)}>
      <span className="mb-1 text-xs font-semibold text-foreground">{label}</span>
      {children}
    </div>
  );
}

export function SearchDivider() {
  return <div className="hidden h-8 w-px bg-border md:block" />;
}
