'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Bell,
  Briefcase,
  Building2,
  CheckSquare,
  ChevronDown,
  ChevronRight,
  Database,
  DollarSign,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Menu,
  MessageSquare,
  Moon,
  Palette,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Settings,
  ShieldCheck,
  Sun,
  Target,
  TrendingUp,
  Truck,
  User as UserIcon,
  Users,
  X,
} from 'lucide-react';
import { getVisibleNavigationForUser, ROLE_LABELS, type NavMenuConfig } from '@dfbridge/permissions';
import type { AuthUser, CanonicalRole } from '@dfbridge/shared-types';
import { cn, Header, Sidebar } from '@dfbridge/ui';
import { apiFetch } from '@/lib/api-client';
import { useTheme } from './providers';

const ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  LayoutDashboard,
  Users,
  Briefcase,
  Building2,
  Megaphone,
  Target,
  ShieldCheck,
  TrendingUp,
  DollarSign,
  Database,
  CheckSquare,
  MessageSquare,
  Truck,
  Settings,
};

interface AppShellProps {
  user: AuthUser;
  children: React.ReactNode;
}

export function AppShell({ user, children }: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { theme, config, toggleTheme } = useTheme();

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({
    hr: true,
    sales: true,
    campaigns: true,
  });
  const [searchQuery, setSearchQuery] = useState('');
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const navMenus: NavMenuConfig[] = useMemo(
    () => getVisibleNavigationForUser(user.role, user.clientId, user.vendorId),
    [user.role, user.clientId, user.vendorId],
  );

  const breadcrumbs = useMemo(() => {
    const parts = (pathname || '/dashboard').split('/').filter(Boolean);
    return parts.map((seg, idx) => ({
      label: seg.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
      href: '/' + parts.slice(0, idx + 1).join('/'),
    }));
  }, [pathname]);

  const toggleGroup = (key: string) => {
    setExpandedGroups((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleLogout = async () => {
    try {
      await apiFetch('/auth/logout', { method: 'POST' });
    } finally {
      router.replace('/login');
    }
  };

  const roleLabel = ROLE_LABELS[user.role as CanonicalRole] || user.role;
  const isFloating = config.sidebarStyle === 'floating';
  const canOpenThemeStudio =
    process.env.NODE_ENV !== 'production' ||
    user.role === 'admin' ||
    user.permissions.includes('*') ||
    user.permissions.includes('settings.access');

  const initials = (user.fullName || user.username || 'U')
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');

  const sidebarContent = (
    <div className="flex h-full flex-col select-none text-[var(--ft-sidebar-text)]">
      {/* Brand / Logo Header */}
      <div className="flex h-[var(--ft-header-h)] shrink-0 items-center justify-between border-b border-[var(--ft-border-color)] px-3.5">
        <Link href="/dashboard" className="flex items-center gap-2.5 overflow-hidden">
          <div
            style={{ borderRadius: 'var(--ft-radius-sm)' }}
            className="flex h-9 w-9 shrink-0 items-center justify-center bg-[var(--ft-primary)] text-xs font-bold text-[var(--ft-on-primary)] shadow-[var(--ft-card-shadow)]"
          >
            DF
          </div>
          {!sidebarCollapsed && (
            <div className="truncate">
              <div
                style={{ fontFamily: 'var(--ft-font-heading)' }}
                className="text-sm font-bold tracking-tight text-[var(--ft-sidebar-text)]"
              >
                DemandFlow
              </div>
              <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--ft-accent)]">
                Bridge 2.0
              </div>
            </div>
          )}
        </Link>
        <button
          type="button"
          onClick={() => setSidebarCollapsed((c) => !c)}
          className="ft-nav-item hidden p-1.5 lg:inline-flex cursor-pointer"
          title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {sidebarCollapsed ? (
            <PanelLeftOpen className="h-4 w-4" />
          ) : (
            <PanelLeftClose className="h-4 w-4" />
          )}
        </button>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="ft-nav-item p-1.5 lg:hidden cursor-pointer"
          aria-label="Close navigation"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Independent Sidebar Scrollbar */}
      <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-1.5">
        {navMenus.map((menu) => {
          const Icon = ICON_MAP[menu.icon] || LayoutDashboard;
          const hasChildren = menu.items.length > 0;
          const isExpanded = !!expandedGroups[menu.key];
          const isActiveDirect = menu.href ? pathname === menu.href : false;

          if (!hasChildren && menu.href) {
            return (
              <Link
                key={menu.key}
                href={menu.href}
                onClick={() => setMobileOpen(false)}
                title={sidebarCollapsed ? menu.label : undefined}
                style={
                  isActiveDirect
                    ? {
                        borderRadius: 'var(--ft-radius-sm)',
                        background: 'var(--ft-primary-soft)',
                        boxShadow: 'var(--ft-inset-shadow)',
                        borderColor: 'var(--ft-border-color)',
                      }
                    : { borderRadius: 'var(--ft-radius-sm)' }
                }
                className={cn(
                  'ft-nav-item flex items-center gap-2.5 px-3 py-2 text-xs font-semibold',
                  sidebarCollapsed && 'justify-center px-2',
                  isActiveDirect && 'ft-nav-item-active text-[var(--ft-accent)]',
                )}
              >
                <Icon className="h-4 w-4 shrink-0" />
                {!sidebarCollapsed && <span className="truncate">{menu.label}</span>}
              </Link>
            );
          }

          const hasActiveChild = menu.items.some((item) => pathname === item.href);

          return (
            <div key={menu.key} className="space-y-1">
              <button
                type="button"
                onClick={() => {
                  if (sidebarCollapsed) setSidebarCollapsed(false);
                  toggleGroup(menu.key);
                }}
                title={sidebarCollapsed ? menu.label : undefined}
                className={cn(
                  'ft-nav-item flex w-full items-center justify-between px-3 py-2 text-xs font-semibold cursor-pointer',
                  sidebarCollapsed && 'justify-center px-2',
                  hasActiveChild && !isExpanded && 'ft-nav-item-active',
                )}
              >
                <span className="flex items-center gap-2.5 truncate">
                  <Icon className="h-4 w-4 shrink-0" />
                  {!sidebarCollapsed && <span className="truncate">{menu.label}</span>}
                </span>
                {!sidebarCollapsed &&
                  (isExpanded ? (
                    <ChevronDown className="h-3.5 w-3.5 shrink-0 opacity-75 transition-transform" />
                  ) : (
                    <ChevronRight className="h-3.5 w-3.5 shrink-0 opacity-75 transition-transform" />
                  ))}
              </button>

              {!sidebarCollapsed && isExpanded && (
                <div className="ml-3.5 space-y-1 border-l border-[var(--ft-border-color)] pl-2.5">
                  {(() => {
                    const hasGroups = menu.items.some((it) => Boolean(it.group));
                    if (!hasGroups) {
                      return menu.items.map((item) => {
                        const active = pathname === item.href;
                        return (
                          <Link
                            key={item.key}
                            href={item.href}
                            onClick={() => setMobileOpen(false)}
                            style={
                              active
                                ? {
                                    borderRadius: 'var(--ft-radius-sm)',
                                    background: 'var(--ft-primary-soft)',
                                    boxShadow: 'var(--ft-inset-shadow)',
                                    borderColor: 'var(--ft-border-color)',
                                  }
                                : { borderRadius: 'var(--ft-radius-sm)' }
                            }
                            className={cn(
                              'ft-nav-item block px-2.5 py-1.5 text-xs',
                              active ? 'ft-nav-item-active font-bold text-[var(--ft-accent)]' : 'font-medium',
                            )}
                          >
                            {item.label}
                          </Link>
                        );
                      });
                    }

                    const groups: Array<{ name: string; items: typeof menu.items }> = [];
                    for (const item of menu.items) {
                      const gName = item.group || 'General';
                      const existing = groups.find((g) => g.name === gName);
                      if (existing) existing.items.push(item);
                      else groups.push({ name: gName, items: [item] });
                    }

                    return groups.map((grp) => {
                      const subKey = `${menu.key}:${grp.name}`;
                      const hasActiveSub = grp.items.some((it) => pathname === it.href);
                      const isSubExpanded =
                        expandedGroups[subKey] !== undefined
                          ? Boolean(expandedGroups[subKey])
                          : hasActiveSub;

                      return (
                        <div key={subKey} className="space-y-1">
                          <button
                            type="button"
                            onClick={() => toggleGroup(subKey)}
                            className={cn(
                              'ft-nav-item flex w-full items-center justify-between px-2.5 py-1.5 text-[11px] font-semibold cursor-pointer',
                              hasActiveSub && !isSubExpanded
                                ? 'text-[var(--ft-accent)]'
                                : 'text-[var(--ft-text-muted)] hover:text-[var(--ft-sidebar-text)]',
                            )}
                          >
                            <span className="truncate">{grp.name}</span>
                            {isSubExpanded ? (
                              <ChevronDown className="h-3 w-3 shrink-0 opacity-75" />
                            ) : (
                              <ChevronRight className="h-3 w-3 shrink-0 opacity-75" />
                            )}
                          </button>
                          {isSubExpanded && (
                            <div className="ml-2 space-y-1 border-l border-[var(--ft-border-color)] pl-2">
                              {grp.items.map((item) => {
                                const active = pathname === item.href;
                                return (
                                  <Link
                                    key={item.key}
                                    href={item.href}
                                    onClick={() => setMobileOpen(false)}
                                    style={
                                      active
                                        ? {
                                            borderRadius: 'var(--ft-radius-sm)',
                                            background: 'var(--ft-primary-soft)',
                                            boxShadow: 'var(--ft-inset-shadow)',
                                            borderColor: 'var(--ft-border-color)',
                                          }
                                        : { borderRadius: 'var(--ft-radius-sm)' }
                                    }
                                    className={cn(
                                      'ft-nav-item block px-2.5 py-1.5 text-xs',
                                      active ? 'ft-nav-item-active font-bold text-[var(--ft-accent)]' : 'font-medium',
                                    )}
                                  >
                                    {item.label}
                                  </Link>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      );
                    });
                  })()}
                </div>
              )}
            </div>
          );
        })}
      </nav>

      {/* Sidebar Footer / User Profile */}
      <div className="shrink-0 border-t border-[var(--ft-border-color)] p-3">
        <div
          style={{
            background: 'var(--ft-input-bg)',
            borderRadius: 'var(--ft-radius-sm)',
            boxShadow: 'var(--ft-inset-shadow)',
          }}
          className={cn(
            'flex items-center gap-2.5 border border-[var(--ft-border-color)] p-2',
            sidebarCollapsed && 'justify-center p-1.5',
          )}
        >
          <div
            style={{ borderRadius: 'var(--ft-radius-sm)' }}
            className="flex h-8 w-8 shrink-0 items-center justify-center bg-[var(--ft-primary)] text-[11px] font-bold text-[var(--ft-on-primary)]"
          >
            {initials}
          </div>
          {!sidebarCollapsed && (
            <div className="min-w-0 flex-1">
              <div className="truncate text-xs font-bold text-[var(--ft-sidebar-text)]">
                {user.fullName}
              </div>
              <div className="truncate text-[10px] font-medium text-[var(--ft-accent)]">
                {roleLabel}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <div
      className={cn(
        'flex h-[100svh] w-full max-w-full overflow-hidden bg-[var(--ft-canvas)] text-[var(--ft-text)]',
        isFloating && 'gap-3 p-2.5 sm:gap-4 sm:p-4 lg:gap-5 lg:p-5',
      )}
    >
      {/* Desktop Left Floating (or Docked) Sidebar */}
      <Sidebar floating={isFloating} collapsed={sidebarCollapsed}>
        {sidebarContent}
      </Sidebar>

      {/* Mobile / Tablet Navigation Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            style={{
              background: 'var(--ft-sidebar-bg)',
              borderRadius: '0 var(--ft-radius) var(--ft-radius) 0',
              borderRight: '1px solid var(--ft-border-color)',
              boxShadow: 'var(--ft-card-shadow)',
              backdropFilter: 'var(--ft-backdrop)',
            }}
            className="h-full w-72 max-w-[85vw] overflow-hidden"
          >
            {sidebarContent}
          </div>
          <button
            type="button"
            className="flex-1 bg-black/45 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
            aria-label="Close navigation backdrop"
          />
        </div>
      )}

      {/* Right Column: Header + Independent Main Content Scrollbar */}
      <div className={cn('flex flex-1 flex-col min-w-0 max-w-full overflow-hidden', isFloating && 'gap-4')}>
        <Header floating={isFloating}>
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="ft-nav-item p-1.5 lg:hidden cursor-pointer"
              aria-label="Open navigation"
            >
              <Menu className="h-5 w-5" />
            </button>

            <span className="truncate text-xs font-bold text-[var(--ft-text)] sm:hidden">
              DemandFlow
            </span>

            {/* Breadcrumbs */}
            <nav aria-label="Breadcrumb" className="hidden sm:flex items-center gap-1.5 text-xs min-w-0">
              {breadcrumbs.map((bc, idx) => (
                <React.Fragment key={bc.href}>
                  {idx > 0 && <span className="text-[var(--ft-text-muted)]">/</span>}
                  <Link
                    href={bc.href}
                    className={cn(
                      'truncate hover:text-[var(--ft-accent)]',
                      idx === breadcrumbs.length - 1
                        ? 'font-bold text-[var(--ft-text)]'
                        : 'text-[var(--ft-text-muted)]',
                    )}
                  >
                    {bc.label}
                  </Link>
                </React.Fragment>
              ))}
            </nav>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            {/* Desktop Global Search */}
            <div className="relative hidden md:block">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-[var(--ft-text-muted)]" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Global search..."
                style={{
                  background: 'var(--ft-input-bg)',
                  borderRadius: 'var(--ft-radius-sm)',
                  boxShadow: 'var(--ft-inset-shadow)',
                }}
                className="h-8 w-44 lg:w-56 border border-[var(--ft-border-color)] pl-8 pr-3 text-xs text-[var(--ft-text)] placeholder:text-[var(--ft-text-muted)] outline-none focus:border-[var(--ft-accent)]"
              />
            </div>

            {/* Mobile Search Toggle */}
            <button
              type="button"
              onClick={() => setMobileSearchOpen((s) => !s)}
              style={{ borderRadius: 'var(--ft-radius-sm)' }}
              className="p-1.5 text-[var(--ft-text-muted)] hover:bg-[var(--ft-primary-soft)] hover:text-[var(--ft-text)] md:hidden cursor-pointer"
              aria-label="Toggle search"
            >
              <Search className="h-4 w-4" />
            </button>

            {canOpenThemeStudio && (
              <Link
                href="/design-system/theme-studio"
                style={{ borderRadius: 'var(--ft-radius-sm)' }}
                className={cn(
                  'inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold transition-colors',
                  pathname === '/design-system/theme-studio'
                    ? 'bg-[var(--ft-accent-soft)] text-[var(--ft-accent)]'
                    : 'text-[var(--ft-text-muted)] hover:bg-[var(--ft-primary-soft)] hover:text-[var(--ft-text)]',
                )}
                title="Theme Studio"
              >
                <Palette className="h-4 w-4" />
                <span className="hidden xl:inline">Theme Studio</span>
              </Link>
            )}

            {/* Theme Toggle */}
            <button
              type="button"
              onClick={toggleTheme}
              style={{ borderRadius: 'var(--ft-radius-sm)' }}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-[var(--ft-text-muted)] hover:bg-[var(--ft-primary-soft)] hover:text-[var(--ft-text)] cursor-pointer"
              title={`Switch to ${theme === 'dark' ? 'Light' : 'Dark'} mode`}
              aria-label="Toggle theme"
            >
              {theme === 'dark' ? (
                <Sun className="h-4 w-4 text-[var(--ft-secondary)]" />
              ) : (
                <Moon className="h-4 w-4 text-[var(--ft-primary)]" />
              )}
              <span className="hidden sm:inline capitalize">{theme}</span>
            </button>

            {/* Notifications Panel Trigger */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotifOpen((o) => !o);
                  setProfileOpen(false);
                }}
                style={{ borderRadius: 'var(--ft-radius-sm)' }}
                className="p-1.5 text-[var(--ft-text-muted)] hover:bg-[var(--ft-primary-soft)] hover:text-[var(--ft-text)] cursor-pointer"
                title="Notifications"
              >
                <Bell className="h-4 w-4" />
              </button>
              {notifOpen && (
                <div className="ft-surface absolute right-0 z-40 mt-2 w-72 p-3">
                  <div className="mb-2 flex items-center justify-between border-b border-[var(--ft-border-color)] pb-1.5">
                    <span className="text-xs font-bold">Notifications</span>
                    <span className="text-[11px] text-[var(--ft-text-muted)]">Real-time ready</span>
                  </div>
                  <p className="py-4 text-center text-xs text-[var(--ft-text-muted)]">
                    No unread notifications.
                  </p>
                </div>
              )}
            </div>

            {/* User Profile Menu */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setProfileOpen((o) => !o);
                  setNotifOpen(false);
                }}
                style={{ borderRadius: 'var(--ft-radius-sm)' }}
                className="flex items-center gap-2 border border-[var(--ft-border-color)] px-2.5 py-1.5 text-xs hover:bg-[var(--ft-primary-soft)] cursor-pointer"
              >
                <UserIcon className="h-3.5 w-3.5 text-[var(--ft-accent)]" />
                <span className="hidden sm:inline font-semibold">{user.fullName}</span>
                <ChevronDown className="h-3 w-3 text-[var(--ft-text-muted)]" />
              </button>
              {profileOpen && (
                <div className="ft-surface absolute right-0 z-40 mt-2 w-60 p-2">
                  <div className="border-b border-[var(--ft-border-color)] px-2 py-2">
                    <div className="text-xs font-bold">{user.fullName}</div>
                    <div className="text-[11px] text-[var(--ft-text-muted)]">{user.email}</div>
                    <div className="mt-1 inline-block rounded-full bg-[var(--ft-accent-soft)] px-2 py-0.5 text-[10px] font-semibold text-[var(--ft-accent)]">
                      {roleLabel}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="mt-1 flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-xs font-medium text-[var(--ft-danger)] hover:bg-[var(--ft-danger-soft)] cursor-pointer"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    Sign Out
                  </button>
                </div>
              )}
            </div>
          </div>
        </Header>

        {/* Expandable Mobile Search */}
        {mobileSearchOpen && (
          <div className="ft-card p-2 md:hidden">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-[var(--ft-text-muted)]" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Global search..."
                className="ft-input h-9 w-full pl-8"
              />
            </div>
          </div>
        )}

        {/* Independent Main Content Scrollbar */}
        <main className={cn('flex-1 min-w-0 max-w-full overflow-y-auto overflow-x-hidden', isFloating ? 'px-1 pb-3 sm:px-2' : 'p-4 sm:p-6')}>
          {children}
        </main>
      </div>
    </div>
  );
}
