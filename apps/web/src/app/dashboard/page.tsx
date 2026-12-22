'use client';

import React, { useEffect, useMemo } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import {
  Activity,
  ArrowRight,
  ArrowUpRight,
  Building2,
  CheckCircle2,
  Clock,
  Filter,
  Layers,
  LayoutDashboard,
  Megaphone,
  ShieldCheck,
  Target,
  TrendingUp,
  UserCheck,
  Users,
} from 'lucide-react';
import type { AuthUser } from '@dfbridge/shared-types';
import {
  Avatar,
  Badge,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  DonutBreakdownChart,
  PageHeader,
  StatCard,
  StatusBadge,
} from '@dfbridge/ui';
import { AppShell } from '@/components/app-shell';
import { EmptyState, LoadingState } from '@/components/ui-states';
import { apiFetch, ApiError } from '@/lib/api-client';
import { hrmsService } from '@/services/hrms.service';

interface CampaignsDashboard {
  counts: Record<string, number>;
  totalTargetLeads: number;
  leadStats: {
    totalLeads: number;
    qualifiedLeads: number;
    disqualifiedLeads: number;
    deliveredLeads: number;
  };
  recentCampaigns: Array<{
    id: number;
    name: string;
    code: string | null;
    status: string;
    campaignType: string | null;
    totalLeads: number | null;
    clientCode: string | null;
    clientName: string | null;
  }>;
}

interface SalesDashboard {
  pipeline: Array<{ status: string; count: number; totalValue: number }>;
  overdueCount: number;
  dueTodayCount: number;
  recentProspects: Array<{
    id: number;
    companyName: string;
    status: string;
    priority: string | null;
    nextFollowUpAt: string | null;
    updatedAt: string;
  }>;
}

const PIPELINE_COLORS = [
  'var(--ft-info)',
  'var(--ft-accent)',
  'var(--ft-secondary)',
  'var(--ft-warning)',
  'var(--ft-success)',
  'var(--ft-danger)',
];

const STATUS_BAR_COLORS: Record<string, string> = {
  Draft: 'var(--ft-text-muted)',
  Active: 'var(--ft-accent)',
  Live: 'var(--ft-success)',
  Pause: 'var(--ft-warning)',
  Complete: 'var(--ft-primary)',
};

function hasPerm(user: AuthUser, prefixes: string[]) {
  if (user.permissions.includes('*')) return true;
  return user.permissions.some((p) => prefixes.some((pre) => p.startsWith(pre)));
}

function fmtNum(n: number) {
  return n.toLocaleString();
}

export default function DashboardPage() {
  const router = useRouter();

  const meQuery = useQuery({
    queryKey: ['auth', 'me'],
    queryFn: () => apiFetch<{ user: AuthUser }>('/auth/me'),
  });

  const user = meQuery.data?.user;

  const canCampaigns = user ? hasPerm(user, ['campaigns']) : false;
  const canSales = user ? hasPerm(user, ['sales']) : false;
  const canHr = user ? hasPerm(user, ['hr.', 'users.internal', 'admin.']) : false;

  const healthQuery = useQuery({
    queryKey: ['health', 'liveness'],
    queryFn: () => apiFetch<{ status: string; version: string; uptimeSec: number }>('/health'),
    enabled: !!user,
  });

  const campaignsQuery = useQuery({
    queryKey: ['campaigns', 'dashboard'],
    queryFn: () => apiFetch<CampaignsDashboard>('/campaigns/dashboard'),
    enabled: !!user && canCampaigns,
    retry: false,
  });

  const salesQuery = useQuery({
    queryKey: ['sales', 'dashboard'],
    queryFn: () => apiFetch<SalesDashboard>('/sales/dashboard'),
    enabled: !!user && canSales,
    retry: false,
  });

  const orgQuery = useQuery({
    queryKey: ['hrms', 'org-tree'],
    queryFn: () => hrmsService.getOrgTree(),
    enabled: !!user && canHr,
    retry: false,
  });

  const headcountQuery = useQuery({
    queryKey: ['hrms', 'employees', 'count'],
    queryFn: () => hrmsService.listEmployees({ page: 1, perPage: 1, status: 'active' }),
    enabled: !!user && canHr,
    retry: false,
  });

  useEffect(() => {
    if (meQuery.error instanceof ApiError && meQuery.error.status === 401) {
      router.replace('/login');
    }
  }, [meQuery.error, router]);

  const deptSegments = useMemo(() => {
    const employees = orgQuery.data?.employees ?? [];
    const counts = new Map<string, number>();
    for (const e of employees) {
      const name = (e.department || 'Unassigned').trim() || 'Unassigned';
      counts.set(name, (counts.get(name) || 0) + 1);
    }
    const sorted = [...counts.entries()].sort((a, b) => b[1] - a[1]);
    const top = sorted.slice(0, 5);
    const rest = sorted.slice(5).reduce((acc, [, v]) => acc + v, 0);
    const segments = top.map(([label, value], i) => ({
      label,
      value,
      color: PIPELINE_COLORS[i % PIPELINE_COLORS.length],
    }));
    if (rest > 0) {
      segments.push({ label: 'Other', value: rest, color: 'var(--ft-text-muted)' });
    }
    return segments;
  }, [orgQuery.data]);

  if (meQuery.isLoading) {
    return (
      <div className="flex min-h-[100svh] items-center justify-center bg-[var(--ft-canvas)]">
        <LoadingState label="Verifying session..." />
      </div>
    );
  }

  if (!user) return null;

  const camp = campaignsQuery.data;
  const leadStats = camp?.leadStats;
  const counts = camp?.counts ?? {};
  const sales = salesQuery.data;
  const pipelineTotal = sales?.pipeline.reduce((a, p) => a + p.count, 0) ?? 0;
  const employeesTotal = headcountQuery.data?.meta.total ?? orgQuery.data?.employees.length ?? 0;
  const activeCampaigns = (counts.Active ?? 0) + (counts.Live ?? 0);
  const today = new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });

  const initials = (user.fullName || user.username || 'U')
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');

  return (
    <AppShell user={user}>
      <div className="space-y-6">
        {/* Welcome banner */}
        <div className="ft-animate-fade-up relative overflow-hidden rounded-[var(--ft-radius)] border border-[var(--ft-border-color)] bg-[var(--ft-surface)] p-5 shadow-[var(--ft-card-shadow)] sm:p-6">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full opacity-25 blur-3xl"
            style={{ background: 'var(--ft-accent-soft)' }}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-20 right-32 h-48 w-48 rounded-full opacity-20 blur-3xl"
            style={{ background: 'var(--ft-secondary-soft)' }}
          />
          <div className="relative flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <Avatar name={user.fullName} src={null} size={52} status="online" />
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h1
                    style={{ fontFamily: 'var(--ft-font-heading)' }}
                    className="text-lg font-bold tracking-tight text-[var(--ft-text)] sm:text-xl"
                  >
                    Welcome back, {user.fullName?.split(' ')[0] || user.username}
                  </h1>
                  <Badge variant="accent">{today}</Badge>
                </div>
                <p className="mt-1 text-xs text-[var(--ft-text-muted)]">
                  Here&apos;s what&apos;s happening across your workspace today.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 text-xs text-[var(--ft-text-muted)]">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[var(--ft-success)] opacity-60" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-[var(--ft-success)]" />
              </span>
              {healthQuery.data ? `API v${healthQuery.data.version} · Online` : 'Connecting…'}
            </div>
          </div>
        </div>

        {/* KPI row */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-6">
          <div className="ft-animate-fade-up ft-stagger-1">
            <StatCard
              label="Total Leads"
              value={leadStats ? fmtNum(leadStats.totalLeads) : '—'}
              subtext={camp ? `Target ${fmtNum(camp.totalTargetLeads)}` : undefined}
              accentColor="primary"
              icon={<Filter className="h-5 w-5" />}
              progress={
                camp && camp.totalTargetLeads > 0
                  ? Math.min(100, Math.round((leadStats!.totalLeads / camp.totalTargetLeads) * 100))
                  : undefined
              }
            />
          </div>
          <div className="ft-animate-fade-up ft-stagger-2">
            <StatCard
              label="Qualified"
              value={leadStats ? fmtNum(leadStats.qualifiedLeads) : '—'}
              subtext={
                leadStats && leadStats.totalLeads > 0
                  ? `${Math.round((leadStats.qualifiedLeads / leadStats.totalLeads) * 100)}% of leads`
                  : undefined
              }
              accentColor="accent"
              icon={<CheckCircle2 className="h-5 w-5" />}
            />
          </div>
          <div className="ft-animate-fade-up ft-stagger-3">
            <StatCard
              label="Delivered"
              value={leadStats ? fmtNum(leadStats.deliveredLeads) : '—'}
              subtext="Client delivery status"
              accentColor="secondary"
              icon={<TrendingUp className="h-5 w-5" />}
            />
          </div>
          <div className="ft-animate-fade-up ft-stagger-2">
            <StatCard
              label="Active Campaigns"
              value={canCampaigns && camp ? activeCampaigns : '—'}
              subtext={camp ? `${counts.All ?? 0} total campaigns` : undefined}
              accentColor="accent"
              icon={<Megaphone className="h-5 w-5" />}
            />
          </div>
          <div className="ft-animate-fade-up ft-stagger-3">
            <StatCard
              label="Employees"
              value={canHr ? employeesTotal : '—'}
              subtext="Active workforce"
              accentColor="primary"
              icon={<Users className="h-5 w-5" />}
            />
          </div>
          <div className="ft-animate-fade-up ft-stagger-4">
            <StatCard
              label="Pipeline Value"
              value={canSales && sales ? fmtNum(sales.pipeline.reduce((a, p) => a + p.count, 0)) : '—'}
              subtext={canSales && sales ? `${sales.overdueCount} overdue follow-ups` : 'Open prospects'}
              accentColor="secondary"
              icon={<Target className="h-5 w-5" />}
            />
          </div>
        </div>

        {/* Analytics grid */}
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
          {/* Lead funnel */}
          <Card className="ft-animate-fade-up ft-stagger-2 xl:col-span-1">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Layers className="h-4 w-4 text-[var(--ft-accent)]" />
                Lead Funnel
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {leadStats ? (
                <LeadFunnel stats={leadStats} target={camp?.totalTargetLeads ?? 0} />
              ) : (
                <EmptyState title="No lead data" description="Campaign lead metrics are unavailable." />
              )}
            </CardContent>
          </Card>

          {/* Campaign status mix */}
          <Card className="ft-animate-fade-up ft-stagger-3 xl:col-span-1">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Megaphone className="h-4 w-4 text-[var(--ft-secondary)]" />
                Campaign Status Mix
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3.5">
              {camp ? (
                (['Live', 'Active', 'Draft', 'Pause', 'Complete'] as const)
                  .filter((s) => (counts[s] ?? 0) > 0)
                  .map((s, i) => (
                    <StatusBar
                      key={s}
                      label={s}
                      value={counts[s] ?? 0}
                      max={Math.max(...Object.values(counts), 1)}
                      color={STATUS_BAR_COLORS[s] ?? PIPELINE_COLORS[i % PIPELINE_COLORS.length]}
                    />
                  ))
              ) : (
                <EmptyState title="No campaign data" description="Campaign counts are unavailable." />
              )}
              {camp && Object.values(counts).every((v) => !v) && (
                <EmptyState title="No campaigns yet" description="Create a campaign to see status analytics." />
              )}
            </CardContent>
          </Card>

          {/* Workforce distribution */}
          <Card className="ft-animate-fade-up ft-stagger-4 xl:col-span-1">
            <CardHeader>
              <CardTitle className="flex items-center justify-between gap-2 text-base">
                <span className="flex items-center gap-2">
                  <Building2 className="h-4 w-4 text-[var(--ft-primary)]" />
                  Workforce by Department
                </span>
                {canHr && <Badge variant="info">{employeesTotal} total</Badge>}
              </CardTitle>
            </CardHeader>
            <CardContent>
              {deptSegments.length > 0 ? (
                <DonutBreakdownChart
                  segments={deptSegments}
                  centerLabel="Employees"
                  centerValue={employeesTotal}
                  size={132}
                />
              ) : (
                <EmptyState title="No workforce data" description="Department distribution is unavailable." />
              )}
            </CardContent>
          </Card>
        </div>

        {/* Bottom grid: sales pipeline + recent activity */}
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
          {/* Sales pipeline */}
          <Card className="ft-animate-fade-up ft-stagger-3 xl:col-span-1">
            <CardHeader>
              <CardTitle className="flex items-center justify-between gap-2 text-base">
                <span className="flex items-center gap-2">
                  <Target className="h-4 w-4 text-[var(--ft-info)]" />
                  Sales Pipeline
                </span>
                {sales && <Badge variant="info">{pipelineTotal} open</Badge>}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {canSales ? (
                sales && sales.pipeline.length > 0 ? (
                  <>
                    <DonutBreakdownChart
                      segments={sales.pipeline.slice(0, 6).map((p, i) => ({
                        label: p.status,
                        value: p.count,
                        color: PIPELINE_COLORS[i % PIPELINE_COLORS.length],
                      }))}
                      centerLabel="Prospects"
                      centerValue={pipelineTotal}
                      size={120}
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <div className="rounded-[var(--ft-radius-sm)] bg-[var(--ft-warning-soft)] px-3 py-2">
                        <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--ft-warning)]">
                          <Clock className="h-3.5 w-3.5" /> Overdue
                        </div>
                        <div className="mt-0.5 text-lg font-bold text-[var(--ft-text)]">
                          {sales.overdueCount}
                        </div>
                      </div>
                      <div className="rounded-[var(--ft-radius-sm)] bg-[var(--ft-info-soft)] px-3 py-2">
                        <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--ft-info)]">
                          <Activity className="h-3.5 w-3.5" /> Due Today
                        </div>
                        <div className="mt-0.5 text-lg font-bold text-[var(--ft-text)]">
                          {sales.dueTodayCount}
                        </div>
                      </div>
                    </div>
                  </>
                ) : (
                  <EmptyState title="No pipeline data" description="Sales pipeline metrics are unavailable." />
                )
              ) : (
                <EmptyState
                  title="Sales module not enabled"
                  description="Your role does not have access to sales analytics."
                />
              )}
            </CardContent>
          </Card>

          {/* Recent campaigns */}
          <Card className="ft-animate-fade-up ft-stagger-4 xl:col-span-2">
            <CardHeader>
              <CardTitle className="flex items-center justify-between gap-2 text-base">
                <span className="flex items-center gap-2">
                  <ArrowUpRight className="h-4 w-4 text-[var(--ft-accent)]" />
                  Recent Campaigns
                </span>
                {canCampaigns && (
                  <Link
                    href="/campaigns/list"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--ft-accent)] hover:underline"
                  >
                    View all <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                )}
              </CardTitle>
            </CardHeader>
            <CardContent>
              {canCampaigns && camp?.recentCampaigns?.length ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-[var(--ft-border-color)] text-[10px] font-bold uppercase tracking-wider text-[var(--ft-text-muted)]">
                        <th className="pb-2 pr-3">Campaign</th>
                        <th className="pb-2 pr-3">Client</th>
                        <th className="pb-2 pr-3">Type</th>
                        <th className="pb-2 pr-3 text-right">Target Leads</th>
                        <th className="pb-2 text-right">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {camp.recentCampaigns.map((c) => (
                        <tr
                          key={c.id}
                          className="border-b border-[var(--ft-border-color)]/60 transition-colors last:border-0 hover:bg-[var(--ft-primary-soft)]/50"
                        >
                          <td className="py-2.5 pr-3">
                            <Link
                              href={`/campaigns/${c.id}`}
                              className="font-semibold text-[var(--ft-text)] hover:text-[var(--ft-accent)]"
                            >
                              {c.name}
                            </Link>
                            {c.code && (
                              <div className="font-mono text-[10px] text-[var(--ft-text-muted)]">
                                {c.code}
                              </div>
                            )}
                          </td>
                          <td className="py-2.5 pr-3 text-[var(--ft-text-muted)]">
                            {c.clientName || c.clientCode || '—'}
                          </td>
                          <td className="py-2.5 pr-3 text-[var(--ft-text-muted)]">
                            {c.campaignType || '—'}
                          </td>
                          <td className="py-2.5 pr-3 text-right font-mono font-semibold">
                            {c.totalLeads != null ? fmtNum(c.totalLeads) : '—'}
                          </td>
                          <td className="py-2.5 text-right">
                            <StatusBadge status={c.status || 'Draft'} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <EmptyState
                  title={canCampaigns ? 'No campaigns yet' : 'Campaigns not available'}
                  description={
                    canCampaigns
                      ? 'Create your first campaign to start tracking performance.'
                      : 'Your role does not have access to campaign analytics.'
                  }
                />
              )}
            </CardContent>
          </Card>
        </div>

        {/* Quick links strip */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
          {[
            { href: '/dashboard', label: 'Overview', icon: LayoutDashboard },
            { href: '/leads/my', label: 'My Leads', icon: Filter },
            { href: '/campaigns/list', label: 'Campaigns', icon: Megaphone },
            { href: '/hr', label: 'HRMS', icon: Users },
            { href: '/hr/employees', label: 'Employees', icon: UserCheck },
            { href: '/sales/prospects', label: 'Prospects', icon: Target },
          ].map(({ href, label, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              className="group flex items-center gap-2.5 rounded-[var(--ft-radius)] border border-[var(--ft-border-color)] bg-[var(--ft-surface)] px-3.5 py-3 text-xs font-semibold text-[var(--ft-text-muted)] shadow-[var(--ft-card-shadow)] transition-all hover:-translate-y-0.5 hover:text-[var(--ft-text)] hover:shadow-[var(--ft-card-shadow-hover)]"
            >
              <span className="flex h-7 w-7 items-center justify-center rounded-[var(--ft-radius-sm)] bg-[var(--ft-primary-soft)] text-[var(--ft-primary)] transition-colors group-hover:bg-[var(--ft-accent-soft)] group-hover:text-[var(--ft-accent)]">
                <Icon className="h-3.5 w-3.5" />
              </span>
              {label}
            </Link>
          ))}
        </div>

        <div className="flex items-center gap-2 text-[11px] text-[var(--ft-text-muted)]">
          <ShieldCheck className="h-3.5 w-3.5 text-[var(--ft-accent)]" />
          Authenticated as {user.username} · {user.role} · Permissions enforced server-side
        </div>
      </div>
    </AppShell>
  );
}

function LeadFunnel({
  stats,
  target,
}: {
  stats: NonNullable<CampaignsDashboard['leadStats']>;
  target: number;
}) {
  const stages = [
    { label: 'Total Leads', value: stats.totalLeads, color: 'var(--ft-primary)' },
    { label: 'Qualified', value: stats.qualifiedLeads, color: 'var(--ft-accent)' },
    { label: 'Delivered', value: stats.deliveredLeads, color: 'var(--ft-success)' },
  ];
  const max = Math.max(stats.totalLeads, target, 1);
  const qualRate = stats.totalLeads > 0 ? Math.round((stats.qualifiedLeads / stats.totalLeads) * 100) : 0;
  const delRate = stats.qualifiedLeads > 0 ? Math.round((stats.deliveredLeads / stats.qualifiedLeads) * 100) : 0;

  return (
    <div className="space-y-3">
      {stages.map((s, i) => {
        const pct = Math.max(6, Math.round((s.value / max) * 100));
        return (
          <div key={s.label} className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-[var(--ft-text)]">{s.label}</span>
              <span className="font-mono font-bold text-[var(--ft-text)]">{fmtNum(s.value)}</span>
            </div>
            <div className="h-3 w-full overflow-hidden rounded-full bg-[var(--ft-input-bg)]">
              <div
                className="ft-bar-fill h-full rounded-full transition-all"
                style={{
                  width: `${pct}%`,
                  background: `linear-gradient(90deg, ${s.color}, color-mix(in srgb, ${s.color} 60%, transparent))`,
                  animationDelay: `${i * 90}ms`,
                }}
              />
            </div>
            {i > 0 && (
              <div className="pl-1 text-[10px] font-medium text-[var(--ft-text-muted)]">
                {i === 1 ? `${qualRate}% of total` : `${delRate}% of qualified`}
              </div>
            )}
          </div>
        );
      })}
      {target > 0 && (
        <div className="flex items-center justify-between rounded-[var(--ft-radius-sm)] border border-dashed border-[var(--ft-border-color)] px-3 py-2 text-[11px]">
          <span className="font-medium text-[var(--ft-text-muted)]">Campaign Target</span>
          <span className="font-mono font-bold text-[var(--ft-text)]">{fmtNum(target)}</span>
        </div>
      )}
    </div>
  );
}

function StatusBar({
  label,
  value,
  max,
  color,
}: {
  label: string;
  value: number;
  max: number;
  color: string;
}) {
  const pct = Math.max(4, Math.round((value / max) * 100));
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-xs">
        <span className="flex items-center gap-1.5 font-semibold text-[var(--ft-text)]">
          <span className="h-2 w-2 rounded-full" style={{ background: color }} />
          {label}
        </span>
        <span className="font-mono text-[11px] font-bold text-[var(--ft-text-muted)]">{value}</span>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--ft-input-bg)]">
        <div
          className="ft-bar-fill h-full rounded-full"
          style={{ width: `${pct}%`, background: color }}
        />
      </div>
    </div>
  );
}
