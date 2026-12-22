'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, Input, PageHeader } from '@dfbridge/ui';
import { AppShell } from '@/components/app-shell';
import { ErrorState, LoadingState } from '@/components/ui-states';
import { useAuthUser } from '@/hooks/use-auth-user';
import { apiFetch } from '@/lib/api-client';

interface DashboardData {
  totals: {
    totalLeads: number;
    emailDelivered: number;
    emailOpened: number;
    emailBounced: number;
    qaQualified: number;
    clientDelivered: number;
    clientAccepted: number;
    clientRejected: number;
  };
  emailBreakdown: Array<{ status: string; count: number }>;
  deliveryBreakdown: Array<{ status: string; count: number }>;
}

export default function MarketingDashboardPage() {
  const { data: authData } = useAuthUser();
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const { data, isLoading, isError } = useQuery<DashboardData>({
    queryKey: ['marketing-dashboard', dateFrom, dateTo],
    queryFn: () => {
      const qs = new URLSearchParams();
      if (dateFrom) qs.set('date_from', dateFrom);
      if (dateTo) qs.set('date_to', dateTo);
      return apiFetch<DashboardData>(`/marketing/dashboard?${qs.toString()}`);
    },
  });

  if (!authData?.user) {
    return <LoadingState label="Loading session..." />;
  }

  return (
    <AppShell user={authData.user}>
      <div className="space-y-6">
        <PageHeader
          title="Marketing Operations & Delivery"
          subtitle="Email verification metrics, QA qualification, and client delivery status"
          actions={
            <Link href="/leads/email">
              <Button size="sm">Open Email Leads</Button>
            </Link>
          }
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
          <LoadingState label="Loading marketing metrics..." />
        ) : isError || !data ? (
          <ErrorState message="Failed to load marketing dashboard." />
        ) : (
          <>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Card>
                <CardHeader><CardTitle className="text-sm">Total Leads</CardTitle></CardHeader>
                <CardContent className="text-2xl font-bold">{data.totals.totalLeads.toLocaleString()}</CardContent>
              </Card>
              <Card>
                <CardHeader><CardTitle className="text-sm">Email Delivered / Opened</CardTitle></CardHeader>
                <CardContent className="text-2xl font-bold">
                  {data.totals.emailDelivered.toLocaleString()} / {data.totals.emailOpened.toLocaleString()}
                </CardContent>
              </Card>
              <Card>
                <CardHeader><CardTitle className="text-sm">QA Qualified</CardTitle></CardHeader>
                <CardContent className="text-2xl font-bold">{data.totals.qaQualified.toLocaleString()}</CardContent>
              </Card>
              <Card>
                <CardHeader><CardTitle className="text-sm">Client Delivered</CardTitle></CardHeader>
                <CardContent className="text-2xl font-bold">{data.totals.clientDelivered.toLocaleString()}</CardContent>
              </Card>
            </div>

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <Card>
                <CardHeader><CardTitle className="text-base">Email Verification Breakdown</CardTitle></CardHeader>
                <CardContent className="space-y-2">
                  {data.emailBreakdown.map((row) => (
                    <div key={row.status} className="flex items-center justify-between text-sm">
                      <Badge variant="default">{row.status}</Badge>
                      <span className="font-semibold">{Number(row.count).toLocaleString()}</span>
                    </div>
                  ))}
                </CardContent>
              </Card>
              <Card>
                <CardHeader><CardTitle className="text-base">Client Delivery Breakdown</CardTitle></CardHeader>
                <CardContent className="space-y-2">
                  {data.deliveryBreakdown.map((row) => (
                    <div key={row.status} className="flex items-center justify-between text-sm">
                      <Badge variant="default">{row.status}</Badge>
                      <span className="font-semibold">{Number(row.count).toLocaleString()}</span>
                    </div>
                  ))}
                </CardContent>
              </Card>
            </div>
          </>
        )}
      </div>
    </AppShell>
  );
}
