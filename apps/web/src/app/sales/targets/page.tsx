'use client';

import React, { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Badge, Button, Input, PageHeader } from '@dfbridge/ui';
import { AppShell } from '@/components/app-shell';
import { ErrorState, LoadingState } from '@/components/ui-states';
import { useAuthUser } from '@/hooks/use-auth-user';
import { apiFetch } from '@/lib/api-client';

interface TargetRow {
  userId: number;
  fullName: string;
  role: string;
  targetNewAccounts: number;
  targetRevenueUsd: number;
  commissionPercent: number;
  actualNewAccounts: number;
  actualRevenueUsd: number;
  paidCommission: number;
}

export default function SalesTargetsPage() {
  const auth = useAuthUser();
  const qc = useQueryClient();
  const user = auth.data?.user;

  const [monthStr, setMonthStr] = useState(() => new Date().toISOString().slice(0, 7));
  const [year, month] = monthStr.split('-').map(Number);
  const [drafts, setDrafts] = useState<TargetRow[]>([]);
  const [msg, setMsg] = useState<string | null>(null);

  const query = useQuery({
    queryKey: ['sales', 'targets', year, month],
    queryFn: () =>
      apiFetch<{
        fxRate: { rateDate: string; usdInr: number } | null;
        items: TargetRow[];
      }>(`/sales/targets?year=${year}&month=${month}`),
    enabled: !!user,
  });

  useEffect(() => {
    if (query.data?.items) setDrafts(query.data.items);
  }, [query.data]);

  const saveMut = useMutation({
    mutationFn: () =>
      apiFetch('/sales/targets', {
        method: 'POST',
        body: JSON.stringify({
          year,
          month,
          entries: drafts.map((d) => ({
            userId: d.userId,
            targetNewAccounts: d.targetNewAccounts,
            targetRevenueUsd: d.targetRevenueUsd,
            commissionPercent: d.commissionPercent,
          })),
        }),
      }),
    onSuccess: () => {
      setMsg('Monthly targets saved.');
      qc.invalidateQueries({ queryKey: ['sales', 'targets'] });
    },
  });

  if (auth.isLoading) return <LoadingState label="Loading sales targets..." />;
  if (!user) return null;

  const canEdit =
    user.permissions.includes('*') ||
    ['admin', 'director', 'manager_director', 'sales_director'].includes(user.role);

  const updateDraft = (idx: number, field: keyof TargetRow, val: number) => {
    setDrafts((prev) => prev.map((r, i) => (i === idx ? { ...r, [field]: val } : r)));
  };

  return (
    <AppShell user={user}>
      <div className="space-y-5">
        <PageHeader
          title="Sales Targets & Commissions"
          subtitle={
            query.data?.fxRate
              ? `FX Rate (${query.data.fxRate.rateDate}): 1 USD = ₹${query.data.fxRate.usdInr}`
              : 'Monthly new account targets, revenue targets, and commission %'
          }
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <Input
                type="month"
                value={monthStr}
                onChange={(e) => setMonthStr(e.target.value)}
                className="w-40"
              />
              {canEdit && (
                <Button
                  type="button"
                  size="sm"
                  loading={saveMut.isPending}
                  onClick={() => saveMut.mutate()}
                >
                  Save Targets
                </Button>
              )}
            </div>
          }
        />

        {msg && (
          <div
            style={{ borderRadius: 'var(--ft-radius-sm)' }}
            className="border border-[var(--ft-success)]/40 bg-[var(--ft-success-soft)] px-4 py-2 text-xs font-semibold text-[var(--ft-success)]"
          >
            {msg}
          </div>
        )}

        {query.isLoading ? (
          <LoadingState />
        ) : query.isError ? (
          <ErrorState message="Failed to load sales targets." />
        ) : (
          <div className="ft-table-wrap">
            <div className="overflow-x-auto">
              <table>
                <thead>
                  <tr>
                    <th>Sales User</th>
                    <th>Role</th>
                    <th>New Accounts Target</th>
                    <th>Actual Accounts</th>
                    <th>Revenue Target (USD)</th>
                    <th>Actual Paid (USD)</th>
                    <th>Commission %</th>
                    <th>Paid Commission</th>
                  </tr>
                </thead>
                <tbody>
                  {drafts.map((row, idx) => (
                    <tr key={row.userId}>
                      <td className="font-semibold">{row.fullName}</td>
                      <td>
                        <Badge variant="default">{row.role}</Badge>
                      </td>
                      <td>
                        <Input
                          type="number"
                          min={0}
                          disabled={!canEdit}
                          value={row.targetNewAccounts}
                          onChange={(e) =>
                            updateDraft(idx, 'targetNewAccounts', Number(e.target.value))
                          }
                          className="w-24"
                        />
                      </td>
                      <td className="font-mono font-semibold">{row.actualNewAccounts}</td>
                      <td>
                        <Input
                          type="number"
                          min={0}
                          disabled={!canEdit}
                          value={row.targetRevenueUsd}
                          onChange={(e) =>
                            updateDraft(idx, 'targetRevenueUsd', Number(e.target.value))
                          }
                          className="w-32"
                        />
                      </td>
                      <td className="font-mono">${row.actualRevenueUsd}</td>
                      <td>
                        <Input
                          type="number"
                          min={0}
                          max={100}
                          step="0.5"
                          disabled={!canEdit}
                          value={row.commissionPercent}
                          onChange={(e) =>
                            updateDraft(idx, 'commissionPercent', Number(e.target.value))
                          }
                          className="w-24"
                        />
                      </td>
                      <td className="font-mono font-semibold text-[var(--ft-accent)]">
                        ${row.paidCommission}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}
