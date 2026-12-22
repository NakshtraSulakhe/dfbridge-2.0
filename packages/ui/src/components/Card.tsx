import React from 'react';
import { cn } from '../index';

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  interactive?: boolean;
  inset?: boolean;
}

export function Card({ className, interactive, inset, style, children, ...props }: CardProps) {
  return (
    <div
      style={{
        borderRadius: 'var(--ft-radius)',
        background: 'var(--ft-surface)',
        border: inset ? '1px solid var(--ft-border-color)' : 'var(--ft-card-border)',
        boxShadow: inset ? 'var(--ft-inset-shadow)' : 'var(--ft-card-shadow)',
        backdropFilter: 'var(--ft-backdrop)',
        WebkitBackdropFilter: 'var(--ft-backdrop)',
        transitionDuration: 'var(--ft-anim-duration)',
        transitionTimingFunction: 'var(--ft-anim-ease)',
        ...style,
      }}
      className={cn(
        'min-w-0 max-w-full transition-all',
        interactive && 'hover:-translate-y-0.5 hover:shadow-[var(--ft-card-shadow-hover)]',
        className,
      )}
      {...props}
    >
      {children}
    </div>
  );
}

export function CardHeader({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn('flex items-start justify-between gap-3 px-[var(--ft-pad)] pt-[var(--ft-pad)]', className)}
      {...props}
    />
  );
}

export function CardTitle({ className, ...props }: React.HTMLAttributes<HTMLHeadingElement>) {
  return (
    <h3
      style={{ fontFamily: 'var(--ft-font-heading)', fontWeight: 'var(--ft-heading-weight)' }}
      className={cn('text-sm tracking-tight text-[var(--ft-text)]', className)}
      {...props}
    />
  );
}

export function CardDescription({ className, ...props }: React.HTMLAttributes<HTMLParagraphElement>) {
  return <p className={cn('mt-0.5 text-xs text-[var(--ft-text-muted)]', className)} {...props} />;
}

export function CardContent({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('min-w-0 p-[var(--ft-pad)]', className)} {...props} />;
}

export function CardFooter({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        'flex items-center justify-between gap-3 border-t border-[var(--ft-border-color)] px-[var(--ft-pad)] py-3',
        className,
      )}
      {...props}
    />
  );
}
