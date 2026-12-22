'use client';

import React from 'react';
import { AlertTriangle, Inbox, Loader2 } from 'lucide-react';
import { Button, Card } from '@dfbridge/ui';

export function LoadingState({ label = 'Loading...' }: { label?: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-12 text-xs text-[var(--ft-text-muted)]">
      <Loader2 className="mb-2 h-5 w-5 animate-spin text-[var(--ft-accent)]" />
      <span>{label}</span>
    </div>
  );
}

export function EmptyState({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <Card className="flex flex-col items-center justify-center border border-dashed border-[var(--ft-border-color)] px-6 py-12 text-center">
      <Inbox className="mb-2.5 h-6 w-6 text-[var(--ft-text-muted)]" />
      <h2 className="text-sm font-bold text-[var(--ft-text)]">{title}</h2>
      <p className="mt-1 max-w-md text-xs text-[var(--ft-text-muted)]">{description}</p>
    </Card>
  );
}

export function ErrorState({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  return (
    <Card className="flex flex-col items-center justify-center border border-[var(--ft-danger)]/40 bg-[var(--ft-danger-soft)] px-6 py-10 text-center">
      <AlertTriangle className="mb-2 h-5 w-5 text-[var(--ft-danger)]" />
      <p className="text-xs font-semibold text-[var(--ft-danger)]">{message}</p>
      {onRetry && (
        <Button type="button" variant="outline" size="sm" onClick={onRetry} className="mt-3">
          Retry
        </Button>
      )}
    </Card>
  );
}
