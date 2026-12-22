import React from 'react';
import { cn } from '../index';

export interface PageHeaderProps {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  badge?: React.ReactNode;
  className?: string;
}

export function PageHeader({ title, subtitle, actions, badge, className }: PageHeaderProps) {
  return (
    <div
      className={cn(
        'flex flex-col gap-3 border-b border-[var(--ft-border-color)] pb-4 sm:flex-row sm:items-center sm:justify-between',
        className,
      )}
    >
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <h1
            style={{ fontFamily: 'var(--ft-font-heading)', fontWeight: 'var(--ft-heading-weight)' }}
            className="text-base sm:text-xl tracking-tight text-[var(--ft-text)] break-words"
          >
            {title}
          </h1>
          {badge}
        </div>
        {subtitle && <p className="mt-1 text-xs text-[var(--ft-text-muted)]">{subtitle}</p>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}
