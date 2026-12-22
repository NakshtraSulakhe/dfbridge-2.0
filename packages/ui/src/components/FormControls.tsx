import React from 'react';
import { cn } from '../index';

export interface FormFieldProps {
  label?: string;
  htmlFor?: string;
  helpText?: string;
  error?: string;
  children: React.ReactNode;
  className?: string;
}

export function FormField({
  label,
  htmlFor,
  helpText,
  error,
  children,
  className,
}: FormFieldProps) {
  return (
    <div className={cn('w-full min-w-0', className)}>
      {label && (
        <label
          htmlFor={htmlFor}
          className="mb-1.5 block text-xs font-semibold text-[var(--ft-text)]"
        >
          {label}
        </label>
      )}
      {children}
      {helpText && !error && (
        <p className="mt-1 text-[11px] text-[var(--ft-text-muted)]">{helpText}</p>
      )}
      {error && <ValidationMessage message={error} />}
    </div>
  );
}

export function ValidationMessage({ message }: { message: string }) {
  return <p className="mt-1 text-[11px] font-medium text-[var(--ft-danger)]">{message}</p>;
}

export interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  helpText?: string;
  error?: string;
}

export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(function Textarea(
  { className, label, helpText, error, style, ...props },
  ref,
) {
  return (
    <FormField label={label} htmlFor={props.id} helpText={helpText} error={error}>
      <textarea
        ref={ref}
        style={{
          background: 'var(--ft-input-bg)',
          borderRadius: 'var(--ft-radius-sm)',
          boxShadow: 'var(--ft-inset-shadow)',
          ...style,
        }}
        className={cn(
          'min-h-20 w-full min-w-0 border border-[var(--ft-border-color)] p-3 text-xs text-[var(--ft-text)] placeholder:text-[var(--ft-text-muted)] outline-none transition-colors focus:border-[var(--ft-accent)]',
          error && 'border-[var(--ft-danger)]',
          className,
        )}
        {...props}
      />
    </FormField>
  );
});

export interface CheckboxProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type'> {
  label?: string;
}

export const Checkbox = React.forwardRef<HTMLInputElement, CheckboxProps>(function Checkbox(
  { className, label, ...props },
  ref,
) {
  return (
    <label className={cn('inline-flex items-center gap-2 text-xs text-[var(--ft-text)] cursor-pointer select-none', className)}>
      <input
        ref={ref}
        type="checkbox"
        style={{ boxShadow: 'var(--ft-inset-shadow)' }}
        className="h-4 w-4 rounded border border-[var(--ft-border-color)] bg-[var(--ft-input-bg)] accent-[var(--ft-accent)] cursor-pointer"
        {...props}
      />
      {label && <span>{label}</span>}
    </label>
  );
});

export interface SwitchProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label?: string;
  disabled?: boolean;
  className?: string;
}

export function Switch({ checked, onChange, label, disabled, className }: SwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        'inline-flex items-center gap-2.5 text-xs font-medium text-[var(--ft-text)] disabled:opacity-50 cursor-pointer',
        className,
      )}
    >
      <span
        style={{
          boxShadow: 'var(--ft-inset-shadow)',
          background: checked ? 'var(--ft-accent)' : 'var(--ft-input-bg)',
        }}
        className="relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border border-[var(--ft-border-color)] transition-colors"
      >
        <span
          style={{ boxShadow: 'var(--ft-card-shadow)' }}
          className={cn(
            'inline-block h-3.5 w-3.5 rounded-full bg-white transition-transform',
            checked ? 'translate-x-4' : 'translate-x-1',
          )}
        />
      </span>
      {label && <span>{label}</span>}
    </button>
  );
}
