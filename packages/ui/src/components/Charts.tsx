'use client';

import React, { useState } from 'react';
import { cn } from '../index';

export interface ChartPoint {
  label: string;
  value: number;
  secondaryValue?: number;
}

export interface AreaTrendChartProps {
  data: ChartPoint[];
  height?: number;
  primaryColor?: string;
  secondaryColor?: string;
  primaryLabel?: string;
  secondaryLabel?: string;
  className?: string;
}

export function AreaTrendChart({
  data,
  height = 200,
  primaryColor = 'var(--ft-accent)',
  secondaryColor = 'var(--ft-secondary)',
  primaryLabel = 'Primary',
  secondaryLabel = 'Secondary',
  className,
}: AreaTrendChartProps) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  if (data.length === 0) return null;

  const width = 520;
  const padX = 18;
  const padY = 18;
  const innerW = width - padX * 2;
  const innerH = height - padY * 2;

  const allValues = data.flatMap((d) =>
    d.secondaryValue !== undefined ? [d.value, d.secondaryValue] : [d.value],
  );
  const maxVal = Math.max(...allValues, 1);

  const getCoords = (values: number[]) =>
    values.map((v, i) => {
      const x = padX + (data.length === 1 ? innerW / 2 : (i / (data.length - 1)) * innerW);
      const y = padY + innerH - (v / maxVal) * innerH;
      return { x, y, v };
    });

  const primaryCoords = getCoords(data.map((d) => d.value));
  const primaryLine = primaryCoords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ');
  const primaryArea = `${padX},${padY + innerH} ${primaryLine} ${primaryCoords[primaryCoords.length - 1].x.toFixed(1)},${padY + innerH}`;

  const hasSecondary = data.some((d) => d.secondaryValue !== undefined);
  const secondaryCoords = hasSecondary ? getCoords(data.map((d) => d.secondaryValue ?? 0)) : [];
  const secondaryLine = secondaryCoords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ');

  const gradId = `ft-area-${primaryLabel.replace(/\W+/g, '')}`;

  return (
    <div className={cn('w-full', className)}>
      <div className="relative w-full">
        <svg viewBox={`0 0 ${width} ${height}`} className="h-auto w-full overflow-visible">
          <defs>
            <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={primaryColor} stopOpacity="0.32" />
              <stop offset="100%" stopColor={primaryColor} stopOpacity="0.02" />
            </linearGradient>
          </defs>

          {[0.25, 0.5, 0.75, 1].map((ratio) => {
            const y = padY + innerH * (1 - ratio);
            return (
              <line
                key={ratio}
                x1={padX}
                y1={y}
                x2={width - padX}
                y2={y}
                stroke="var(--ft-border-color)"
                strokeDasharray="4 4"
                strokeOpacity="0.65"
              />
            );
          })}

          <polygon points={primaryArea} fill={`url(#${gradId})`} />
          <polyline
            fill="none"
            stroke={primaryColor}
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            points={primaryLine}
            className="ft-animate-line"
          />

          {hasSecondary && (
            <polyline
              fill="none"
              stroke={secondaryColor}
              strokeWidth="2"
              strokeDasharray="5 4"
              strokeLinecap="round"
              strokeLinejoin="round"
              points={secondaryLine}
              className="ft-animate-line"
            />
          )}

          {primaryCoords.map((c, idx) => (
            <g
              key={data[idx].label}
              onMouseEnter={() => setHoverIdx(idx)}
              onMouseLeave={() => setHoverIdx(null)}
              className="cursor-pointer"
            >
              <circle
                cx={c.x}
                cy={c.y}
                r={hoverIdx === idx ? 5.5 : 3.5}
                fill="var(--ft-surface-elevated)"
                stroke={primaryColor}
                strokeWidth="2.2"
                className="transition-all duration-150"
              />
              <rect
                x={c.x - 16}
                y={padY}
                width={32}
                height={innerH}
                fill="transparent"
              />
            </g>
          ))}
        </svg>

        {hoverIdx !== null && data[hoverIdx] && (
          <div
            style={{
              background: 'var(--ft-surface-elevated)',
              boxShadow: 'var(--ft-card-shadow)',
            }}
            className="pointer-events-none absolute right-2 top-2 rounded-lg border border-[var(--ft-border-color)] px-2.5 py-1.5 text-[11px]"
          >
            <div className="font-bold text-[var(--ft-text)]">{data[hoverIdx].label}</div>
            <div className="flex items-center gap-1.5 text-[var(--ft-text-muted)]">
              <span className="h-2 w-2 rounded-full" style={{ background: primaryColor }} />
              {primaryLabel}: <strong className="text-[var(--ft-text)]">{data[hoverIdx].value}</strong>
            </div>
            {data[hoverIdx].secondaryValue !== undefined && (
              <div className="flex items-center gap-1.5 text-[var(--ft-text-muted)]">
                <span className="h-2 w-2 rounded-full" style={{ background: secondaryColor }} />
                {secondaryLabel}:{' '}
                <strong className="text-[var(--ft-text)]">{data[hoverIdx].secondaryValue}</strong>
              </div>
            )}
          </div>
        )}
      </div>

      <div className="mt-2 flex items-center justify-between px-2 text-[10px] font-medium text-[var(--ft-text-muted)]">
        {data.map((d) => (
          <span key={d.label} className="truncate">
            {d.label}
          </span>
        ))}
      </div>
    </div>
  );
}

export interface DonutSegment {
  label: string;
  value: number;
  color: string;
}

export interface DonutBreakdownChartProps {
  segments: DonutSegment[];
  centerLabel?: string;
  centerValue?: string | number;
  size?: number;
  className?: string;
}

export function DonutBreakdownChart({
  segments,
  centerLabel = 'Total',
  centerValue,
  size = 148,
  className,
}: DonutBreakdownChartProps) {
  const total = segments.reduce((acc, s) => acc + s.value, 0) || 1;
  const strokeWidth = 16;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;

  let offset = 0;

  return (
    <div className={cn('flex flex-col items-center gap-4 sm:flex-row sm:items-center', className)}>
      <div className="relative shrink-0" style={{ width: size, height: size }}>
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="var(--ft-border-color)"
            strokeOpacity="0.4"
            strokeWidth={strokeWidth}
          />
          {segments.map((seg) => {
            const dash = (seg.value / total) * circumference;
            const dashArray = `${dash} ${circumference - dash}`;
            const dashOffset = -offset;
            offset += dash;
            return (
              <circle
                key={seg.label}
                cx={size / 2}
                cy={size / 2}
                r={radius}
                fill="none"
                stroke={seg.color}
                strokeWidth={strokeWidth}
                strokeDasharray={dashArray}
                strokeDashoffset={dashOffset}
                strokeLinecap="round"
                className="transition-all duration-700 ease-out"
              />
            );
          })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--ft-text-muted)]">
            {centerLabel}
          </span>
          <span className="text-lg font-bold text-[var(--ft-text)]">
            {centerValue ?? total}
          </span>
        </div>
      </div>

      <div className="grid w-full flex-1 gap-2">
        {segments.map((seg) => {
          const pct = Math.round((seg.value / total) * 100);
          return (
            <div key={seg.label} className="flex items-center justify-between gap-2 text-xs">
              <div className="flex min-w-0 items-center gap-2">
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{ background: seg.color }}
                />
                <span className="truncate font-medium text-[var(--ft-text)]">{seg.label}</span>
              </div>
              <div className="shrink-0 font-mono text-[11px] text-[var(--ft-text-muted)]">
                <strong className="text-[var(--ft-text)]">{seg.value}</strong> ({pct}%)
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
