import React, { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown, Inbox } from 'lucide-react';
import { cn } from '../index';

export interface DataTableColumn<T> {
  key: string;
  header: string;
  sortable?: boolean;
  align?: 'left' | 'right' | 'center';
  sortValue?: (row: T) => string | number;
  render: (row: T) => React.ReactNode;
}

export interface DataTableProps<T> {
  rows: T[];
  columns: DataTableColumn<T>[];
  rowKey: (row: T) => string | number;
  emptyTitle?: string;
  emptyDescription?: string;
  className?: string;
}

export function DataTable<T>({
  rows,
  columns,
  rowKey,
  emptyTitle = 'No records found',
  emptyDescription = 'Try adjusting your filters or search query.',
  className,
}: DataTableProps<T>) {
  const [sortKey, setSortKey] = useState<string | null>(null);
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');

  const sortedRows = useMemo(() => {
    if (!sortKey) return rows;
    const col = columns.find((c) => c.key === sortKey);
    if (!col?.sortValue) return rows;
    const getter = col.sortValue;
    return [...rows].sort((a, b) => {
      const av = getter(a);
      const bv = getter(b);
      if (av === bv) return 0;
      const cmp = av < bv ? -1 : 1;
      return sortDir === 'asc' ? cmp : -cmp;
    });
  }, [rows, columns, sortKey, sortDir]);

  const toggleSort = (key: string) => {
    if (sortKey === key) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir('asc');
    }
  };

  if (rows.length === 0) {
    return (
      <div
        style={{ borderRadius: 'var(--ft-radius)', background: 'var(--ft-surface)' }}
        className="flex flex-col items-center justify-center border border-dashed border-[var(--ft-border-color)] px-6 py-10 text-center"
      >
        <Inbox className="mb-2 h-6 w-6 text-[var(--ft-text-muted)]" />
        <div className="text-xs font-semibold text-[var(--ft-text)]">{emptyTitle}</div>
        <div className="mt-1 text-xs text-[var(--ft-text-muted)]">{emptyDescription}</div>
      </div>
    );
  }

  return (
    <div
      style={{
        borderRadius: 'var(--ft-radius)',
        background: 'var(--ft-surface)',
        border: 'var(--ft-card-border)',
        boxShadow: 'var(--ft-card-shadow)',
      }}
      className={cn('overflow-hidden', className)}
    >
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-[var(--ft-border-color)] bg-[var(--ft-primary-soft)]/50">
              {columns.map((col) => (
                <th
                  key={col.key}
                  style={{ padding: 'var(--ft-row-pad)' }}
                  className={cn(
                    'font-semibold uppercase tracking-wider text-[11px] text-[var(--ft-text-muted)] select-none',
                    col.align === 'right' && 'text-right',
                    col.align === 'center' && 'text-center',
                  )}
                >
                  {col.sortable && col.sortValue ? (
                    <button
                      type="button"
                      onClick={() => toggleSort(col.key)}
                      className="inline-flex items-center gap-1 hover:text-[var(--ft-text)] cursor-pointer"
                    >
                      <span>{col.header}</span>
                      {sortKey !== col.key ? (
                        <ArrowUpDown className="h-3 w-3 opacity-60" />
                      ) : sortDir === 'asc' ? (
                        <ArrowUp className="h-3 w-3 text-[var(--ft-accent)]" />
                      ) : (
                        <ArrowDown className="h-3 w-3 text-[var(--ft-accent)]" />
                      )}
                    </button>
                  ) : (
                    col.header
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--ft-border-color)]">
            {sortedRows.map((row) => (
              <tr
                key={rowKey(row)}
                className="transition-colors hover:bg-[var(--ft-primary-soft)]/40"
              >
                {columns.map((col) => (
                  <td
                    key={col.key}
                    style={{ padding: 'var(--ft-row-pad)' }}
                    className={cn(
                      'text-[var(--ft-text)]',
                      col.align === 'right' && 'text-right',
                      col.align === 'center' && 'text-center',
                    )}
                  >
                    {col.render(row)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
