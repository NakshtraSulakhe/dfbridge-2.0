import React from 'react';
import { cn } from '../index';

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?:
    | 'default'
    | 'primary'
    | 'secondary'
    | 'accent'
    | 'success'
    | 'warning'
    | 'danger'
    | 'info';
}

export type BadgeVariant = NonNullable<BadgeProps['variant']>;

const BADGE_CLASSES: Record<BadgeVariant, string> = {
  default: 'bg-[var(--ft-primary-soft)] text-[var(--ft-text)] border-[var(--ft-border-color)]',
  primary: 'bg-[var(--ft-primary-soft)] text-[var(--ft-text)] border-[var(--ft-primary-glow)]',
  secondary: 'bg-[var(--ft-secondary-soft)] text-[var(--ft-secondary)] border-transparent',
  accent: 'bg-[var(--ft-accent-soft)] text-[var(--ft-accent)] border-transparent',
  success: 'bg-[var(--ft-success-soft)] text-[var(--ft-success)] border-transparent',
  warning: 'bg-[var(--ft-warning-soft)] text-[var(--ft-warning)] border-transparent',
  danger: 'bg-[var(--ft-danger-soft)] text-[var(--ft-danger)] border-transparent',
  info: 'bg-[var(--ft-info-soft)] text-[var(--ft-info)] border-transparent',
};

export function Badge({ className, variant = 'default', ...props }: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold tracking-tight',
        BADGE_CLASSES[variant],
        className,
      )}
      {...props}
    />
  );
}

const STATUS_VARIANT_MAP: Record<string, BadgeVariant> = {
  active: 'success',
  approved: 'success',
  completed: 'success',
  finalized: 'success',
  present: 'success',
  paid: 'success',
  online: 'success',
  pending: 'warning',
  under_review: 'warning',
  half_day: 'warning',
  late: 'warning',
  draft: 'default',
  inactive: 'default',
  rejected: 'danger',
  absent: 'danger',
  blocked: 'danger',
  offline: 'danger',
  ncns: 'danger',
  calculated: 'info',
  review: 'accent',
};

export function resolveStatusBadgeVariant(status: string): BadgeVariant {
  const key = (status || '').trim().toLowerCase().replace(/[\s-]+/g, '_');
  return STATUS_VARIANT_MAP[key] ?? 'default';
}

export function StatusBadge({ status, className }: { status: string; className?: string }) {
  return (
    <Badge variant={resolveStatusBadgeVariant(status)} className={className}>
      {status}
    </Badge>
  );
}
