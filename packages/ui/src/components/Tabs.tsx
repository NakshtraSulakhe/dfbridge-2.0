import React from 'react';
import { cn } from '../index';

export interface TabItem {
  id: string;
  label: string;
  badge?: string | number;
  icon?: React.ReactNode;
}

export interface TabsProps {
  items: TabItem[];
  value: string;
  onChange: (id: string) => void;
  className?: string;
}

export function Tabs({ items, value, onChange, className }: TabsProps) {
  return (
    <div
      style={{
        background: 'var(--ft-input-bg)',
        borderRadius: 'var(--ft-radius-sm)',
        boxShadow: 'var(--ft-inset-shadow)',
      }}
      className={cn(
        'inline-flex flex-wrap items-center gap-1 border border-[var(--ft-border-color)] p-1',
        className,
      )}
      role="tablist"
    >
      {items.map((item) => {
        const active = item.id === value;
        return (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(item.id)}
            style={{
              borderRadius: 'calc(var(--ft-radius-sm) - 3px)',
              transitionDuration: 'var(--ft-anim-duration)',
              transitionTimingFunction: 'var(--ft-anim-ease)',
            }}
            className={cn(
              'inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer',
              active
                ? 'bg-[var(--ft-surface)] text-[var(--ft-text)] shadow-[var(--ft-card-shadow)]'
                : 'text-[var(--ft-text-muted)] hover:text-[var(--ft-text)]',
            )}
          >
            {item.icon}
            <span>{item.label}</span>
            {item.badge !== undefined && (
              <span className="rounded-full bg-[var(--ft-primary-soft)] px-1.5 py-0.5 text-[10px]">
                {item.badge}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
