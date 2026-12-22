import React, { useEffect } from 'react';
import { X } from 'lucide-react';
import { cn } from '../index';

export interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  maxWidthClass?: string;
}

export function Modal({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  maxWidthClass = 'max-w-lg',
}: ModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="fixed inset-0 bg-black/55 backdrop-blur-xs"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        role="dialog"
        aria-modal="true"
        style={{
          background: 'var(--ft-surface)',
          borderRadius: 'var(--ft-radius)',
          border: 'var(--ft-card-border)',
          boxShadow: 'var(--ft-card-shadow)',
          backdropFilter: 'var(--ft-backdrop)',
        }}
        className={cn('relative z-10 w-full overflow-hidden', maxWidthClass)}
      >
        <div className="flex items-start justify-between gap-3 border-b border-[var(--ft-border-color)] px-[var(--ft-pad)] py-4">
          <div>
            <h2
              style={{ fontFamily: 'var(--ft-font-heading)', fontWeight: 'var(--ft-heading-weight)' }}
              className="text-base text-[var(--ft-text)]"
            >
              {title}
            </h2>
            {description && (
              <p className="mt-0.5 text-xs text-[var(--ft-text-muted)]">{description}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-[var(--ft-text-muted)] hover:bg-[var(--ft-primary-soft)] hover:text-[var(--ft-text)] cursor-pointer"
            aria-label="Close modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[70vh] overflow-y-auto p-[var(--ft-pad)]">{children}</div>

        {footer && (
          <div className="flex items-center justify-end gap-2 border-t border-[var(--ft-border-color)] px-[var(--ft-pad)] py-3">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}
