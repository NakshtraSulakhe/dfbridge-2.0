'use client';

import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Badge, Button, Card, CardContent, DatePicker, Input, PageHeader } from '@dfbridge/ui';
import { AppShell } from '@/components/app-shell';
import { LoadingState } from '@/components/ui-states';
import { useAuthUser } from '@/hooks/use-auth-user';
import { apiFetch } from '@/lib/api-client';

export default function LoansAndBonusesPage() {
  const auth = useAuthUser();
  const qc = useQueryClient();
  const user = auth.data?.user;

  const [loanForm, setLoanForm] = useState({
    userId: '',
    totalAmount: '',
    emiAmount: '',
    startDate: new Date().toISOString().slice(0, 10),
    purpose: '',
  });

  const loansQuery = useQuery({
    queryKey: ['hrms', 'loans'],
    queryFn: () => apiFetch<Array<Record<string, unknown>>>('/hrms/loans'),
    enabled: !!user,
  });

  const bonusesQuery = useQuery({
    queryKey: ['hrms', 'bonuses'],
    queryFn: () => apiFetch<Array<Record<string, unknown>>>('/hrms/bonuses'),
    enabled: !!user,
  });

  const createLoanMut = useMutation({
    mutationFn: () =>
      apiFetch('/hrms/loans', {
        method: 'POST',
        body: JSON.stringify({
          userId: Number(loanForm.userId),
          totalAmount: Number(loanForm.totalAmount),
          emiAmount: Number(loanForm.emiAmount),
          startDate: loanForm.startDate,
          purpose: loanForm.purpose,
        }),
      }),
    onSuccess: () => {
      setLoanForm({ ...loanForm, userId: '', totalAmount: '', emiAmount: '', purpose: '' });
      qc.invalidateQueries({ queryKey: ['hrms', 'loans'] });
    },
  });

  const settleMut = useMutation({
    mutationFn: (id: number) => apiFetch(`/hrms/loans/${id}/settle`, { method: 'POST' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['hrms', 'loans'] }),
  });

  if (auth.isLoading) return <LoadingState />;
  if (!user) return null;

  return (
    <AppShell user={user}>
      <div className="space-y-6">
        <PageHeader
          title="Loans, EMIs & Bonuses"
          subtitle="Manage employee loans, monthly EMI deductions, settlements, and bonuses"
        />

        <Card>
          <CardContent>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                createLoanMut.mutate();
              }}
              className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6 items-end"
            >
              <Input
                required
                label="User ID *"
                type="number"
                value={loanForm.userId}
                onChange={(e) => setLoanForm({ ...loanForm, userId: e.target.value })}
              />
              <Input
                required
                label="Principal *"
                type="number"
                value={loanForm.totalAmount}
                onChange={(e) => setLoanForm({ ...loanForm, totalAmount: e.target.value })}
              />
              <Input
                required
                label="Monthly EMI *"
                type="number"
                value={loanForm.emiAmount}
                onChange={(e) => setLoanForm({ ...loanForm, emiAmount: e.target.value })}
              />
              <DatePicker
                label="Start Date"
                value={loanForm.startDate}
                clearable={false}
                onChange={(v) => setLoanForm({ ...loanForm, startDate: v })}
              />
              <Input
                label="Purpose"
                value={loanForm.purpose}
                onChange={(e) => setLoanForm({ ...loanForm, purpose: e.target.value })}
              />
              <Button type="submit" disabled={createLoanMut.isPending} className="w-full">
                Create Loan
              </Button>
            </form>
          </CardContent>
        </Card>

        <div className="ft-table-wrap">
          <div className="overflow-x-auto">
            <table>
              <thead>
                <tr>
                  <th>Employee</th>
                  <th>Principal</th>
                  <th>Remaining</th>
                  <th>EMI</th>
                  <th>Start</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {loansQuery.data?.map((l) => (
                  <tr key={String(l.id)}>
                    <td className="font-semibold">{String(l.employeeName)}</td>
                    <td className="font-mono">₹{String(l.totalAmount)}</td>
                    <td className="font-mono">₹{String(l.remainingAmount)}</td>
                    <td className="font-mono">₹{String(l.emiAmount)}</td>
                    <td className="font-mono">{String(l.startDate)}</td>
                    <td>
                      <Badge variant={Number(l.active) === 1 ? 'accent' : 'default'}>
                        {String(l.status)}
                      </Badge>
                    </td>
                    <td>
                      {Number(l.active) === 1 && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => settleMut.mutate(Number(l.id))}
                        >
                          Settle
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
                {!loansQuery.data?.length && (
                  <tr>
                    <td colSpan={7} className="py-6 text-center text-[var(--ft-text-muted)]">
                      No employee loans recorded.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        <Card>
          <CardContent>
            <h2 className="mb-3 text-xs font-bold uppercase tracking-wider text-[var(--ft-text-muted)]">
              Recent Bonuses ({bonusesQuery.data?.length ?? 0})
            </h2>
            {!bonusesQuery.data?.length ? (
              <p className="text-xs text-[var(--ft-text-muted)]">No bonuses recorded yet.</p>
            ) : (
              <div className="space-y-1.5 text-xs">
                {bonusesQuery.data.map((b) => (
                  <div
                    key={String(b.id)}
                    className="flex justify-between border-b border-[var(--ft-border-color)]/60 py-1.5"
                  >
                    <span>
                      {String(b.employeeName)} ({String(b.year)}-{String(b.month)})
                    </span>
                    <span className="font-mono font-semibold text-[var(--ft-accent)]">
                      ₹{String(b.amount)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
