import React from 'react';
import { cn } from '../index';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  leftIcon?: React.ReactNode;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(function Input(
  { className, label, error, leftIcon, style, ...props },
  ref,
) {
  return (
    <div className="w-full min-w-0">
      {label && (
        <label
          htmlFor={props.id}
          className="mb-1.5 block text-xs font-semibold text-[var(--ft-text)]"
        >
          {label}
        </label>
      )}
      <div className="relative flex min-w-0 items-center">
        {leftIcon && (
          <span
            style={{ left: '0.875rem' }}
            className="pointer-events-none absolute left-3.5 text-[var(--ft-text-muted)]"
          >
            {leftIcon}
          </span>
        )}
        <input
          ref={ref}
          size={1}
          style={{
            background: 'var(--ft-input-bg)',
            borderRadius: 'var(--ft-radius-sm)',
            boxShadow: 'var(--ft-inset-shadow)',
            paddingLeft: leftIcon ? '2.75rem' : undefined,
            ...style,
          }}
          className={cn(
            'h-10 w-full min-w-0 border border-[var(--ft-border-color)] px-3.5 text-sm text-[var(--ft-text)] placeholder:text-[var(--ft-text-muted)] outline-none transition-colors focus:border-[var(--ft-accent)]',
            leftIcon && 'pl-11',
            error && 'border-[var(--ft-danger)]',
            className,
          )}
          {...props}
        />
      </div>
      {error && <p className="mt-1 text-[11px] text-[var(--ft-danger)]">{error}</p>}
    </div>
  );
});
