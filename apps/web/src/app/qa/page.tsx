'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { CheckCircle2, ClipboardCheck, Clock, ShieldAlert, ShieldCheck, Truck } from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  DatePicker,
  DonutBreakdownChart,
  PageHeader,
  StatCard,
} from '@dfbridge/ui';
import { AppShell } from '@/components/app-shell';
import { ErrorState, LoadingState } from '@/components/ui-states';
import { useAuthUser } from '@/hooks/use-auth-user';
import { apiFetch } from '@/lib/api-client';

interface QaDashboardResponse {
  scope: 'global' | 'assigned';
  metrics: {
    totalLeads: number;
    pendingAudit: number;
    inProgress: number;
    qualified: number;
    disqualified: number;
    reworkNeeded: number;
    delivered: number;
  };
  campaignBreakdown: Array<{
    campaign_id: number;
    campaign_name: string;
    total_leads: number;
    pending_audit: number;
    qualified: number;
  }>;
}

export default function QaDashboardPage() {
  const authQuery = useAuthUser();
  const user = authQuery.data?.user;

  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const qs = new URLSearchParams();
  if (dateFrom) qs.set('date_from', dateFrom);
  if (dateTo) qs.set('date_to', dateTo);

  const dashQuery = useQuery({
    queryKey: ['qa', 'dashboard', qs.toString()],
    queryFn: () => apiFetch<QaDashboardResponse>(`/qa/dashboard?${qs.toString()}`),
    enabled: Boolean(user),
  });

  if (authQuery.isLoading || !user) {
    return (
      <div className="p-6">
        <LoadingState label="Loading QA Dashboard..." />
      </div>
    );
  }

  const data = dashQuery.data;
  const m = data?.metrics;

  return (
    <AppShell user={user}>
      <div className="space-y-6">
        <PageHeader
          title="QA Dashboard"
          subtitle={
            data
              ? `Quality assurance metrics · Scope: ${data.scope}`
              : 'Pending audits, quality outcomes, and campaign breakdown.'
          }
          actions={
            <div className="flex flex-wrap gap-2">
              <Link href="/qa/audit">
                <Button variant="primary" size="sm">
                  <ClipboardCheck className="mr-1.5 h-3.5 w-3.5" />
                  Pending Audit Queue
                </Button>
              </Link>
              <Link href="/qa/assignments">
                <Button variant="outline" size="sm">
                  QA Assignments
                </Button>
              </Link>
            </div>
          }
        />

        <Card>
          <CardContent className="flex flex-wrap items-center gap-3 py-3">
            <div className="w-40">
              <DatePicker value={dateFrom} onChange={setDateFrom} placeholder="From Date" />
            </div>
            <div className="w-40">
              <DatePicker value={dateTo} onChange={setDateTo} placeholder="To Date" />
            </div>
            {(dateFrom || dateTo) && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => {
                  setDateFrom('');
                  setDateTo('');
                }}
              >
                Reset
              </Button>
            )}
          </CardContent>
        </Card>

        {dashQuery.isLoading ? (
          <LoadingState label="Fetching QA metrics..." />
        ) : dashQuery.isError ? (
          <ErrorState message={(dashQuery.error as Error)?.message || 'Failed to load QA dashboard'} />
        ) : m ? (
          <>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
              <StatCard label="Total Leads" value={m.totalLeads} accentColor="primary" icon={<ShieldCheck className="h-5 w-5" />} />
              <StatCard label="Pending Audit" value={m.pendingAudit} accentColor="secondary" icon={<Clock className="h-5 w-5" />} />
              <StatCard label="In Progress" value={m.inProgress} accentColor="primary" icon={<ClipboardCheck className="h-5 w-5" />} />
              <StatCard label="Qualified" value={m.qualified} accentColor="accent" icon={<CheckCircle2 className="h-5 w-5" />} />
              <StatCard label="Rework Needed" value={m.reworkNeeded} accentColor="secondary" icon={<ShieldAlert className="h-5 w-5" />} />
              <StatCard label="Delivered" value={m.delivered} accentColor="accent" icon={<Truck className="h-5 w-5" />} />
            </div>

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <Card className="lg:col-span-5">
                <CardHeader>
                  <CardTitle className="text-base">QA Outcome Breakdown</CardTitle>
                </CardHeader>
                <CardContent>
                  <DonutBreakdownChart
                    centerLabel="Total"
                    centerValue={m.totalLeads}
                    segments={[
                      { label: 'Pending Audit', value: m.pendingAudit, color: 'var(--ft-warning)' },
                      { label: 'Qualified', value: m.qualified, color: 'var(--ft-success)' },
                      { label: 'Disqualified', value: m.disqualified, color: 'var(--ft-danger)' },
                      { label: 'Rework Needed', value: m.reworkNeeded, color: 'var(--ft-secondary)' },
                    ]}
                  />
                </CardContent>
              </Card>

              <Card className="lg:col-span-7">
                <CardHeader>
                  <CardTitle className="text-base">Campaign QA Summary</CardTitle>
                </CardHeader>
                <CardContent className="overflow-x-auto p-0">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-[var(--ft-border-color)] bg-[var(--ft-surface-solid)] text-[var(--ft-text-muted)]">
                      <tr>
                        <th className="px-4 py-2.5">Campaign</th>
                        <th className="px-4 py-2.5 text-right">Total</th>
                        <th className="px-4 py-2.5 text-right">Pending</th>
                        <th className="px-4 py-2.5 text-right">Qualified</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.campaignBreakdown.map((c) => (
                        <tr key={c.campaign_id} className="border-b border-[var(--ft-border-color)]/60">
                          <td className="px-4 py-2 font-medium">{c.campaign_name}</td>
                          <td className="px-4 py-2 text-right">{c.total_leads.toLocaleString()}</td>
                          <td className="px-4 py-2 text-right">
                            <Badge variant="warning">{c.pending_audit.toLocaleString()}</Badge>
                          </td>
                          <td className="px-4 py-2 text-right">
                            <Badge variant="success">{c.qualified.toLocaleString()}</Badge>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </CardContent>
              </Card>
            </div>
          </>
        ) : null}
      </div>
    </AppShell>
  );
}
