'use client';

import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Badge, Button, Card, CardContent, DatePicker, Input, PageHeader, Select, StatCard } from '@dfbridge/ui';
import { AppShell } from '@/components/app-shell';
import { ErrorState, LoadingState } from '@/components/ui-states';
import { useAuthUser } from '@/hooks/use-auth-user';
import { apiFetch } from '@/lib/api-client';

export default function LeavesPage() {
  const auth = useAuthUser();
  const qc = useQueryClient();
  const user = auth.data?.user;

  const [leaveDate, setLeaveDate] = useState('');
  const [leaveType, setLeaveType] = useState<'Paid Leave' | 'Unpaid Leave'>('Paid Leave');
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);

  const balQuery = useQuery({
    queryKey: ['hrms', 'leaves', 'balance'],
    queryFn: () => apiFetch<Record<string, unknown>>('/hrms/leaves/balance'),
    enabled: !!user,
  });

  const listQuery = useQuery({
    queryKey: ['hrms', 'leaves', 'list'],
    queryFn: () => apiFetch<Array<Record<string, unknown>>>('/hrms/leaves'),
    enabled: !!user,
  });

  const applyMut = useMutation({
    mutationFn: () =>
      apiFetch('/hrms/leaves', {
        method: 'POST',
        body: JSON.stringify({ leaveDate, leaveType, reason }),
      }),
    onSuccess: () => {
      setError(null);
      setReason('');
      qc.invalidateQueries({ queryKey: ['hrms', 'leaves'] });
    },
    onError: (err: Error) => setError(err.message),
  });

  const reviewMut = useMutation({
    mutationFn: ({ id, action }: { id: number; action: 'approve' | 'reject' }) =>
      apiFetch(`/hrms/leaves/${id}/${action}`, { method: 'PATCH', body: JSON.stringify({}) }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['hrms', 'leaves'] }),
  });

  if (auth.isLoading) return <LoadingState />;
  if (!user) return null;

  const bal = balQuery.data;
  const isHr =
    user.permissions.includes('*') || user.permissions.includes('hr.attendance_admin');

  return (
    <AppShell user={user}>
      <div className="space-y-6">
        <PageHeader
          title="Leaves & Balance"
          subtitle="Policy-driven paid leave eligibility, accruals, and attendance synchronization"
        />

        {bal && (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <StatCard label="Entitled" value={Number(bal.entitled ?? 0)} accentColor="primary" />
            <StatCard label="Taken" value={Number(bal.taken ?? 0)} accentColor="secondary" />
            <StatCard label="Pending" value={Number(bal.pending ?? 0)} accentColor="secondary" />
            <StatCard label="Available Balance" value={Number(bal.available ?? 0)} accentColor="accent" />
          </div>
        )}

        {error && <ErrorState message={error} />}

        <Card>
          <CardContent>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                applyMut.mutate();
              }}
              className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4 items-end"
            >
              <DatePicker
                label="Leave Date *"
                value={leaveDate}
                onChange={(v) => setLeaveDate(v)}
              />
              <Select
                label="Leave Type"
                value={leaveType}
                onChange={(e) => setLeaveType(e.target.value as 'Paid Leave' | 'Unpaid Leave')}
              >
                <option value="Paid Leave">Paid Leave</option>
                <option value="Unpaid Leave">Unpaid Leave</option>
              </Select>
              <Input
                required
                label="Reason *"
                placeholder="Reason..."
                value={reason}
                onChange={(e) => setReason(e.target.value)}
              />
              <Button type="submit" disabled={applyMut.isPending} className="w-full">
                Apply Leave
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
                  <th>Date</th>
                  <th>Type</th>
                  <th>Reason</th>
                  <th>Status</th>
                  {isHr && <th>Actions</th>}
                </tr>
              </thead>
              <tbody>
                {listQuery.data?.map((l) => (
                  <tr key={String(l.id)}>
                    <td className="font-semibold">{String(l.employeeName)}</td>
                    <td className="font-mono">{String(l.leaveDate)}</td>
                    <td>{String(l.leaveType)}</td>
                    <td>{String(l.reason)}</td>
                    <td>
                      <Badge
                        variant={
                          l.status === 'Approved'
                            ? 'success'
                            : l.status === 'Rejected'
                              ? 'danger'
                              : 'warning'
                        }
                      >
                        {String(l.status)}
                      </Badge>
                    </td>
                    {isHr && (
                      <td className="space-x-2">
                        {l.status === 'Pending' && (
                          <>
                            <Button
                              type="button"
                              variant="accent"
                              size="sm"
                              onClick={() => reviewMut.mutate({ id: Number(l.id), action: 'approve' })}
                            >
                              Approve
                            </Button>
                            <Button
                              type="button"
                              variant="danger"
                              size="sm"
                              onClick={() => reviewMut.mutate({ id: Number(l.id), action: 'reject' })}
                            >
                              Reject
                            </Button>
                          </>
                        )}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
