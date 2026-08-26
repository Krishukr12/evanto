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
        'grid gap-0 border border-border bg-card p-5 shadow-search md:grid-cols-[1.2fr_1fr_1fr_0.8fr_auto] md:items-end md:p-[21px]',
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
    <div
      className={cn(
        'relative border-b border-border py-3 md:border-b-0 md:border-r md:py-0 md:pr-[17px] md:pl-[17px] first:md:pl-0 last:md:border-r-0',
        className,
      )}
    >
      <span className="mb-2 block text-[11px] text-muted-foreground">{label}</span>
      {children}
    </div>
  );
}

export function SearchDivider() {
  return null;
}
