'use client';

import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Badge, Button, Card, CardContent, Input, PageHeader } from '@dfbridge/ui';
import { AppShell } from '@/components/app-shell';
import { LoadingState } from '@/components/ui-states';
import { useAuthUser } from '@/hooks/use-auth-user';
import { apiFetch } from '@/lib/api-client';

export default function ShiftsPage() {
  const auth = useAuthUser();
  const qc = useQueryClient();
  const user = auth.data?.user;

  const [form, setForm] = useState({
    name: '',
    startTime: '09:00',
    endTime: '18:00',
    graceMinutes: 10,
  });

  const shiftsQuery = useQuery({
    queryKey: ['hrms', 'shifts'],
    queryFn: () => apiFetch<Array<Record<string, unknown>>>('/hrms/shifts'),
    enabled: !!user,
  });

  const createMut = useMutation({
    mutationFn: () => apiFetch('/hrms/shifts', { method: 'POST', body: JSON.stringify(form) }),
    onSuccess: () => {
      setForm({ ...form, name: '' });
      qc.invalidateQueries({ queryKey: ['hrms', 'shifts'] });
    },
  });

  if (auth.isLoading) return <LoadingState />;
  if (!user) return null;

  return (
    <AppShell user={user}>
      <div className="space-y-6">
        <PageHeader
          title="Shifts"
          subtitle="General, Morning, Evening, and Overnight shifts with configurable grace periods"
        />

        <Card>
          <CardContent>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                createMut.mutate();
              }}
              className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5 items-end"
            >
              <Input
                required
                label="Shift Name *"
                placeholder="Morning Shift"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
              <Input
                label="Start Time"
                type="time"
                value={form.startTime}
                onChange={(e) => setForm({ ...form, startTime: e.target.value })}
              />
              <Input
                label="End Time"
                type="time"
                value={form.endTime}
                onChange={(e) => setForm({ ...form, endTime: e.target.value })}
              />
              <Input
                label="Grace (min)"
                type="number"
                min={0}
                max={120}
                value={form.graceMinutes}
                onChange={(e) => setForm({ ...form, graceMinutes: Number(e.target.value) })}
              />
              <Button type="submit" disabled={createMut.isPending} className="w-full">
                Create Shift
              </Button>
            </form>
          </CardContent>
        </Card>

        <div className="ft-table-wrap">
          <div className="overflow-x-auto">
            <table>
              <thead>
                <tr>
                  <th>Shift</th>
                  <th>Start</th>
                  <th>End</th>
                  <th>Grace</th>
                  <th>Overnight</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {shiftsQuery.data?.map((s) => (
                  <tr key={String(s.id)}>
                    <td className="font-semibold">{String(s.name)}</td>
                    <td className="font-mono">{String(s.startTime)}</td>
                    <td className="font-mono">{String(s.endTime)}</td>
                    <td className="font-mono">{String(s.graceMinutes)}m</td>
                    <td>
                      <Badge variant={s.isOvernight ? 'secondary' : 'default'}>
                        {s.isOvernight ? 'Yes' : 'No'}
                      </Badge>
                    </td>
                    <td>
                      <Badge variant={s.active ? 'success' : 'default'}>
                        {s.active ? 'Active' : 'Inactive'}
                      </Badge>
                    </td>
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
