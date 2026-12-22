'use client';

import React, { useMemo, useState } from 'react';
import * as PopoverPrimitive from '@radix-ui/react-popover';
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { cn } from '../index';

export interface DatePickerProps {
  label?: string;
  value?: string;
  onChange?: (value: string) => void;
  placeholder?: string;
  className?: string;
  disabled?: boolean;
  clearable?: boolean;
  id?: string;
  name?: string;
}

const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

function parseIsoDate(iso?: string): Date | null {
  if (!iso) return null;
  const [y, m, d] = iso.split('-').map(Number);
  if (!y || !m || !d) return null;
  return new Date(y, m - 1, d);
}

function toIsoDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Shadcn-style Popover Calendar DatePicker.
 */
export function DatePicker({
  label,
  value,
  onChange,
  placeholder = 'Pick a date',
  className,
  disabled,
  clearable = true,
  id,
  name,
}: DatePickerProps) {
  const selectedDate = useMemo(() => parseIsoDate(value), [value]);
  const [open, setOpen] = useState(false);
  const [viewDate, setViewDate] = useState<Date>(() => selectedDate ?? new Date());

  const year = viewDate.getFullYear();
  const month = viewDate.getMonth();

  const days = useMemo(() => {
    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells: Array<{ date: Date; inMonth: boolean }> = [];

    for (let i = 0; i < firstDay; i++) {
      cells.push({ date: new Date(year, month, i - firstDay + 1), inMonth: false });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      cells.push({ date: new Date(year, month, d), inMonth: true });
    }
    const remaining = 42 - cells.length;
    for (let i = 1; i <= remaining; i++) {
      cells.push({ date: new Date(year, month + 1, i), inMonth: false });
    }
    return cells;
  }, [year, month]);

  const todayIso = toIsoDate(new Date());

  const formattedLabel = selectedDate
    ? selectedDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
    : null;

  return (
    <div className={cn('w-full min-w-0', className)}>
      {label && (
        <label className="mb-1.5 block text-xs font-semibold text-[var(--ft-text)]">{label}</label>
      )}
      <PopoverPrimitive.Root open={open} onOpenChange={setOpen}>
        <PopoverPrimitive.Trigger asChild disabled={disabled}>
          <button
            type="button"
            id={id}
            name={name}
            style={{
              background: 'var(--ft-input-bg)',
              borderRadius: 'var(--ft-radius-sm)',
            }}
            className={cn(
              'flex h-10 w-full items-center justify-between gap-2 border border-[var(--ft-border-color)] px-3.5 py-1.5 text-left text-sm font-medium text-[var(--ft-text)] shadow-xs transition-all outline-none',
              'hover:border-[var(--ft-accent)]/60 focus-visible:border-[var(--ft-accent)] focus-visible:ring-2 focus-visible:ring-[var(--ft-accent)]/30',
              'disabled:cursor-not-allowed disabled:opacity-50',
            )}
          >
            <span className="flex min-w-0 items-center gap-2 truncate">
              <CalendarIcon className="h-3.5 w-3.5 shrink-0 text-[var(--ft-accent)]" />
              <span className={cn('truncate', !formattedLabel && 'text-[var(--ft-text-muted)]')}>
                {formattedLabel ?? placeholder}
              </span>
            </span>
            {clearable && value && (
              <span
                role="button"
                tabIndex={0}
                aria-label="Clear date"
                onClick={(e) => {
                  e.stopPropagation();
                  onChange?.('');
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.stopPropagation();
                    onChange?.('');
                  }
                }}
                className="rounded p-0.5 text-[var(--ft-text-muted)] hover:bg-[var(--ft-surface)] hover:text-[var(--ft-text)]"
              >
                <X className="h-3 w-3" />
              </span>
            )}
          </button>
        </PopoverPrimitive.Trigger>

        <PopoverPrimitive.Portal>
          <PopoverPrimitive.Content
            align="start"
            sideOffset={6}
            style={{
              background: 'var(--ft-surface-elevated)',
              borderRadius: 'var(--ft-radius-sm)',
              boxShadow: 'var(--ft-card-shadow-hover)',
            }}
            className="z-50 w-[272px] border border-[var(--ft-border-color)] p-3 text-[var(--ft-text)] backdrop-blur-md"
          >
            <div className="mb-2.5 flex items-center justify-between">
              <button
                type="button"
                onClick={() => setViewDate(new Date(year, month - 1, 1))}
                className="flex h-7 w-7 items-center justify-center rounded-md border border-[var(--ft-border-color)] bg-[var(--ft-surface)] text-[var(--ft-text-muted)] transition-colors hover:text-[var(--ft-text)]"
                aria-label="Previous month"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>
              <div className="text-xs font-bold tracking-tight text-[var(--ft-text)]">
                {MONTHS[month]} {year}
              </div>
              <button
                type="button"
                onClick={() => setViewDate(new Date(year, month + 1, 1))}
                className="flex h-7 w-7 items-center justify-center rounded-md border border-[var(--ft-border-color)] bg-[var(--ft-surface)] text-[var(--ft-text-muted)] transition-colors hover:text-[var(--ft-text)]"
                aria-label="Next month"
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="grid grid-cols-7 gap-1 text-center">
              {WEEKDAYS.map((day) => (
                <div
                  key={day}
                  className="py-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--ft-text-muted)]"
                >
                  {day}
                </div>
              ))}
              {days.map(({ date, inMonth }) => {
                const iso = toIsoDate(date);
                const isSelected = iso === value;
                const isToday = iso === todayIso;
                return (
                  <button
                    key={iso}
                    type="button"
                    onClick={() => {
                      onChange?.(iso);
                      setOpen(false);
                    }}
                    className={cn(
                      'flex h-8 w-8 items-center justify-center rounded-lg text-xs transition-all',
                      !inMonth && 'text-[var(--ft-text-muted)] opacity-40',
                      inMonth && 'text-[var(--ft-text)] hover:bg-[var(--ft-accent-soft)] hover:text-[var(--ft-accent)]',
                      isToday && !isSelected && 'border border-[var(--ft-accent)]/50 font-semibold text-[var(--ft-accent)]',
                      isSelected && 'bg-[var(--ft-accent)] font-bold text-white shadow-sm hover:bg-[var(--ft-accent)] hover:text-white',
                    )}
                  >
                    {date.getDate()}
                  </button>
                );
              })}
            </div>

            <div className="mt-2.5 flex items-center justify-between border-t border-[var(--ft-border-color)] pt-2">
              <button
                type="button"
                onClick={() => {
                  const now = new Date();
                  setViewDate(now);
                  onChange?.(toIsoDate(now));
                  setOpen(false);
                }}
                className="text-[11px] font-semibold text-[var(--ft-accent)] hover:underline"
              >
                Today
              </button>
              {value && (
                <button
                  type="button"
                  onClick={() => {
                    onChange?.('');
                    setOpen(false);
                  }}
                  className="text-[11px] font-medium text-[var(--ft-text-muted)] hover:text-[var(--ft-text)]"
                >
                  Clear
                </button>
              )}
            </div>
          </PopoverPrimitive.Content>
        </PopoverPrimitive.Portal>
      </PopoverPrimitive.Root>
    </div>
  );
}
