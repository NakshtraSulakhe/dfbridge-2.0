'use client';

import React, { useEffect, useState } from 'react';
import { cn } from '../index';
import { Badge, type BadgeVariant } from './Badge';
import { Card, CardContent } from './Card';

export interface StatCardProps {
  label: string;
  value: string | number;
  subtext?: string;
  trend?: string;
  trendVariant?: BadgeVariant;
  icon?: React.ReactNode;
  accentColor?: 'primary' | 'secondary' | 'accent';
  sparkline?: number[];
  progress?: number;
  className?: string;
}

function useCountUp(target: number, duration = 900): number {
  const [display, setDisplay] = useState(0);
  useEffect(() => {
    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      setDisplay(target * eased);
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, duration]);
  return display;
}

function MiniSparkline({ data, stroke }: { data: number[]; stroke: string }) {
  if (data.length < 2) return null;
  const min = Math.min(...data);
  const max = Math.max(...data);
  const range = max - min || 1;
  const width = 84;
  const height = 28;
  const points = data
    .map((val, idx) => {
      const x = (idx / (data.length - 1)) * width;
      const y = height - ((val - min) / range) * (height - 4) - 2;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} className="overflow-visible">
      <polyline
        fill="none"
        stroke={stroke}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={points}
        className="ft-animate-line"
      />
    </svg>
  );
}

export function StatCard({
  label,
  value,
  subtext,
  trend,
  trendVariant = 'accent',
  icon,
  accentColor = 'accent',
  sparkline,
  progress,
  className,
}: StatCardProps) {
  const isNumeric = typeof value === 'number';
  const animated = useCountUp(isNumeric ? value : 0);
  const displayValue = isNumeric
    ? Math.abs(animated - value) < 0.5
      ? value.toLocaleString()
      : Math.round(animated).toLocaleString()
    : value;

  const iconBg =
    accentColor === 'secondary'
      ? 'bg-[var(--ft-secondary-soft)] text-[var(--ft-secondary)] shadow-[0_0_16px_var(--ft-secondary-soft)]'
      : accentColor === 'primary'
        ? 'bg-[var(--ft-primary-soft)] text-[var(--ft-text)] shadow-[0_0_16px_var(--ft-primary-soft)]'
        : 'bg-[var(--ft-accent-soft)] text-[var(--ft-accent)] shadow-[0_0_16px_var(--ft-accent-soft)]';

  const strokeColor =
    accentColor === 'secondary'
      ? 'var(--ft-secondary)'
      : accentColor === 'primary'
        ? 'var(--ft-primary)'
        : 'var(--ft-accent)';

  return (
    <Card interactive className={cn('ft-kpi-card', className)}>
      <CardContent className="flex flex-col gap-2.5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ft-text-muted)]">
              {label}
            </div>
            <div
              style={{ fontFamily: 'var(--ft-font-heading)' }}
              className="mt-1.5 text-2xl font-bold tracking-tight text-[var(--ft-text)]"
            >
              {displayValue}
            </div>
          </div>
          {icon && (
            <div
              style={{ borderRadius: 'var(--ft-radius-sm)' }}
              className={cn(
                'flex h-10 w-10 shrink-0 items-center justify-center transition-transform duration-300 group-hover:scale-105',
                iconBg,
              )}
            >
              {icon}
            </div>
          )}
        </div>

        <div className="flex items-end justify-between gap-2">
          <div className="flex min-w-0 flex-wrap items-center gap-1.5">
            {trend && <Badge variant={trendVariant}>{trend}</Badge>}
            {subtext && <span className="truncate text-xs text-[var(--ft-text-muted)]">{subtext}</span>}
          </div>
          {sparkline && sparkline.length > 1 && (
            <div className="shrink-0 opacity-90">
              <MiniSparkline data={sparkline} stroke={strokeColor} />
            </div>
          )}
        </div>

        {typeof progress === 'number' && (
          <div className="mt-0.5 h-1.5 w-full overflow-hidden rounded-full bg-[var(--ft-border-color)]/60">
            <div
              className="ft-bar-fill h-full rounded-full"
              style={{
                width: `${Math.max(0, Math.min(100, progress))}%`,
                background: strokeColor,
              }}
            />
          </div>
        )}
      </CardContent>
    </Card>
  );
}
