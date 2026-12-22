'use client';

import React from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, PageHeader, StatusBadge } from '@dfbridge/ui';
import { AppShell } from '@/components/app-shell';
import { ErrorState, LoadingState } from '@/components/ui-states';
import { useAuthUser } from '@/hooks/use-auth-user';
import { apiFetch } from '@/lib/api-client';

export default function CampaignDashboardPage() {
  const auth = useAuthUser();
  const user = auth.data?.user;

  const dashQuery = useQuery({
    queryKey: ['campaigns', 'dashboard'],
    queryFn: () =>
      apiFetch<{
        counts: Record<string, number>;
        totalTargetLeads: number;
        leadStats: {
          totalLeads: number;
          qualifiedLeads: number;
          disqualifiedLeads: number;
          deliveredLeads: number;
        };
        recentCampaigns: Array<Record<string, unknown>>;
      }>('/campaigns/dashboard'),
    enabled: !!user,
  });

  if (auth.isLoading) return <LoadingState label="Loading campaign dashboard..." />;
  if (!user) return null;

  const d = dashQuery.data;

  return (
    <AppShell user={user}>
      <div className="min-w-0 w-full max-w-full space-y-5">
        <PageHeader
          title="Campaign Dashboard"
          subtitle="Live campaign status breakdown, lead delivery metrics, and recent launches"
          actions={
            <div className="flex flex-wrap gap-2">
              <Link href="/campaigns/list">
                <Button variant="outline" size="sm">
                  All Campaigns
                </Button>
              </Link>
              <Link href="/campaigns/create">
                <Button variant="primary" size="sm">
                  <Plus className="h-3.5 w-3.5" />
                  New Campaign
                </Button>
              </Link>
            </div>
          }
        />

        {dashQuery.isLoading ? (
          <LoadingState label="Loading metrics..." />
        ) : dashQuery.isError || !d ? (
          <ErrorState message="Failed to load campaign dashboard." />
        ) : (
          <>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
              {[
                { label: 'Total Campaigns', val: d.counts.All ?? 0 },
                { label: 'Live', val: d.counts.Live ?? 0 },
                { label: 'Active', val: d.counts.Active ?? 0 },
                { label: 'Draft', val: d.counts.Draft ?? 0 },
                { label: 'Paused', val: d.counts.Pause ?? 0 },
                { label: 'Completed', val: d.counts.Complete ?? 0 },
              ].map((k) => (
                <Card key={k.label}>
                  <CardContent className="p-3">
                    <div className="text-[11px] text-[var(--ft-text-muted)]">{k.label}</div>
                    <div className="mt-1 text-xl font-bold">{k.val}</div>
                  </CardContent>
                </Card>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[
                { label: 'Target Leads (All)', val: d.totalTargetLeads },
                { label: 'Submitted Leads', val: d.leadStats.totalLeads },
                { label: 'QA Qualified', val: d.leadStats.qualifiedLeads },
                { label: 'Client Delivered', val: d.leadStats.deliveredLeads },
              ].map((k) => (
                <Card key={k.label}>
                  <CardContent className="p-3">
                    <div className="text-[11px] text-[var(--ft-text-muted)]">{k.label}</div>
                    <div className="mt-1 text-lg font-bold">{k.val.toLocaleString()}</div>
                  </CardContent>
                </Card>
              ))}
            </div>

            <Card>
              <CardHeader>
                <CardTitle>Recent Campaigns</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="ft-table-wrap">
                  <div className="overflow-x-auto">
                    <table>
                      <thead>
                        <tr>
                          <th>Campaign</th>
                          <th>Code</th>
                          <th>Client</th>
                          <th>Type</th>
                          <th>Status</th>
                          <th className="text-right">Target</th>
                        </tr>
                      </thead>
                      <tbody>
                        {d.recentCampaigns.map((c) => (
                          <tr key={String(c.id)}>
                            <td>
                              <Link
                                href={`/campaigns/${c.id}`}
                                className="font-semibold text-[var(--ft-accent)] hover:underline"
                              >
                                {String(c.name)}
                              </Link>
                            </td>
                            <td className="font-mono text-xs">{String(c.code)}</td>
                            <td className="text-xs">
                              {String(c.clientCode || '—')}
                              {c.clientName ? ` (${String(c.clientName)})` : ''}
                            </td>
                            <td>
                              <Badge variant="default">{String(c.campaignType || '—')}</Badge>
                            </td>
                            <td>
                              <StatusBadge status={String(c.status || 'Draft')} />
                            </td>
                            <td className="text-right font-mono text-xs">{String(c.totalLeads ?? '—')}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </CardContent>
            </Card>
          </>
        )}
      </div>
    </AppShell>
  );
}
