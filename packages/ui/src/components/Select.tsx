'use client';

import React from 'react';
import * as SelectPrimitive from '@radix-ui/react-select';
import { Check, ChevronDown, ChevronUp } from 'lucide-react';
import { cn } from '../index';

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface SelectProps {
  label?: string;
  options?: SelectOption[];
  error?: string;
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  onChange?: (e: { target: { value: string } }) => void;
  placeholder?: string;
  disabled?: boolean;
  required?: boolean;
  className?: string;
  children?: React.ReactNode;
  id?: string;
  name?: string;
}

function nodeText(node: React.ReactNode): string {
  if (node === null || node === undefined || typeof node === 'boolean') return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(nodeText).join('');
  if (React.isValidElement(node)) {
    return nodeText((node.props as { children?: React.ReactNode }).children);
  }
  return '';
}

/**
 * Flattens legacy `<option value="..">Label</option>` children into SelectOption[]
 * so callers can keep the familiar options-as-children API while rendering the
 * Radix/shadcn Select underneath.
 */
function extractOptions(children: React.ReactNode): SelectOption[] {
  const opts: SelectOption[] = [];
  React.Children.forEach(children, (child) => {
    if (!React.isValidElement(child)) return;
    if (child.type === React.Fragment) {
      opts.push(...extractOptions((child.props as { children?: React.ReactNode }).children));
      return;
    }
    const props = child.props as {
      value?: string | number;
      disabled?: boolean;
      children?: React.ReactNode;
    };
    if (child.type === 'option' || (props.value !== undefined && props.children !== undefined)) {
      opts.push({
        value: String(props.value ?? ''),
        label: nodeText(props.children).trim() || String(props.value ?? ''),
        disabled: Boolean(props.disabled),
      });
    }
  });
  return opts;
}

/**
 * Shadcn-style Radix Select with backward-compatible `options`, `<option>`
 * children, and `onChange` support.
 */
export function Select({
  className,
  label,
  options,
  error,
  value,
  defaultValue,
  onValueChange,
  onChange,
  placeholder = 'Select an option...',
  disabled,
  children,
}: SelectProps) {
  const handleValueChange = (nextValue: string) => {
    onValueChange?.(nextValue);
    onChange?.({ target: { value: nextValue } });
  };

  const resolvedOptions = options ?? (children ? extractOptions(children) : undefined);

  // Radix Select does not allow empty string "" as a SelectItem value.
  // Map "" to a sentinel internally if needed.
  const EMPTY_SENTINEL = '__ft_empty__';
  const normalizedOptions = resolvedOptions?.map((opt) => ({
    ...opt,
    _value: opt.value === '' ? EMPTY_SENTINEL : opt.value,
  }));

  const normalizedValue =
    value === undefined ? undefined : value === '' ? EMPTY_SENTINEL : value;
  const normalizedDefault =
    defaultValue === undefined ? undefined : defaultValue === '' ? EMPTY_SENTINEL : defaultValue;

  return (
    <div className="w-full min-w-0">
      {label && (
        <label className="mb-1.5 block text-xs font-semibold text-[var(--ft-text)]">{label}</label>
      )}
      <SelectPrimitive.Root
        value={normalizedValue}
        defaultValue={normalizedDefault}
        onValueChange={(val) => handleValueChange(val === EMPTY_SENTINEL ? '' : val)}
        disabled={disabled}
      >
        <SelectPrimitive.Trigger
          style={{
            background: 'var(--ft-input-bg)',
            borderRadius: 'var(--ft-radius-sm)',
          }}
          className={cn(
            'flex h-10 w-full min-w-0 items-center justify-between gap-2 border border-[var(--ft-border-color)] px-3.5 py-1.5 text-sm font-medium text-[var(--ft-text)] shadow-xs transition-all outline-none',
            'hover:border-[var(--ft-accent)]/60 focus-visible:border-[var(--ft-accent)] focus-visible:ring-2 focus-visible:ring-[var(--ft-accent)]/30',
            'disabled:cursor-not-allowed disabled:opacity-50 data-[placeholder]:text-[var(--ft-text-muted)]',
            error && 'border-[var(--ft-danger)] focus-visible:ring-[var(--ft-danger)]/30',
            className,
          )}
        >
          <SelectPrimitive.Value placeholder={placeholder} />
          <SelectPrimitive.Icon asChild>
            <ChevronDown className="h-4 w-4 shrink-0 text-[var(--ft-text-muted)] opacity-75 transition-transform duration-200" />
          </SelectPrimitive.Icon>
        </SelectPrimitive.Trigger>

        <SelectPrimitive.Portal>
          <SelectPrimitive.Content
            position="popper"
            sideOffset={6}
            align="start"
            style={{
              background: 'var(--ft-surface-elevated)',
              borderRadius: 'calc(var(--ft-radius-sm) + 2px)',
              boxShadow: '0 12px 40px -8px rgba(15, 23, 42, 0.25), 0 4px 12px -4px rgba(15, 23, 42, 0.12)',
            }}
            className={cn(
              'z-50 max-h-72 min-w-[var(--radix-select-trigger-width)] overflow-hidden border border-[var(--ft-border-color)] text-[var(--ft-text)] backdrop-blur-md',
              'data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95',
            )}
          >
            <SelectPrimitive.ScrollUpButton className="flex cursor-default items-center justify-center py-1 text-[var(--ft-text-muted)]">
              <ChevronUp className="h-3.5 w-3.5" />
            </SelectPrimitive.ScrollUpButton>
            <SelectPrimitive.Viewport className="p-1">
              {normalizedOptions
                ? normalizedOptions.map((opt) => (
                    <SelectPrimitive.Item
                      key={opt._value}
                      value={opt._value}
                      disabled={opt.disabled}
                      className={cn(
                        'relative flex w-full cursor-pointer select-none items-center rounded-md py-1.5 pl-7 pr-2.5 text-xs outline-none transition-colors',
                        'focus:bg-[var(--ft-accent-soft)] focus:text-[var(--ft-accent)]',
                        'data-[state=checked]:font-semibold data-[state=checked]:text-[var(--ft-accent)]',
                        'data-[disabled]:pointer-events-none data-[disabled]:opacity-40',
                      )}
                    >
                      <span className="absolute left-2 flex h-3.5 w-3.5 items-center justify-center">
                        <SelectPrimitive.ItemIndicator>
                          <Check className="h-3.5 w-3.5 text-[var(--ft-accent)]" />
                        </SelectPrimitive.ItemIndicator>
                      </span>
                      <SelectPrimitive.ItemText>{opt.label}</SelectPrimitive.ItemText>
                    </SelectPrimitive.Item>
                  ))
                : children}
            </SelectPrimitive.Viewport>
            <SelectPrimitive.ScrollDownButton className="flex cursor-default items-center justify-center py-1 text-[var(--ft-text-muted)]">
              <ChevronDown className="h-3.5 w-3.5" />
            </SelectPrimitive.ScrollDownButton>
          </SelectPrimitive.Content>
        </SelectPrimitive.Portal>
      </SelectPrimitive.Root>
      {error && <p className="mt-1 text-[11px] text-[var(--ft-danger)]">{error}</p>}
    </div>
  );
}
