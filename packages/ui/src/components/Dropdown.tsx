'use client';

import React from 'react';
import * as DropdownMenuPrimitive from '@radix-ui/react-dropdown-menu';
import { cn } from '../index';

export interface DropdownItem {
  id: string;
  label: string;
  icon?: React.ReactNode;
  danger?: boolean;
  disabled?: boolean;
  onSelect: () => void;
}

export interface DropdownProps {
  trigger: React.ReactNode;
  items: DropdownItem[];
  align?: 'left' | 'right';
  className?: string;
}

/**
 * Shadcn-style dropdown menu built on Radix DropdownMenu primitives.
 */
export function Dropdown({ trigger, items, align = 'right', className }: DropdownProps) {
  return (
    <DropdownMenuPrimitive.Root>
      <DropdownMenuPrimitive.Trigger asChild>
        <span className={cn('inline-flex cursor-pointer items-center', className)}>
          {trigger}
        </span>
      </DropdownMenuPrimitive.Trigger>
      <DropdownMenuPrimitive.Portal>
        <DropdownMenuPrimitive.Content
          align={align === 'right' ? 'end' : 'start'}
          sideOffset={6}
          style={{
            background: 'var(--ft-surface-elevated)',
            borderRadius: 'calc(var(--ft-radius-sm) + 2px)',
            boxShadow:
              '0 12px 40px -8px rgba(15, 23, 42, 0.28), 0 4px 12px -4px rgba(15, 23, 42, 0.12)',
          }}
          className={cn(
            'z-50 min-w-44 overflow-hidden border border-[var(--ft-border-color)] p-1.5 text-[var(--ft-text)] backdrop-blur-md',
            'data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95',
          )}
        >
          {items.map((item) => (
            <DropdownMenuPrimitive.Item
              key={item.id}
              disabled={item.disabled}
              onSelect={() => item.onSelect()}
              className={cn(
                'flex w-full cursor-pointer select-none items-center gap-2 rounded-[var(--ft-radius-sm)] px-2.5 py-2 text-left text-xs font-medium outline-none transition-colors',
                'data-[highlighted]:bg-[var(--ft-primary-soft)]',
                'data-[disabled]:pointer-events-none data-[disabled]:opacity-50',
                item.danger
                  ? 'text-[var(--ft-danger)] data-[highlighted]:bg-[var(--ft-danger-soft)]'
                  : 'text-[var(--ft-text)]',
              )}
            >
              {item.icon}
              <span>{item.label}</span>
            </DropdownMenuPrimitive.Item>
          ))}
        </DropdownMenuPrimitive.Content>
      </DropdownMenuPrimitive.Portal>
    </DropdownMenuPrimitive.Root>
  );
}

export function DropdownButtonLabel({ label }: { label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span>{label}</span>
      <svg
        xmlns="http://www.w3.org/2000/svg"
        width="14"
        height="14"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="opacity-70"
        aria-hidden="true"
      >
        <path d="m6 9 6 6 6-6" />
      </svg>
    </span>
  );
}
