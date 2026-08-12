import * as React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '../lib/utils';

/** Fixed page size for all CRM / admin data tables. */
export const TABLE_PAGE_SIZE = 10;

export type TablePaginationProps = {
  page: number;
  pageSize?: number;
  total: number;
  onPageChange: (page: number) => void;
  className?: string;
  /** When false, hide if only one page. Default true. */
  alwaysShow?: boolean;
};

function pageNumbers(current: number, totalPages: number): Array<number | '…'> {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }
  const pages: Array<number | '…'> = [1];
  const start = Math.max(2, current - 1);
  const end = Math.min(totalPages - 1, current + 1);
  if (start > 2) pages.push('…');
  for (let p = start; p <= end; p += 1) pages.push(p);
  if (end < totalPages - 1) pages.push('…');
  pages.push(totalPages);
  return pages;
}

export function TablePagination({
  page,
  pageSize = TABLE_PAGE_SIZE,
  total,
  onPageChange,
  className,
  alwaysShow = true,
}: TablePaginationProps) {
  const totalPages = Math.max(1, Math.ceil(total / pageSize) || 1);
  const safePage = Math.min(Math.max(1, page), totalPages);
  const from = total === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const to = Math.min(safePage * pageSize, total);

  if (!alwaysShow && total <= pageSize) return null;

  return (
    <div
      className={cn(
        'flex shrink-0 flex-col gap-3 border-t border-slate-100 bg-slate-50/80 px-4 py-3 sm:flex-row sm:items-center sm:justify-between',
        className,
      )}
    >
      <p className="text-xs text-slate-500">
        Showing{' '}
        <span className="font-semibold text-slate-800">
          {from}–{to}
        </span>{' '}
        of <span className="font-semibold text-slate-800">{total}</span>
        <span className="ml-1.5 text-slate-400">· {pageSize} per page</span>
      </p>

      <div className="flex items-center gap-1">
        <button
          type="button"
          disabled={safePage <= 1}
          onClick={() => onPageChange(safePage - 1)}
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:bg-white hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-40"
          aria-label="Previous page"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>

        {pageNumbers(safePage, totalPages).map((p, idx) =>
          p === '…' ? (
            <span key={`e-${idx}`} className="px-1.5 text-xs text-slate-400">
              …
            </span>
          ) : (
            <button
              key={p}
              type="button"
              onClick={() => onPageChange(p)}
              className={cn(
                'inline-flex h-8 min-w-8 items-center justify-center rounded-lg px-2 text-xs font-semibold transition',
                p === safePage
                  ? 'bg-slate-900 text-white shadow-sm'
                  : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900',
              )}
            >
              {p}
            </button>
          ),
        )}

        <button
          type="button"
          disabled={safePage >= totalPages}
          onClick={() => onPageChange(safePage + 1)}
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:bg-white hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-40"
          aria-label="Next page"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

/**
 * Scrollable table region: sticky header + body scrolls.
 * Keep `TablePagination` outside this scroll area (use as `footer`).
 */
export function TableFrame({
  children,
  footer,
  className,
  bodyClassName,
}: {
  children: React.ReactNode;
  footer?: React.ReactNode;
  className?: string;
  bodyClassName?: string;
}) {
  return (
    <div className={cn('flex min-h-0 flex-col overflow-hidden', className)}>
      <div
        className={cn(
          'min-h-0 overflow-auto overscroll-contain',
          // Fixed viewport: body scrolls; pagination stays below
          'max-h-[min(28rem,52vh)]',
          bodyClassName,
        )}
      >
        <div
          className={cn(
            '[&_table]:w-full',
            '[&_thead]:sticky [&_thead]:top-0 [&_thead]:z-20',
            '[&_thead_th]:bg-slate-50 [&_thead_th]:backdrop-blur-sm',
            '[&_thead_tr]:border-b [&_thead_tr]:border-slate-100',
          )}
        >
          {children}
        </div>
      </div>
      {footer}
    </div>
  );
}

/** Client-side slice helper — always 10 rows per page. */
export function useClientPagination<T>(items: T[], pageSize: number = TABLE_PAGE_SIZE) {
  const [page, setPage] = React.useState(1);
  const size = pageSize || TABLE_PAGE_SIZE;

  React.useEffect(() => {
    setPage(1);
  }, [items]);

  const total = items.length;
  const totalPages = Math.max(1, Math.ceil(total / size) || 1);
  const safePage = Math.min(page, totalPages);
  const pageItems = React.useMemo(() => {
    const start = (safePage - 1) * size;
    return items.slice(start, start + size);
  }, [items, safePage, size]);

  return {
    page: safePage,
    pageSize: size,
    total,
    totalPages,
    pageItems,
    setPage,
  };
}
