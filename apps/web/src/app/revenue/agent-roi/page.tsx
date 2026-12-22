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
} from '@dfbridge/ui';
import { AppShell } from '@/components/app-shell';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui-states';
import { useAuthUser } from '@/hooks/use-auth-user';
import { apiFetch } from '@/lib/api-client';

function currentMonthStr(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

export default function AgentRoiPage() {
  const { data: authData } = useAuthUser();
  const [month, setMonth] = useState(currentMonthStr);
  const [agentId, setAgentId] = useState('');

  const { data, isLoading, isError, error } = useQuery<any>({
    queryKey: ['revenue-agent-roi', month, agentId],
    queryFn: () => {
      const qs = new URLSearchParams();
      if (month) qs.set('month', month);
      if (agentId.trim()) qs.set('agent_id', agentId.trim());
      return apiFetch(`/revenue/agent-roi?${qs.toString()}`);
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
          title="Agent ROI"
          subtitle="Read-only comparison of accepted-lead revenue (INR via FX) against HR payslip cost and incentives."
          actions={
            <Link href="/revenue">
              <Button variant="secondary" size="sm">Back to Dashboard</Button>
            </Link>
          }
        />

        <Card>
          <CardContent className="flex flex-wrap items-end gap-4 pt-4">
            <div>
              <label className="mb-1 block text-xs text-[var(--ft-text-muted)]">Month</label>
              <Input type="month" value={month} onChange={(e) => setMonth(e.target.value)} />
            </div>
            <div>
              <label className="mb-1 block text-xs text-[var(--ft-text-muted)]">Agent ID (optional)</label>
              <Input
                placeholder="Filter by Agent ID"
                value={agentId}
                onChange={(e) => setAgentId(e.target.value)}
              />
            </div>
            {data?.fx_usd_inr && (
              <div className="ml-auto text-xs text-[var(--ft-text-muted)]">
                FX Rate: 1 USD = ₹{data.fx_usd_inr}
              </div>
            )}
          </CardContent>
        </Card>

        {isLoading ? (
          <LoadingState label="Calculating agent ROI..." />
        ) : isError || !data ? (
          <ErrorState message={(error as Error)?.message || 'Failed to load Agent ROI.'} />
        ) : (
          <Card>
            <CardHeader>
              <CardTitle className="text-base">ROI Details ({data.month})</CardTitle>
            </CardHeader>
            <CardContent className="overflow-x-auto">
              {(data.items ?? []).length === 0 ? (
                <EmptyState
                  title="No accepted leads"
                  description="No accepted (billable) leads found for the selected month."
                />
              ) : (
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-[var(--ft-border)] text-xs text-[var(--ft-text-muted)]">
                      <th className="py-2 pr-3">Agent</th>
                      <th className="py-2 pr-3 text-right">Accepted</th>
                      <th className="py-2 pr-3 text-right">Revenue (INR)</th>
                      <th className="py-2 pr-3 text-right">Net (INR)</th>
                      <th className="py-2 pr-3 text-right">Incentives (INR)</th>
                      <th className="py-2 pr-3 text-right">Cost (INR)</th>
                      <th className="py-2 text-right">ROI</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(data.items ?? []).map((r: any) => (
                      <tr key={r.agent_id} className="border-b border-[var(--ft-border)]">
                        <td className="py-2 pr-3 font-medium">{r.agent_name}</td>
                        <td className="py-2 pr-3 text-right">{Number(r.billable ?? 0).toLocaleString()}</td>
                        <td className="py-2 pr-3 text-right font-semibold">
                          ₹{Number(r.revenue_inr ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                        </td>
                        <td className="py-2 pr-3 text-right">
                          ₹{Number(r.net_inr ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                        </td>
                        <td className="py-2 pr-3 text-right">
                          ₹{Number(r.incentives_inr ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                        </td>
                        <td className="py-2 pr-3 text-right">
                          ₹{Number(r.cost_inr ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                        </td>
                        <td className="py-2 text-right">
                          {r.roi_x !== null ? (
                            <Badge variant={r.roi_x >= 1 ? 'success' : 'warning'}>
                              {Number(r.roi_x).toFixed(2)}x
                            </Badge>
                          ) : (
                            '—'
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </CardContent>
          </Card>
        )}
      </div>
    </AppShell>
  );
}
