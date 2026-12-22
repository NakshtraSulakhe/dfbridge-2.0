'use client';

import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Badge, Card, CardContent, CardHeader, CardTitle, Input, PageHeader } from '@dfbridge/ui';
import { AppShell } from '@/components/app-shell';
import { ErrorState, LoadingState } from '@/components/ui-states';
import { useAuthUser } from '@/hooks/use-auth-user';
import { apiFetch } from '@/lib/api-client';

export default function RevenueDashboardPage() {
  const { data: authData } = useAuthUser();
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const { data, isLoading, isError } = useQuery<any>({
    queryKey: ['revenue-dashboard', dateFrom, dateTo],
    queryFn: () => {
      const qs = new URLSearchParams();
      if (dateFrom) qs.set('date_from', dateFrom);
      if (dateTo) qs.set('date_to', dateTo);
      return apiFetch(`/revenue/dashboard?${qs.toString()}`);
    },
  });

  if (!authData?.user) {
    return <LoadingState label="Loading session..." />;
  }

  return (
    <AppShell user={authData.user}>
      <div className="space-y-6">
        <PageHeader
          title="Revenue Dashboard"
          subtitle="Campaign CPL allocated, generated, and pending revenue (USD)"
        />

        <Card>
          <CardContent className="flex flex-wrap items-end gap-4 pt-4">
            <div>
              <label className="mb-1 block text-xs text-[var(--ft-text-muted)]">From Date</label>
              <Input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} />
            </div>
            <div>
              <label className="mb-1 block text-xs text-[var(--ft-text-muted)]">To Date</label>
              <Input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} />
            </div>
          </CardContent>
        </Card>

        {isLoading ? (
          <LoadingState label="Loading revenue analytics..." />
        ) : isError || !data ? (
          <ErrorState message="Failed to load revenue dashboard." />
        ) : (
          <>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <Card>
                <CardHeader><CardTitle className="text-sm">Allocated Revenue (USD)</CardTitle></CardHeader>
                <CardContent className="text-2xl font-bold">${Number(data.totals?.allocated_usd ?? 0).toLocaleString()}</CardContent>
              </Card>
              <Card>
                <CardHeader><CardTitle className="text-sm">Generated Revenue (USD)</CardTitle></CardHeader>
                <CardContent className="text-2xl font-bold">${Number(data.totals?.generated_usd ?? 0).toLocaleString()}</CardContent>
              </Card>
              <Card>
                <CardHeader><CardTitle className="text-sm">Pending Revenue (USD)</CardTitle></CardHeader>
                <CardContent className="text-2xl font-bold">${Number(data.totals?.pending_usd ?? 0).toLocaleString()}</CardContent>
              </Card>
            </div>

            <Card>
              <CardHeader><CardTitle className="text-base">Campaign Revenue Breakdown (FX: 1 USD = ₹{data.fx_usd_inr})</CardTitle></CardHeader>
              <CardContent className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-[var(--ft-border)] text-xs text-[var(--ft-text-muted)]">
                      <th className="py-2 pr-3">Campaign</th>
                      <th className="py-2 pr-3">Client</th>
                      <th className="py-2 pr-3">CPL</th>
                      <th className="py-2 pr-3">Target</th>
                      <th className="py-2 pr-3">Approved + Rejected</th>
                      <th className="py-2 pr-3">Allocated (USD)</th>
                      <th className="py-2 pr-3">Generated (USD)</th>
                      <th className="py-2">Pending (USD)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(data.campaigns ?? []).map((c: any) => (
                      <tr key={c.campaign_id} className="border-b border-[var(--ft-border)]">
                        <td className="py-2 pr-3 font-medium">{c.campaign_name}</td>
                        <td className="py-2 pr-3"><Badge variant="default">{c.client_code || '—'}</Badge></td>
                        <td className="py-2 pr-3">{c.cpl} {c.cpl_currency}</td>
                        <td className="py-2 pr-3">{c.total_leads}</td>
                        <td className="py-2 pr-3">{c.approved_count + c.rejected_count}</td>
                        <td className="py-2 pr-3">${c.allocated_usd.toLocaleString()}</td>
                        <td className="py-2 pr-3">${c.generated_usd.toLocaleString()}</td>
                        <td className="py-2">${c.pending_usd.toLocaleString()}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </CardContent>
            </Card>
          </>
        )}
      </div>
    </AppShell>
  );
}
