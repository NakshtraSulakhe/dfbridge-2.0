'use client';

import React from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { AlertCircle, Briefcase, CalendarClock, Plus, Target, Users } from 'lucide-react';
import { Button, Card, CardContent, PageHeader, StatCard, StatusBadge } from '@dfbridge/ui';
import { AppShell } from '@/components/app-shell';
import { ErrorState, LoadingState } from '@/components/ui-states';
import { useAuthUser } from '@/hooks/use-auth-user';
import { apiFetch } from '@/lib/api-client';

export default function SalesDashboardPage() {
  const auth = useAuthUser();
  const user = auth.data?.user;

  const dashQuery = useQuery({
    queryKey: ['sales', 'dashboard'],
    queryFn: () =>
      apiFetch<{
        pipeline: Array<{ status: string; count: number; totalValue: number }>;
        overdueCount: number;
        dueTodayCount: number;
        recentProspects: Array<Record<string, unknown>>;
      }>('/sales/dashboard'),
    enabled: !!user,
  });

  if (auth.isLoading) return <LoadingState label="Loading Sales Dashboard..." />;
  if (!user) return null;

  const d = dashQuery.data;
  const totalProspects = d?.pipeline.reduce((sum, p) => sum + Number(p.count || 0), 0) ?? 0;
  const wonCount = d?.pipeline.find((p) => p.status === 'Closed Won')?.count ?? 0;

  return (
    <AppShell user={user}>
      <div className="space-y-6">
        <PageHeader
          title="Sales Dashboard"
          subtitle="Scoped outbound pipeline, follow-ups, targets, and client conversions"
          actions={
            <>
              <Link href="/sales/prospects">
                <Button variant="outline" size="sm">
                  Pipeline
                </Button>
              </Link>
              <Link href="/sales/prospects/new">
                <Button variant="primary" size="sm">
                  <Plus className="h-3.5 w-3.5" />
                  New Prospect
                </Button>
              </Link>
            </>
          }
        />

        {dashQuery.isError && <ErrorState message="Failed to load sales dashboard metrics." />}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Link href="/sales/prospects" className="block">
            <StatCard
              label="Total Prospects"
              value={totalProspects}
              accentColor="primary"
              icon={<Briefcase className="h-5 w-5" />}
            />
          </Link>
          <Link href="/sales/prospects?due=Overdue" className="block">
            <StatCard
              label="Overdue Follow-ups"
              value={d?.overdueCount ?? 0}
              accentColor="secondary"
              icon={<AlertCircle className="h-5 w-5" />}
            />
          </Link>
          <Link href="/sales/prospects?due=Due+Today" className="block">
            <StatCard
              label="Due Today"
              value={d?.dueTodayCount ?? 0}
              accentColor="accent"
              icon={<CalendarClock className="h-5 w-5" />}
            />
          </Link>
          <Link href="/sales/prospects?status=Closed+Won" className="block">
            <StatCard
              label="Closed Won"
              value={wonCount}
              accentColor="accent"
              icon={<Target className="h-5 w-5" />}
            />
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <CardContent className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--ft-text-muted)]">
                  Recent Prospect Activity
                </h2>
                <Link href="/sales/prospects" className="text-xs font-semibold text-[var(--ft-accent)] hover:underline">
                  View All
                </Link>
              </div>
              <div className="ft-table-wrap">
                <div className="overflow-x-auto">
                  <table>
                    <thead>
                      <tr>
                        <th>Company</th>
                        <th>Status</th>
                        <th>Priority</th>
                        <th>Next Follow-up</th>
                      </tr>
                    </thead>
                    <tbody>
                      {d?.recentProspects.map((p) => (
                        <tr key={String(p.id)}>
                          <td>
                            <Link
                              href={`/sales/prospects/${p.id}`}
                              className="font-semibold text-[var(--ft-accent)] hover:underline"
                            >
                              {String(p.companyName)}
                            </Link>
                          </td>
                          <td>
                            <StatusBadge status={String(p.status)} />
                          </td>
                          <td>{String(p.priority)}</td>
                          <td className="font-mono text-[11px]">
                            {p.nextFollowUpAt ? String(p.nextFollowUpAt).slice(0, 16) : '—'}
                          </td>
                        </tr>
                      ))}
                      {!d?.recentProspects.length && (
                        <tr>
                          <td colSpan={4} className="py-6 text-center text-[var(--ft-text-muted)]">
                            No prospects in your scope yet.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="space-y-3">
              <h2 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[var(--ft-text-muted)]">
                <Users className="h-3.5 w-3.5 text-[var(--ft-accent)]" />
                Pipeline by Stage
              </h2>
              <div className="space-y-2 text-xs">
                {d?.pipeline.map((st) => (
                  <div
                    key={st.status}
                    className="flex items-center justify-between border-b border-[var(--ft-border-color)]/60 py-1.5"
                  >
                    <StatusBadge status={st.status} />
                    <span className="font-mono font-bold">{st.count}</span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </AppShell>
  );
}
