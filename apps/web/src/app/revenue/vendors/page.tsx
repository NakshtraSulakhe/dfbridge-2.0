'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Input,
  PageHeader,
  Select,
  StatCard,
} from '@dfbridge/ui';
import { AppShell } from '@/components/app-shell';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui-states';
import { useAuthUser } from '@/hooks/use-auth-user';
import { apiFetch } from '@/lib/api-client';

export default function VendorRevenuePage() {
  const { data: authData } = useAuthUser();
  const [vendorId, setVendorId] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const { data, isLoading, isError, error } = useQuery<any>({
    queryKey: ['revenue-vendors', vendorId, dateFrom, dateTo],
    queryFn: () => {
      const qs = new URLSearchParams();
      if (vendorId) qs.set('vendor_id', vendorId);
      if (dateFrom) qs.set('date_from', dateFrom);
      if (dateTo) qs.set('date_to', dateTo);
      return apiFetch(`/revenue/vendors?${qs.toString()}`);
    },
    enabled: Boolean(authData?.user),
  });

  if (!authData?.user) {
    return <LoadingState label="Loading session..." />;
  }

  return (
    <AppShell user={authData.user}>
      <div className="space-y-6">
        <PageHeader
          title="Vendor Revenue"
          subtitle="Read-only vendor billable revenue based on Accepted leads and vendor CPL."
          actions={
            <Link href="/revenue">
              <Button variant="secondary" size="sm">Back to Dashboard</Button>
            </Link>
          }
        />

        <Card>
          <CardContent className="flex flex-wrap items-end gap-4 pt-4">
            {(data?.vendor_options ?? []).length > 1 && (
              <div>
                <label className="mb-1 block text-xs text-[var(--ft-text-muted)]">Vendor</label>
                <Select
                  value={vendorId || String(data?.vendor_id ?? '')}
                  onChange={(e) => setVendorId(e.target.value)}
                >
                  {(data?.vendor_options ?? []).map((v: any) => (
                    <option key={v.id} value={v.id}>
                      {v.name} ({v.vendor_code})
                    </option>
                  ))}
                </Select>
              </div>
            )}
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
          <LoadingState label="Loading vendor revenue..." />
        ) : isError || !data ? (
          <ErrorState message={(error as Error)?.message || 'Failed to load vendor revenue.'} />
        ) : (
          <>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <StatCard label="Vendor" value={data.vendor_name || `#${data.vendor_id}`} subtext="Billable: Accepted" />
              <StatCard label="Total Billable Leads" value={Number(data.total_billable ?? 0).toLocaleString()} />
              <StatCard
                label="Total Revenue (USD)"
                value={`$${Number(data.total_revenue_usd ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}`}
                subtext={`FX: 1 USD = ₹${data.fx_usd_inr}`}
              />
            </div>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">Revenue by Campaign</CardTitle>
              </CardHeader>
              <CardContent className="overflow-x-auto">
                {(data.campaigns ?? []).length === 0 ? (
                  <EmptyState title="No campaigns" description="No vendor campaigns mapped." />
                ) : (
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="border-b border-[var(--ft-border)] text-xs text-[var(--ft-text-muted)]">
                        <th className="py-2 pr-3">Campaign</th>
                        <th className="py-2 pr-3">Code</th>
                        <th className="py-2 pr-3 text-right">Accepted</th>
                        <th className="py-2 pr-3 text-right">Vendor CPL</th>
                        <th className="py-2 text-right">Revenue</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(data.campaigns ?? []).map((c: any) => (
                        <tr key={c.campaign_id} className="border-b border-[var(--ft-border)]">
                          <td className="py-2 pr-3 font-medium">{c.campaign_name}</td>
                          <td className="py-2 pr-3"><Badge variant="default">{c.campaign_code || '—'}</Badge></td>
                          <td className="py-2 pr-3 text-right">{Number(c.approved ?? 0).toLocaleString()}</td>
                          <td className="py-2 pr-3 text-right">{c.vendor_cpl} {c.currency}</td>
                          <td className="py-2 text-right font-semibold">
                            {Number(c.revenue ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2 })} {c.currency}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </CardContent>
            </Card>
          </>
        )}
      </div>
    </AppShell>
  );
}
