'use client';

import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { PageHeader } from '@dfbridge/ui';
import { AppShell } from '@/components/app-shell';
import { ErrorState, LoadingState } from '@/components/ui-states';
import { useAuthUser } from '@/hooks/use-auth-user';
import { hrmsService } from '@/services/hrms.service';

export default function JobFunctionsPage() {
  const auth = useAuthUser();
  const user = auth.data?.user;

  const query = useQuery({
    queryKey: ['hrms', 'job-functions'],
    queryFn: () => hrmsService.listJobFunctions(),
    enabled: !!user,
  });

  if (auth.isLoading) return <LoadingState label="Loading job functions..." />;
  if (!user) return null;

  return (
    <AppShell user={user}>
      <div className="space-y-5">
        <PageHeader
          title="Job Functions"
          subtitle="Operational & functional classifications separate from individual designations"
        />

        {query.isLoading ? (
          <LoadingState />
        ) : query.isError ? (
          <ErrorState message="Failed to load job functions." />
        ) : (
          <div className="ft-table-wrap">
            <div className="overflow-x-auto">
              <table>
                <thead>
                  <tr>
                    <th>Code</th>
                    <th>Job Function</th>
                    <th>Description</th>
                    <th>Employees</th>
                  </tr>
                </thead>
                <tbody>
                  {query.data?.map((jf) => (
                    <tr key={jf.id}>
                      <td className="font-mono text-xs text-[var(--ft-accent)]">{jf.code}</td>
                      <td className="font-semibold">{jf.name}</td>
                      <td className="text-[var(--ft-text-muted)]">{jf.description || '—'}</td>
                      <td className="font-mono">{jf.employeeCount}</td>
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
