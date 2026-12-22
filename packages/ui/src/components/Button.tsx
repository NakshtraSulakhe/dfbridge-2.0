import React from 'react';
import { Loader2 } from 'lucide-react';
import { cn } from '../index';

export type ButtonVariant =
  | 'primary'
  | 'secondary'
  | 'accent'
  | 'success'
  | 'outline'
  | 'ghost'
  | 'danger';

export type ButtonSize = 'sm' | 'md' | 'lg' | 'icon';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    'bg-[var(--ft-primary)] text-[var(--ft-on-primary)] shadow-[var(--ft-card-shadow)] hover:shadow-[var(--ft-card-shadow-hover)] hover:brightness-110 active:shadow-[var(--ft-inset-shadow)] border border-transparent',
  secondary:
    'bg-[var(--ft-secondary)] text-white shadow-[var(--ft-card-shadow)] hover:shadow-[var(--ft-card-shadow-hover)] hover:brightness-110 active:shadow-[var(--ft-inset-shadow)] border border-transparent',
  accent:
    'bg-[var(--ft-accent)] text-white shadow-[var(--ft-card-shadow)] hover:shadow-[var(--ft-card-shadow-hover)] hover:brightness-110 active:shadow-[var(--ft-inset-shadow)] border border-transparent',
  success:
    'bg-[var(--ft-success)] text-white shadow-[var(--ft-card-shadow)] hover:shadow-[var(--ft-card-shadow-hover)] hover:brightness-110 active:shadow-[var(--ft-inset-shadow)] border border-transparent',
  outline:
    'bg-[var(--ft-surface)] text-[var(--ft-text)] border border-[var(--ft-border-color)] shadow-[var(--ft-card-shadow)] hover:shadow-[var(--ft-card-shadow-hover)] hover:bg-[var(--ft-primary-soft)] active:shadow-[var(--ft-inset-shadow)]',
  ghost:
    'bg-transparent text-[var(--ft-text-muted)] hover:bg-[var(--ft-primary-soft)] hover:text-[var(--ft-text)] active:shadow-[var(--ft-inset-shadow)] border border-transparent',
  danger:
    'bg-[var(--ft-danger)] text-white shadow-[var(--ft-card-shadow)] hover:shadow-[var(--ft-card-shadow-hover)] hover:brightness-110 active:shadow-[var(--ft-inset-shadow)] border border-transparent',
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'h-8 px-3 text-xs gap-1.5',
  md: 'h-9 px-4 text-xs gap-2',
  lg: 'h-10 px-5 text-sm gap-2',
  icon: 'h-9 w-9 p-0 text-xs',
};

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { className, variant = 'primary', size = 'md', loading = false, disabled, children, ...props },
  ref,
) {
  return (
    <button
      ref={ref}
      disabled={disabled || loading}
      style={{
        borderRadius: 'var(--ft-radius-sm)',
        transitionDuration: 'var(--ft-anim-duration)',
        transitionTimingFunction: 'var(--ft-anim-ease)',
      }}
      className={cn(
        'inline-flex items-center justify-center font-semibold transition-all active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50 cursor-pointer',
        VARIANT_CLASSES[variant],
        SIZE_CLASSES[size],
        className,
      )}
      {...props}
    >
      {loading && <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" />}
      {children}
    </button>
  );
});
