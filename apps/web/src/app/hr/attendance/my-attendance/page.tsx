'use client';

import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Clock, LogIn, LogOut } from 'lucide-react';
import { Badge, Button, Card, CardContent, PageHeader, StatCard } from '@dfbridge/ui';
import { AppShell } from '@/components/app-shell';
import { ErrorState, LoadingState } from '@/components/ui-states';
import { useAuthUser } from '@/hooks/use-auth-user';
import { apiFetch } from '@/lib/api-client';

export default function MyAttendancePage() {
  const auth = useAuthUser();
  const qc = useQueryClient();
  const user = auth.data?.user;
  const [actionError, setActionError] = useState<string | null>(null);

  const myQuery = useQuery({
    queryKey: ['hrms', 'attendance', 'me'],
    queryFn: () => apiFetch<Record<string, unknown>>('/hrms/attendance/me'),
    enabled: !!user,
  });

  const punchInMut = useMutation({
    mutationFn: () => apiFetch('/hrms/attendance/punch-in', { method: 'POST' }),
    onSuccess: () => {
      setActionError(null);
      qc.invalidateQueries({ queryKey: ['hrms', 'attendance'] });
    },
    onError: (err: Error) => setActionError(err.message),
  });

  const punchOutMut = useMutation({
    mutationFn: () => apiFetch('/hrms/attendance/punch-out', { method: 'POST' }),
    onSuccess: () => {
      setActionError(null);
      qc.invalidateQueries({ queryKey: ['hrms', 'attendance'] });
    },
    onError: (err: Error) => setActionError(err.message),
  });

  if (auth.isLoading) return <LoadingState label="Loading my attendance..." />;
  if (!user) return null;

  const data = myQuery.data as Record<string, unknown> | undefined;
  const today = (data?.today as Record<string, unknown> | null) ?? null;
  const shift = (data?.shift as Record<string, unknown> | null) ?? null;
  const isOpen = !!today?.punchIn && !today?.punchOut;

  return (
    <AppShell user={user}>
      <div className="space-y-6">
        <PageHeader
          title="My Attendance"
          subtitle={`Work Date: ${String(data?.todayDate || '—')} · Timezone: ${String(data?.timezone || 'Asia/Kolkata')}`}
          actions={
            !isOpen ? (
              <Button
                type="button"
                variant="accent"
                size="md"
                onClick={() => punchInMut.mutate()}
                disabled={punchInMut.isPending}
              >
                <LogIn className="h-4 w-4" />
                {punchInMut.isPending ? 'Punching In...' : 'Punch In'}
              </Button>
            ) : (
              <Button
                type="button"
                variant="danger"
                size="md"
                onClick={() => punchOutMut.mutate()}
                disabled={punchOutMut.isPending}
              >
                <LogOut className="h-4 w-4" />
                {punchOutMut.isPending ? 'Punching Out...' : 'Punch Out'}
              </Button>
            )
          }
        />

        {actionError && <ErrorState message={actionError} />}

        {myQuery.isLoading ? (
          <LoadingState />
        ) : (
          <>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <StatCard
                label="Assigned Shift"
                value={shift ? `${shift.name}` : 'Default'}
                subtext={shift ? `${shift.startTime} - ${shift.endTime}` : undefined}
                accentColor="primary"
              />
              <StatCard
                label="Today's Status"
                value={String(today?.status || 'Not Punched In')}
                accentColor="accent"
              />
              <StatCard
                label="First Punch In"
                value={today?.punchIn ? String(today.punchIn).slice(11, 19) : '—'}
                accentColor="secondary"
              />
              <StatCard
                label="Working / Break"
                value={`${today?.workingMinutes ?? 0}m / ${today?.breakMinutes ?? 0}m`}
                accentColor="primary"
              />
            </div>

            <Card>
              <CardContent className="space-y-3">
                <h2 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[var(--ft-text-muted)]">
                  <Clock className="h-3.5 w-3.5 text-[var(--ft-accent)]" />
                  Recent Attendance History
                </h2>
                <div className="ft-table-wrap">
                  <div className="overflow-x-auto">
                    <table>
                      <thead>
                        <tr>
                          <th>Date</th>
                          <th>Shift</th>
                          <th>In</th>
                          <th>Out</th>
                          <th>Work (min)</th>
                          <th>Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {((data?.history as Array<Record<string, unknown>>) || []).map((h) => (
                          <tr key={String(h.workDate)}>
                            <td className="font-mono">{String(h.workDate)}</td>
                            <td>{String(h.shiftName || '—')}</td>
                            <td className="font-mono">
                              {h.punchIn ? String(h.punchIn).slice(11, 19) : '—'}
                            </td>
                            <td className="font-mono">
                              {h.punchOut ? String(h.punchOut).slice(11, 19) : '—'}
                            </td>
                            <td className="font-mono">{String(h.workingMinutes ?? 0)}</td>
                            <td>
                              <Badge variant={h.status === 'Present' ? 'success' : 'default'}>
                                {String(h.status)}
                              </Badge>
                            </td>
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
