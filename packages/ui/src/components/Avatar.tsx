import React from 'react';
import { cn } from '../index';

export interface AvatarProps {
  name?: string | null;
  src?: string | null;
  size?: number;
  className?: string;
  status?: 'active' | 'inactive' | 'online' | 'offline';
}

const TONES = [
  { bg: 'var(--ft-accent-soft)', fg: 'var(--ft-accent)' },
  { bg: 'var(--ft-secondary-soft)', fg: 'var(--ft-secondary)' },
  { bg: 'var(--ft-primary-soft)', fg: 'var(--ft-primary)' },
  { bg: 'var(--ft-info-soft)', fg: 'var(--ft-info)' },
  { bg: 'var(--ft-success-soft)', fg: 'var(--ft-success)' },
];

function hashName(name: string): number {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) >>> 0;
  return h;
}

export function getInitials(name?: string | null): string {
  const parts = (name || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function Avatar({ name, src, size = 40, className, status }: AvatarProps) {
  const tone = TONES[hashName(name || '?') % TONES.length];
  const initials = getInitials(name);
  const fontSize = Math.max(10, Math.round(size * 0.36));

  return (
    <span className={cn('relative inline-flex shrink-0', className)}>
      <span
        className="flex items-center justify-center overflow-hidden rounded-full font-bold select-none"
        style={{
          width: size,
          height: size,
          fontSize,
          background: tone.bg,
          color: tone.fg,
          boxShadow: `inset 0 0 0 1px color-mix(in srgb, ${tone.fg} 18%, transparent)`,
        }}
      >
        {src ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={src} alt={name || 'Avatar'} className="h-full w-full object-cover" />
        ) : (
          initials
        )}
      </span>
      {status && (
        <span
          className={cn(
            'absolute rounded-full border-2 border-[var(--ft-surface)]',
            status === 'active' || status === 'online'
              ? 'bg-[var(--ft-success)]'
              : 'bg-[var(--ft-text-muted)]',
          )}
          style={{
            width: Math.max(8, Math.round(size * 0.26)),
            height: Math.max(8, Math.round(size * 0.26)),
            right: -1,
            bottom: -1,
          }}
        />
      )}
    </span>
  );
}
