'use client';

import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Badge, Button, Input, PageHeader } from '@dfbridge/ui';
import { AppShell } from '@/components/app-shell';
import { ErrorState, LoadingState } from '@/components/ui-states';
import { useAuthUser } from '@/hooks/use-auth-user';
import { hrmsService } from '@/services/hrms.service';

export default function DesignationsPage() {
  const auth = useAuthUser();
  const qc = useQueryClient();
  const user = auth.data?.user;
  const [name, setName] = useState('');

  const query = useQuery({
    queryKey: ['hrms', 'designations'],
    queryFn: () => hrmsService.listDesignations(),
    enabled: !!user,
  });

  const createMut = useMutation({
    mutationFn: () => hrmsService.createDesignation({ name, isActive: true }),
    onSuccess: () => {
      setName('');
      qc.invalidateQueries({ queryKey: ['hrms', 'designations'] });
    },
  });

  if (auth.isLoading) return <LoadingState label="Loading designations..." />;
  if (!user) return null;

  return (
    <AppShell user={user}>
      <div className="space-y-5">
        <PageHeader
          title="Designations"
          subtitle="Manage job titles and department associations"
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
                placeholder="New designation..."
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
          <ErrorState message="Failed to load designations." />
        ) : (
          <div className="ft-table-wrap">
            <div className="overflow-x-auto">
              <table>
                <thead>
                  <tr>
                    <th>Designation</th>
                    <th>Department</th>
                    <th>Employees</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {query.data?.map((g) => (
                    <tr key={g.id}>
                      <td className="font-semibold">{g.name}</td>
                      <td className="text-[var(--ft-text-muted)]">{g.departmentName || '—'}</td>
                      <td className="font-mono">{g.employeeCount}</td>
                      <td>
                        <Badge variant={g.isActive ? 'success' : 'default'}>
                          {g.isActive ? 'Active' : 'Inactive'}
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
