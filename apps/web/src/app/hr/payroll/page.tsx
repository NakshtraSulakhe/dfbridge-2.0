'use client';

import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Badge, Button, Input, PageHeader } from '@dfbridge/ui';
import { AppShell } from '@/components/app-shell';
import { ErrorState, LoadingState } from '@/components/ui-states';
import { useAuthUser } from '@/hooks/use-auth-user';
import { apiFetch } from '@/lib/api-client';

export default function PayrollPage() {
  const auth = useAuthUser();
  const qc = useQueryClient();
  const user = auth.data?.user;

  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [selectedRunId, setSelectedRunId] = useState<number | null>(null);
  const [errMsg, setErrMsg] = useState<string | null>(null);

  const periodsQuery = useQuery({
    queryKey: ['hrms', 'payroll', 'periods'],
    queryFn: () => apiFetch<Array<Record<string, unknown>>>('/hrms/payroll/periods'),
    enabled: !!user,
  });

  const runQuery = useQuery({
    queryKey: ['hrms', 'payroll', 'run', selectedRunId],
    queryFn: () =>
      apiFetch<{ run: Record<string, unknown>; items: Array<Record<string, unknown>> }>(
        `/hrms/payroll/${selectedRunId}/preview`,
      ),
    enabled: !!user && !!selectedRunId,
  });

  const calcMut = useMutation({
    mutationFn: () =>
      apiFetch<{ run: { id: number } }>('/hrms/payroll/calculate', {
        method: 'POST',
        body: JSON.stringify({ year, month }),
      }),
    onSuccess: (res) => {
      setErrMsg(null);
      setSelectedRunId(res.run.id);
      qc.invalidateQueries({ queryKey: ['hrms', 'payroll'] });
    },
    onError: (e: Error) => setErrMsg(e.message),
  });

  const actionMut = useMutation({
    mutationFn: ({ id, action }: { id: number; action: 'submit' | 'approve' | 'finalize' }) =>
      apiFetch(`/hrms/payroll/${id}/${action}`, { method: 'POST' }),
    onSuccess: () => {
      setErrMsg(null);
      qc.invalidateQueries({ queryKey: ['hrms', 'payroll'] });
    },
    onError: (e: Error) => setErrMsg(e.message),
  });

  if (auth.isLoading) return <LoadingState />;
  if (!user) return null;

  const run = runQuery.data?.run;

  return (
    <AppShell user={user}>
      <div className="space-y-6">
        <PageHeader
          title="Payroll Processing"
          subtitle="Calculate, review, approve, and finalize monthly payroll & payslips"
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <Input
                type="number"
                value={year}
                onChange={(e) => setYear(Number(e.target.value))}
                className="w-24"
              />
              <Input
                type="number"
                min={1}
                max={12}
                value={month}
                onChange={(e) => setMonth(Number(e.target.value))}
                className="w-20"
              />
              <Button
                type="button"
                size="sm"
                onClick={() => calcMut.mutate()}
                disabled={calcMut.isPending}
              >
                {calcMut.isPending ? 'Calculating...' : 'Calculate Payroll'}
              </Button>
            </div>
          }
        />

        {errMsg && <ErrorState message={errMsg} />}

        <div className="ft-table-wrap">
          <div className="overflow-x-auto">
            <table>
              <thead>
                <tr>
                  <th>Period</th>
                  <th>Status</th>
                  <th>Employees</th>
                  <th>Gross</th>
                  <th>Deductions</th>
                  <th>Net Payroll</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {periodsQuery.data?.map((p) => (
                  <tr key={String(p.id)}>
                    <td className="font-mono">{`${p.year}-${String(p.month).padStart(2, '0')}`}</td>
                    <td>
                      <Badge
                        variant={
                          p.status === 'FINALIZED'
                            ? 'success'
                            : p.status === 'APPROVED'
                              ? 'accent'
                              : 'warning'
                        }
                      >
                        {String(p.status)}
                      </Badge>
                    </td>
                    <td className="font-mono">{String(p.totalEmployees)}</td>
                    <td className="font-mono">₹{String(p.totalGross)}</td>
                    <td className="font-mono">₹{String(p.totalDeductions)}</td>
                    <td className="font-mono font-semibold">₹{String(p.totalNet)}</td>
                    <td className="space-x-2 whitespace-nowrap">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setSelectedRunId(Number(p.id))}
                      >
                        Preview
                      </Button>
                      {p.status === 'CALCULATED' && (
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          onClick={() => actionMut.mutate({ id: Number(p.id), action: 'submit' })}
                        >
                          Submit
                        </Button>
                      )}
                      {(p.status === 'UNDER_REVIEW' || p.status === 'CALCULATED') && (
                        <Button
                          type="button"
                          variant="accent"
                          size="sm"
                          onClick={() => actionMut.mutate({ id: Number(p.id), action: 'approve' })}
                        >
                          Approve
                        </Button>
                      )}
                      {p.status === 'APPROVED' && (
                        <Button
                          type="button"
                          variant="primary"
                          size="sm"
                          onClick={() => actionMut.mutate({ id: Number(p.id), action: 'finalize' })}
                        >
                          Finalize
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
                {!periodsQuery.data?.length && (
                  <tr>
                    <td colSpan={7} className="py-6 text-center text-[var(--ft-text-muted)]">
                      No payroll runs calculated yet. Select a month and click Calculate Payroll.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {runQuery.data && run && (
          <div className="space-y-3">
            <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--ft-text-muted)]">
              Run #{String(run.id)} Breakdown ({String(run.status)})
            </h2>
            <div className="ft-table-wrap">
              <div className="overflow-x-auto">
                <table>
                  <thead>
                    <tr>
                      <th>Employee</th>
                      <th>Status</th>
                      <th>Gross</th>
                      <th>Deductions</th>
                      <th>Net</th>
                      <th>Exceptions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {runQuery.data.items.map((it) => (
                      <tr key={String(it.id)}>
                        <td className="font-semibold">{String(it.fullName)}</td>
                        <td>
                          <Badge variant="default">{String(it.status)}</Badge>
                        </td>
                        <td className="font-mono">₹{String(it.grossSalary)}</td>
                        <td className="font-mono">₹{String(it.totalDeductions)}</td>
                        <td className="font-mono font-semibold">₹{String(it.netSalary)}</td>
                        <td className="text-[11px] text-[var(--ft-secondary)]">
                          {Array.isArray(it.exceptions) && it.exceptions.length
                            ? it.exceptions.join(', ')
                            : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}
