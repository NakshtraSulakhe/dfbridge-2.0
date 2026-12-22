import React, { useEffect } from 'react';
import { X } from 'lucide-react';
import { cn } from '../index';
import { Button } from './Button';
import { Modal } from './Modal';

export interface DrawerProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  side?: 'left' | 'right';
}

export function Drawer({
  open,
  onClose,
  title,
  subtitle,
  children,
  footer,
  side = 'right',
}: DrawerProps) {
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
    <div className="fixed inset-0 z-50 flex">
      {side === 'right' && (
        <button
          type="button"
          className="flex-1 bg-black/50 backdrop-blur-xs"
          onClick={onClose}
          aria-label="Close drawer backdrop"
        />
      )}
      <div
        role="dialog"
        aria-modal="true"
        style={{
          background: 'var(--ft-surface)',
          boxShadow: 'var(--ft-card-shadow)',
          borderRadius:
            side === 'right'
              ? 'var(--ft-radius) 0 0 var(--ft-radius)'
              : '0 var(--ft-radius) var(--ft-radius) 0',
        }}
        className="flex h-full w-full max-w-md flex-col border border-[var(--ft-border-color)] overflow-hidden"
      >
        <div className="flex items-start justify-between gap-3 border-b border-[var(--ft-border-color)] px-[var(--ft-pad)] py-4">
          <div className="min-w-0">
            <h2
              style={{ fontFamily: 'var(--ft-font-heading)' }}
              className="truncate text-base font-bold text-[var(--ft-text)]"
            >
              {title}
            </h2>
            {subtitle && (
              <p className="mt-0.5 text-xs text-[var(--ft-text-muted)]">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[var(--ft-text-muted)] hover:bg-[var(--ft-primary-soft)] hover:text-[var(--ft-text)] cursor-pointer"
            aria-label="Close drawer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-[var(--ft-pad)]">{children}</div>
        {footer && (
          <div className="flex items-center justify-end gap-2 border-t border-[var(--ft-border-color)] px-[var(--ft-pad)] py-3">
            {footer}
          </div>
        )}
      </div>
      {side === 'left' && (
        <button
          type="button"
          className="flex-1 bg-black/50 backdrop-blur-xs"
          onClick={onClose}
          aria-label="Close drawer backdrop"
        />
      )}
    </div>
  );
}

export interface ConfirmDialogProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: 'danger' | 'primary' | 'accent';
  loading?: boolean;
}

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  variant = 'danger',
  loading = false,
}: ConfirmDialogProps) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      description={description}
      maxWidthClass="max-w-md"
      footer={
        <>
          <Button type="button" variant="outline" size="sm" onClick={onClose} disabled={loading}>
            {cancelLabel}
          </Button>
          <Button
            type="button"
            variant={variant}
            size="sm"
            onClick={onConfirm}
            loading={loading}
          >
            {confirmLabel}
          </Button>
        </>
      }
    >
      <p className="text-xs text-[var(--ft-text-muted)]">
        Please confirm before proceeding. This action will be recorded in the audit log.
      </p>
    </Modal>
  );
}

export function ChartCard({
  title,
  subtitle,
  legend,
  children,
  className,
}: {
  title: string;
  subtitle?: string;
  legend?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      style={{
        background: 'var(--ft-surface)',
        borderRadius: 'var(--ft-radius)',
        border: 'var(--ft-card-border)',
        boxShadow: 'var(--ft-card-shadow)',
      }}
      className={cn('w-full min-w-0 p-[var(--ft-pad)]', className)}
    >
      <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h3
            style={{ fontFamily: 'var(--ft-font-heading)' }}
            className="text-sm font-bold text-[var(--ft-text)]"
          >
            {title}
          </h3>
          {subtitle && <p className="mt-0.5 text-xs text-[var(--ft-text-muted)]">{subtitle}</p>}
        </div>
        {legend && <div className="flex flex-wrap items-center gap-2 text-xs">{legend}</div>}
      </div>
      <div className="w-full min-w-0 overflow-hidden">{children}</div>
    </div>
  );
}
