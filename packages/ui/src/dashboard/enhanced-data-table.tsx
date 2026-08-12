'use client';

import * as React from 'react';
import { ChevronDown, ChevronUp, Search, SlidersHorizontal } from 'lucide-react';
import { cn } from '../lib/utils';
import { Input } from '../components/input';
import { Button } from '../components/button';
import { Checkbox } from '../components/checkbox';
import { EmptyState } from '../dashboard/empty-state';
import { Skeleton } from '../components/skeleton';
import { useMediaQuery } from '../hooks/use-media-query';

export interface DataTableColumn<T> {
  key: string;
  header: string;
  render: (row: T) => React.ReactNode;
  className?: string;
  sortable?: boolean;
  sortValue?: (row: T) => string | number;
  hidden?: boolean;
}

interface DataTableProps<T> {
  columns: DataTableColumn<T>[];
  data: T[];
  keyField: keyof T | ((row: T) => string);
  emptyMessage?: string;
  emptyTitle?: string;
  emptyDescription?: string;
  emptyAction?: React.ReactNode;
  className?: string;
  searchable?: boolean;
  searchPlaceholder?: string;
  searchKeys?: (keyof T)[];
  pageSize?: number;
  selectable?: boolean;
  selectedIds?: Set<string>;
  onSelectionChange?: (ids: Set<string>) => void;
  loading?: boolean;
  stickyHeader?: boolean;
  toolbar?: React.ReactNode;
}

type SortDir = 'asc' | 'desc' | null;

function defaultSearch<T>(row: T, query: string, keys?: (keyof T)[]): boolean {
  const q = query.toLowerCase();
  if (keys?.length) {
    return keys.some((k) => String(row[k] ?? '').toLowerCase().includes(q));
  }
  return Object.values(row as object).some((v) => String(v ?? '').toLowerCase().includes(q));
}

export function DataTable<T>({
  columns: initialColumns,
  data,
  keyField,
  emptyMessage = 'No records found',
  emptyTitle,
  emptyDescription,
  emptyAction,
  className,
  searchable = true,
  searchPlaceholder = 'Search…',
  searchKeys,
  pageSize = 10,
  selectable = false,
  selectedIds,
  onSelectionChange,
  loading = false,
  stickyHeader = true,
  toolbar,
}: DataTableProps<T>) {
  const [query, setQuery] = React.useState('');
  const [sortKey, setSortKey] = React.useState<string | null>(null);
  const [sortDir, setSortDir] = React.useState<SortDir>(null);
  const [page, setPage] = React.useState(0);
  const [hiddenCols, setHiddenCols] = React.useState<Set<string>>(new Set());
  const [showColMenu, setShowColMenu] = React.useState(false);
  const isMobile = useMediaQuery('(max-width: 767px)');

  const getKey = React.useCallback(
    (row: T) => (typeof keyField === 'function' ? keyField(row) : String(row[keyField])),
    [keyField],
  );

  const visibleColumns = initialColumns.filter((c) => !c.hidden && !hiddenCols.has(c.key));

  const filtered = React.useMemo(() => {
    if (!query.trim()) return data;
    return data.filter((row) => defaultSearch(row, query, searchKeys));
  }, [data, query, searchKeys]);

  const sorted = React.useMemo(() => {
    if (!sortKey || !sortDir) return filtered;
    const col = initialColumns.find((c) => c.key === sortKey);
    if (!col?.sortValue) return filtered;
    return [...filtered].sort((a, b) => {
      const av = col.sortValue!(a);
      const bv = col.sortValue!(b);
      const cmp = av < bv ? -1 : av > bv ? 1 : 0;
      return sortDir === 'asc' ? cmp : -cmp;
    });
  }, [filtered, sortKey, sortDir, initialColumns]);

  const totalPages = Math.max(1, Math.ceil(sorted.length / pageSize));
  const paged = sorted.slice(page * pageSize, (page + 1) * pageSize);

  React.useEffect(() => {
    setPage(0);
  }, [query, sortKey, sortDir]);

  const toggleSort = (key: string) => {
    if (sortKey !== key) {
      setSortKey(key);
      setSortDir('asc');
    } else if (sortDir === 'asc') {
      setSortDir('desc');
    } else {
      setSortKey(null);
      setSortDir(null);
    }
  };

  const allPageSelected =
    paged.length > 0 && paged.every((row) => selectedIds?.has(getKey(row)));

  const toggleAll = () => {
    if (!onSelectionChange || !selectedIds) return;
    const next = new Set(selectedIds);
    if (allPageSelected) {
      paged.forEach((row) => next.delete(getKey(row)));
    } else {
      paged.forEach((row) => next.add(getKey(row)));
    }
    onSelectionChange(next);
  };

  const toggleRow = (id: string) => {
    if (!onSelectionChange || !selectedIds) return;
    const next = new Set(selectedIds);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    onSelectionChange(next);
  };

  return (
    <div className={cn('min-w-0 overflow-hidden rounded-xl border border-border/50 bg-card shadow-sm', className)}>
      {(searchable || toolbar) && (
        <div className="flex flex-col gap-2 border-b border-border/40 px-3 py-3 sm:flex-row sm:flex-wrap sm:items-center sm:gap-3 sm:px-4">
          {searchable && (
            <div className="relative min-w-0 flex-1">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
              <Input
                value={query}
                onChange={(e) => setQuery(e.currentTarget.value)}
                placeholder={searchPlaceholder}
                className="h-9 pl-9 text-body"
                aria-label="Search table"
              />
            </div>
          )}
          {toolbar}
          <div className="relative">
            <Button
              variant="outline"
              size="sm"
              className="h-9 gap-2"
              onClick={() => setShowColMenu((v) => !v)}
              aria-expanded={showColMenu}
              aria-label="Column visibility"
            >
              <SlidersHorizontal className="h-4 w-4" />
              Columns
            </Button>
            {showColMenu && (
              <div className="absolute right-0 top-full z-20 mt-1 min-w-[180px] rounded-lg border border-border bg-popover p-2 shadow-lg">
                {initialColumns.map((col) => (
                  <label key={col.key} className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-muted">
                    <Checkbox
                      checked={!hiddenCols.has(col.key)}
                      onCheckedChange={(checked) => {
                        setHiddenCols((prev) => {
                          const next = new Set(prev);
                          if (checked) next.delete(col.key);
                          else next.add(col.key);
                          return next;
                        });
                      }}
                    />
                    {col.header}
                  </label>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {isMobile && !loading && paged.length > 0 ? (
        <div className="divide-y divide-border/30">
          {paged.map((row) => {
            const id = getKey(row);
            return (
              <div key={id} className="space-y-2 px-3 py-3 sm:px-4">
                {visibleColumns.map((col) => (
                  <div key={col.key} className="flex flex-col gap-0.5 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
                    <span className="text-label text-muted-foreground">{col.header}</span>
                    <div className="min-w-0 text-body">{col.render(row)}</div>
                  </div>
                ))}
              </div>
            );
          })}
        </div>
      ) : (
      <div className="-mx-px overflow-x-auto">
        <table className="w-full min-w-[360px] text-body" role="grid">
          <thead className={cn(stickyHeader && 'sticky top-0 z-10')}>
            <tr className="border-b border-border/50 bg-muted/40 backdrop-blur-sm">
              {selectable && (
                <th className="w-10 px-4 py-3" scope="col">
                  <Checkbox
                    checked={allPageSelected}
                    onCheckedChange={toggleAll}
                    aria-label="Select all rows on page"
                  />
                </th>
              )}
              {visibleColumns.map((col) => (
                <th
                  key={col.key}
                  scope="col"
                  className={cn(
                    'px-4 py-3 text-left text-label text-muted-foreground',
                    col.sortable && 'cursor-pointer select-none hover:text-foreground',
                    col.className,
                  )}
                  onClick={col.sortable ? () => toggleSort(col.key) : undefined}
                  aria-sort={
                    sortKey === col.key
                      ? sortDir === 'asc'
                        ? 'ascending'
                        : 'descending'
                      : undefined
                  }
                >
                  <span className="inline-flex items-center gap-1">
                    {col.header}
                    {col.sortable && sortKey === col.key && (
                      sortDir === 'asc' ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />
                    )}
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-border/30">
            {loading ? (
              Array.from({ length: 5 }).map((_, i) => (
                <tr key={i}>
                  {selectable && <td className="px-4 py-3"><Skeleton className="h-4 w-4" /></td>}
                  {visibleColumns.map((col) => (
                    <td key={col.key} className="px-4 py-3">
                      <Skeleton className="h-4 w-full max-w-[120px]" />
                    </td>
                  ))}
                </tr>
              ))
            ) : paged.length === 0 ? (
              <tr>
                <td colSpan={visibleColumns.length + (selectable ? 1 : 0)} className="p-0">
                  <EmptyState
                    title={emptyTitle ?? emptyMessage}
                    description={emptyDescription}
                    action={emptyAction}
                    className="border-0 bg-transparent py-12"
                  />
                </td>
              </tr>
            ) : (
              paged.map((row) => {
                const id = getKey(row);
                return (
                  <tr
                    key={id}
                    className={cn(
                      'transition-colors duration-150 hover:bg-muted/30',
                      selectedIds?.has(id) && 'bg-primary/5',
                    )}
                  >
                    {selectable && (
                      <td className="px-4 py-3">
                        <Checkbox
                          checked={selectedIds?.has(id)}
                          onCheckedChange={() => toggleRow(id)}
                          aria-label={`Select row ${id}`}
                        />
                      </td>
                    )}
                    {visibleColumns.map((col) => (
                      <td key={col.key} className={cn('px-4 py-3', col.className)}>
                        {col.render(row)}
                      </td>
                    ))}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
      )}

      {!loading && sorted.length > pageSize && (
        <div className="flex flex-col gap-3 border-t border-border/40 px-3 py-3 text-caption text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:px-4">
          <span>
            Showing {page * pageSize + 1}–{Math.min((page + 1) * pageSize, sorted.length)} of {sorted.length}
          </span>
          <div className="flex gap-1">
            <Button variant="outline" size="sm" disabled={page === 0} onClick={() => setPage((p) => p - 1)}>
              Previous
            </Button>
            <Button variant="outline" size="sm" disabled={page >= totalPages - 1} onClick={() => setPage((p) => p + 1)}>
              Next
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
