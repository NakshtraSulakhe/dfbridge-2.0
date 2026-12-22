import React from 'react';
import { cn } from '../index';

export interface SidebarContainerProps {
  floating?: boolean;
  collapsed?: boolean;
  children: React.ReactNode;
  className?: string;
}

export function Sidebar({
  floating = true,
  collapsed = false,
  children,
  className,
}: SidebarContainerProps) {
  return (
    <aside
      style={{
        background: 'var(--ft-sidebar-bg)',
        color: 'var(--ft-sidebar-text)',
        borderRadius: floating ? 'var(--ft-radius)' : '0px',
        border: floating ? 'var(--ft-card-border)' : 'none',
        boxShadow: floating ? 'var(--ft-card-shadow)' : 'none',
        backdropFilter: 'var(--ft-backdrop)',
        transitionDuration: 'var(--ft-anim-duration)',
        transitionTimingFunction: 'var(--ft-anim-ease)',
      }}
      className={cn(
        'hidden h-full shrink-0 flex-col overflow-hidden transition-all lg:flex',
        !floating && 'border-r border-[var(--ft-border-color)]',
        collapsed ? 'w-[72px]' : 'w-64',
        className,
      )}
    >
      {children}
    </aside>
  );
}

export interface HeaderContainerProps {
  floating?: boolean;
  children: React.ReactNode;
  className?: string;
}

export function Header({ floating = true, children, className }: HeaderContainerProps) {
  return (
    <header
      style={{
        height: 'var(--ft-header-h)',
        background: 'var(--ft-surface)',
        borderRadius: floating ? 'var(--ft-radius)' : '0px',
        border: floating ? 'var(--ft-card-border)' : 'none',
        boxShadow: floating ? 'var(--ft-card-shadow)' : 'none',
        backdropFilter: 'var(--ft-backdrop)',
      }}
      className={cn(
        'flex w-full max-w-full min-w-0 shrink-0 items-center justify-between gap-2 px-3 sm:gap-3 sm:px-4',
        !floating && 'border-b border-[var(--ft-border-color)]',
        className,
      )}
    >
      {children}
    </header>
  );
}
