'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import {
  Building2,
  ChevronDown,
  ChevronRight,
  ChevronsDownUp,
  ChevronsUpDown,
  Search,
  Users,
} from 'lucide-react';
import { Avatar, Badge, Card, CardContent, Input, PageHeader } from '@dfbridge/ui';
import { AppShell } from '@/components/app-shell';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui-states';
import { useAuthUser } from '@/hooks/use-auth-user';
import { hrmsService } from '@/services/hrms.service';

type OrgEmployee = {
  id: number;
  employeeId: string | null;
  fullName: string;
  role: string;
  department: string | null;
  designation: string | null;
  reportingManagerId: number | null;
};

export default function OrganizationStructurePage() {
  const auth = useAuthUser();
  const user = auth.data?.user;
  const [query, setQuery] = useState('');
  const [collapsed, setCollapsed] = useState<Set<number>>(new Set());

  const treeQuery = useQuery({
    queryKey: ['hrms', 'org-tree'],
    queryFn: () => hrmsService.getOrgTree(),
    enabled: !!user,
  });

  const hierarchy = useMemo(() => {
    const employees = (treeQuery.data?.employees || []) as OrgEmployee[];
    const byManager = new Map<number | null, OrgEmployee[]>();
    for (const e of employees) {
      const mid = e.reportingManagerId ?? null;
      if (!byManager.has(mid)) byManager.set(mid, []);
      byManager.get(mid)!.push(e);
    }
    return { employees, byManager };
  }, [treeQuery.data]);

  const empById = useMemo(
    () => new Map(hierarchy.employees.map((e) => [e.id, e])),
    [hierarchy.employees],
  );

  // Search: keep nodes matching the query plus all of their ancestors.
  const visibleIds = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return null;
    const ids = new Set<number>();
    for (const e of hierarchy.employees) {
      const hay = `${e.fullName} ${e.designation ?? ''} ${e.department ?? ''} ${e.role}`.toLowerCase();
      if (!hay.includes(q)) continue;
      let cur: OrgEmployee | undefined = e;
      const guard = new Set<number>();
      while (cur && !guard.has(cur.id)) {
        guard.add(cur.id);
        ids.add(cur.id);
        cur = cur.reportingManagerId != null ? empById.get(cur.reportingManagerId) : undefined;
      }
    }
    return ids;
  }, [query, hierarchy.employees, empById]);

  const isVisible = (emp: OrgEmployee) =>
    visibleIds === null || visibleIds.has(emp.id);

  const toggleCollapse = (id: number) => {
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const expandAll = () => setCollapsed(new Set());
  const collapseAll = () => {
    const ids = new Set<number>();
    for (const e of hierarchy.employees) {
      if ((hierarchy.byManager.get(e.id) || []).length > 0) ids.add(e.id);
    }
    setCollapsed(ids);
  };

  if (auth.isLoading) return <LoadingState label="Loading organization structure..." />;
  if (!user) return null;

  const empIdSet = new Set(hierarchy.employees.map((e) => e.id));
  const roots = hierarchy.employees.filter(
    (e) => !e.reportingManagerId || !empIdSet.has(e.reportingManagerId),
  );

  const departments = treeQuery.data?.departments ?? [];
  const teams = treeQuery.data?.teams ?? [];
  const maxDeptCount = Math.max(1, ...departments.map((d) => d.employeeCount));
  const visibleCount = visibleIds ? visibleIds.size : hierarchy.employees.length;

  const renderNode = (
    emp: OrgEmployee,
    depth = 0,
    visited = new Set<number>(),
  ): React.ReactNode => {
    if (visited.has(emp.id) || depth > 8 || !isVisible(emp)) return null;
    const nextVisited = new Set(visited);
    nextVisited.add(emp.id);
    const reports = (hierarchy.byManager.get(emp.id) || []).filter(isVisible);
    const isCollapsed = collapsed.has(emp.id);
    const isMatch =
      visibleIds !== null &&
      `${emp.fullName} ${emp.designation ?? ''} ${emp.department ?? ''} ${emp.role}`
        .toLowerCase()
        .includes(query.trim().toLowerCase());

    return (
      <div key={emp.id}>
        <div className="relative">
          {/* Horizontal connector stub from parent rail */}
          {depth > 0 && (
            <span
              aria-hidden="true"
              className="absolute top-1/2 h-px w-5 -translate-y-1/2 bg-[var(--ft-border-color)]"
              style={{ left: '-1.25rem' }}
            />
          )}
          <div
          className={`group flex items-center gap-3 rounded-[var(--ft-radius)] border bg-[var(--ft-surface)] px-3.5 py-2.5 shadow-[var(--ft-card-shadow)] transition-all hover:-translate-y-0.5 hover:shadow-[var(--ft-card-shadow-hover)] ${
            isMatch
              ? 'border-[var(--ft-accent)] ring-2 ring-[var(--ft-accent)]/20'
              : 'border-[var(--ft-border-color)]'
          }`}
        >
          {reports.length > 0 ? (
            <button
              type="button"
              onClick={() => toggleCollapse(emp.id)}
              className="flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-md text-[var(--ft-text-muted)] transition-colors hover:bg-[var(--ft-primary-soft)] hover:text-[var(--ft-accent)]"
              aria-label={isCollapsed ? 'Expand reports' : 'Collapse reports'}
            >
              {isCollapsed ? (
                <ChevronRight className="h-4 w-4" />
              ) : (
                <ChevronDown className="h-4 w-4" />
              )}
            </button>
          ) : (
            <span className="w-6 shrink-0" />
          )}

          <Avatar name={emp.fullName} size={36} status="active" />

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <Link
                href={`/hr/employees/${emp.id}`}
                className="truncate text-sm font-bold text-[var(--ft-text)] transition-colors hover:text-[var(--ft-accent)]"
              >
                {emp.fullName}
              </Link>
              {emp.employeeId && (
                <span className="font-mono text-[10px] text-[var(--ft-text-muted)]">
                  {emp.employeeId}
                </span>
              )}
            </div>
            <div className="mt-0.5 truncate text-[11px] text-[var(--ft-text-muted)]">
              {emp.designation || emp.role}
              {emp.department ? ` · ${emp.department}` : ''}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {reports.length > 0 && !isCollapsed && (
              <Badge variant="accent" className="hidden sm:inline-flex">
                {reports.length} direct
              </Badge>
            )}
            {reports.length > 0 && isCollapsed && (
              <Badge variant="default" className="hidden sm:inline-flex">
                {reports.length} hidden
              </Badge>
            )}
          </div>
        </div>
        </div>

        {!isCollapsed && reports.length > 0 && (
          <div className="ml-6 mt-2 space-y-2 border-l-2 border-[var(--ft-border-color)]/70 pl-5">
            {reports.map((r) => renderNode(r, depth + 1, nextVisited))}
          </div>
        )}
      </div>
    );
  };

  return (
    <AppShell user={user}>
      <div className="space-y-6">
        <PageHeader
          title="Organization Structure"
          subtitle="Live reporting hierarchy, departments, and team structure"
          actions={
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={expandAll}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-[var(--ft-radius-sm)] border border-[var(--ft-border-color)] bg-[var(--ft-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--ft-text-muted)] shadow-[var(--ft-card-shadow)] transition-colors hover:text-[var(--ft-text)]"
              >
                <ChevronsUpDown className="h-3.5 w-3.5" /> Expand
              </button>
              <button
                type="button"
                onClick={collapseAll}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-[var(--ft-radius-sm)] border border-[var(--ft-border-color)] bg-[var(--ft-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--ft-text-muted)] shadow-[var(--ft-card-shadow)] transition-colors hover:text-[var(--ft-text)]"
              >
                <ChevronsDownUp className="h-3.5 w-3.5" /> Collapse
              </button>
            </div>
          }
        />

        {/* Stats + search strip */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <Card>
            <CardContent className="flex items-center gap-3 py-3.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-[var(--ft-radius-sm)] bg-[var(--ft-primary-soft)] text-[var(--ft-primary)]">
                <Users className="h-4 w-4" />
              </span>
              <div>
                <div className="text-lg font-bold leading-none text-[var(--ft-text)]">
                  {hierarchy.employees.length}
                </div>
                <div className="mt-1 text-[11px] font-medium text-[var(--ft-text-muted)]">
                  Employees in tree
                </div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="flex items-center gap-3 py-3.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-[var(--ft-radius-sm)] bg-[var(--ft-accent-soft)] text-[var(--ft-accent)]">
                <Building2 className="h-4 w-4" />
              </span>
              <div>
                <div className="text-lg font-bold leading-none text-[var(--ft-text)]">
                  {departments.length}
                </div>
                <div className="mt-1 text-[11px] font-medium text-[var(--ft-text-muted)]">
                  Departments
                </div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="flex items-center gap-3 py-3.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-[var(--ft-radius-sm)] bg-[var(--ft-secondary-soft)] text-[var(--ft-secondary)]">
                <Users className="h-4 w-4" />
              </span>
              <div>
                <div className="text-lg font-bold leading-none text-[var(--ft-text)]">
                  {teams.length}
                </div>
                <div className="mt-1 text-[11px] font-medium text-[var(--ft-text-muted)]">
                  Teams
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {treeQuery.isLoading ? (
          <LoadingState label="Building organization tree..." />
        ) : treeQuery.isError ? (
          <ErrorState message="Failed to load organization structure." />
        ) : (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            {/* Hierarchy */}
            <div className="min-w-0 space-y-3 lg:col-span-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--ft-text-muted)]">
                  Reporting Hierarchy
                  {visibleIds && (
                    <span className="ml-2 font-mono text-[var(--ft-accent)]">
                      {visibleCount} match{visibleCount === 1 ? '' : 'es'}
                    </span>
                  )}
                </h2>
                <div className="relative w-full sm:w-64">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--ft-text-muted)]" />
                  <Input
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Search name, role, department..."
                    className="pl-9"
                  />
                </div>
              </div>

              {roots.length === 0 ? (
                <EmptyState
                  title="No reporting structure"
                  description="Employees have no reporting managers assigned yet."
                />
              ) : visibleIds && visibleCount === 0 ? (
                <EmptyState title="No matches" description="Try a different search term." />
              ) : (
                <Card>
                  <CardContent className="space-y-2 p-4 sm:p-5">
                    {roots.map((r) => renderNode(r, 0))}
                  </CardContent>
                </Card>
              )}
            </div>

            {/* Sidebar: departments + teams */}
            <div className="space-y-4 self-start lg:sticky lg:top-4">
              <Card>
                <CardContent>
                  <h2 className="mb-4 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[var(--ft-text-muted)]">
                    <Building2 className="h-3.5 w-3.5 text-[var(--ft-accent)]" />
                    Departments ({departments.length})
                  </h2>
                  <div className="space-y-3">
                    {departments.map((d) => {
                      const pct = Math.max(4, Math.round((d.employeeCount / maxDeptCount) * 100));
                      return (
                        <div key={d.id} className="space-y-1.5">
                          <div className="flex items-center justify-between text-xs">
                            <span className="truncate font-semibold text-[var(--ft-text)]">
                              {d.name}
                            </span>
                            <span className="shrink-0 font-mono text-[11px] font-bold text-[var(--ft-text-muted)]">
                              {d.employeeCount}
                            </span>
                          </div>
                          <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--ft-input-bg)]">
                            <div
                              className="ft-bar-fill h-full rounded-full"
                              style={{
                                width: `${pct}%`,
                                background:
                                  'linear-gradient(90deg, var(--ft-accent), color-mix(in srgb, var(--ft-accent) 55%, transparent))',
                              }}
                            />
                          </div>
                        </div>
                      );
                    })}
                    {departments.length === 0 && (
                      <p className="text-xs text-[var(--ft-text-muted)]">No departments configured.</p>
                    )}
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardContent>
                  <h2 className="mb-4 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[var(--ft-text-muted)]">
                    <Users className="h-3.5 w-3.5 text-[var(--ft-secondary)]" />
                    Teams ({teams.length})
                  </h2>
                  <div className="space-y-2.5">
                    {teams.map((t) => (
                      <Link
                        key={t.id}
                        href="/hr/teams"
                        className="block rounded-[var(--ft-radius-sm)] border border-[var(--ft-border-color)]/70 bg-[var(--ft-input-bg)] px-3 py-2.5 transition-colors hover:border-[var(--ft-accent)]/50"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate text-xs font-bold text-[var(--ft-text)]">
                            {t.teamName}
                          </span>
                          <Badge variant="accent" className="shrink-0">
                            {t.memberCount}
                          </Badge>
                        </div>
                        <div className="mt-1 truncate text-[11px] text-[var(--ft-text-muted)]">
                          Manager: {t.managerName || '—'}
                          {t.departmentName ? ` · ${t.departmentName}` : ''}
                        </div>
                      </Link>
                    ))}
                    {teams.length === 0 && (
                      <p className="text-xs text-[var(--ft-text-muted)]">No teams configured.</p>
                    )}
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}
