'use client';

import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Badge, Button, Card, CardContent, DatePicker, Input, PageHeader, Select } from '@dfbridge/ui';
import { AppShell } from '@/components/app-shell';
import { LoadingState } from '@/components/ui-states';
import { useAuthUser } from '@/hooks/use-auth-user';
import { apiFetch } from '@/lib/api-client';

export default function CorrectionsPage() {
  const auth = useAuthUser();
  const qc = useQueryClient();
  const user = auth.data?.user;

  const [workDate, setWorkDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [correctionType, setCorrectionType] = useState('Forgot Punch Out');
  const [reason, setReason] = useState('');

  const listQuery = useQuery({
    queryKey: ['hrms', 'corrections'],
    queryFn: () => apiFetch<Array<Record<string, unknown>>>('/hrms/attendance/corrections'),
    enabled: !!user,
  });

  const submitMut = useMutation({
    mutationFn: () =>
      apiFetch('/hrms/attendance/corrections', {
        method: 'POST',
        body: JSON.stringify({ workDate, correctionType, reason }),
      }),
    onSuccess: () => {
      setReason('');
      qc.invalidateQueries({ queryKey: ['hrms', 'corrections'] });
    },
  });

  const reviewMut = useMutation({
    mutationFn: ({ id, decision }: { id: number; decision: 'Approved' | 'Rejected' }) =>
      apiFetch(`/hrms/attendance/corrections/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ decision }),
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['hrms', 'corrections'] }),
  });

  if (auth.isLoading) return <LoadingState />;
  if (!user) return null;

  const isHr =
    user.permissions.includes('*') || user.permissions.includes('hr.attendance_admin');

  return (
    <AppShell user={user}>
      <div className="space-y-6">
        <PageHeader
          title="Attendance Corrections"
          subtitle="Submit and review missed punch or biometric correction requests"
        />

        <Card>
          <CardContent>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                submitMut.mutate();
              }}
              className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4 items-end"
            >
              <DatePicker
                label="Work Date"
                value={workDate}
                clearable={false}
                onChange={(v) => setWorkDate(v)}
              />
              <Select
                label="Correction Type"
                value={correctionType}
                onChange={(e) => setCorrectionType(e.target.value)}
              >
                <option value="Forgot Punch In">Forgot Punch In</option>
                <option value="Forgot Punch Out">Forgot Punch Out</option>
                <option value="Biometric Failure">Biometric Failure</option>
                <option value="Wrong Classification">Wrong Classification</option>
              </Select>
              <Input
                required
                label="Reason"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Reason for correction..."
              />
              <Button type="submit" disabled={submitMut.isPending} className="w-full">
                Submit Request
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
                {listQuery.data?.map((c) => (
                  <tr key={String(c.id)}>
                    <td className="font-semibold">{String(c.employeeName)}</td>
                    <td className="font-mono">{String(c.work_date).slice(0, 10)}</td>
                    <td>{String(c.correction_type)}</td>
                    <td>{String(c.reason)}</td>
                    <td>
                      <Badge
                        variant={
                          c.status === 'Approved'
                            ? 'success'
                            : c.status === 'Rejected'
                              ? 'danger'
                              : 'warning'
                        }
                      >
                        {String(c.status)}
                      </Badge>
                    </td>
                    {isHr && (
                      <td className="space-x-2">
                        {c.status === 'Pending' && (
                          <>
                            <Button
                              type="button"
                              variant="accent"
                              size="sm"
                              onClick={() =>
                                reviewMut.mutate({ id: Number(c.id), decision: 'Approved' })
                              }
                            >
                              Approve
                            </Button>
                            <Button
                              type="button"
                              variant="danger"
                              size="sm"
                              onClick={() =>
                                reviewMut.mutate({ id: Number(c.id), decision: 'Rejected' })
                              }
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
