'use client';

import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Badge, Button, Input, PageHeader } from '@dfbridge/ui';
import { AppShell } from '@/components/app-shell';
import { ErrorState, LoadingState } from '@/components/ui-states';
import { useAuthUser } from '@/hooks/use-auth-user';
import { hrmsService } from '@/services/hrms.service';

export default function DepartmentsPage() {
  const auth = useAuthUser();
  const qc = useQueryClient();
  const user = auth.data?.user;
  const [name, setName] = useState('');

  const query = useQuery({
    queryKey: ['hrms', 'departments'],
    queryFn: () => hrmsService.listDepartments(),
    enabled: !!user,
  });

  const createMut = useMutation({
    mutationFn: () => hrmsService.createDepartment({ name, isActive: true }),
    onSuccess: () => {
      setName('');
      qc.invalidateQueries({ queryKey: ['hrms', 'departments'] });
    },
  });

  if (auth.isLoading) return <LoadingState label="Loading departments..." />;
  if (!user) return null;

  return (
    <AppShell user={user}>
      <div className="space-y-5">
        <PageHeader
          title="Departments"
          subtitle="Manage organizational departments and employee counts"
          actions={
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (name.trim()) createMut.mutate();
              }}
              className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-center"
            >
              <Input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="New department name..."
                className="w-full sm:w-56"
              />
              <Button type="submit" size="sm" disabled={createMut.isPending}>
                Add
              </Button>
            </form>
          }
        />

        {query.isLoading ? (
          <LoadingState />
        ) : query.isError ? (
          <ErrorState message="Failed to load departments." />
        ) : (
          <div className="ft-table-wrap">
            <div className="overflow-x-auto">
              <table>
                <thead>
                  <tr>
                    <th>Department</th>
                    <th>Head</th>
                    <th>Employees</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {query.data?.map((d) => (
                    <tr key={d.id}>
                      <td className="font-semibold">{d.name}</td>
                      <td className="text-[var(--ft-text-muted)]">{d.headName || '—'}</td>
                      <td className="font-mono">{d.employeeCount}</td>
                      <td>
                        <Badge variant={d.isActive ? 'success' : 'default'}>
                          {d.isActive ? 'Active' : 'Inactive'}
                        </Badge>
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
