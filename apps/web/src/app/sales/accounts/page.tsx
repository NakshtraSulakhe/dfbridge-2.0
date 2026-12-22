'use client';

import React from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { Badge, PageHeader } from '@dfbridge/ui';
import { AppShell } from '@/components/app-shell';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui-states';
import { useAuthUser } from '@/hooks/use-auth-user';
import { apiFetch } from '@/lib/api-client';

export default function SalesAccountsPage() {
  const auth = useAuthUser();
  const user = auth.data?.user;

  const query = useQuery({
    queryKey: ['sales', 'accounts'],
    queryFn: () => apiFetch<Array<Record<string, unknown>>>('/sales/accounts'),
    enabled: !!user,
  });

  if (auth.isLoading) return <LoadingState label="Loading sales accounts..." />;
  if (!user) return null;

  return (
    <AppShell user={user}>
      <div className="space-y-5">
        <PageHeader
          title="Sales Accounts (Converted Clients)"
          subtitle="Clients linked via sales_client_ownership with preserved SDR and Manager attribution"
        />

        {query.isLoading ? (
          <LoadingState />
        ) : query.isError ? (
          <ErrorState message="Failed to load accounts." />
        ) : !query.data?.length ? (
          <EmptyState
            title="No converted accounts in scope"
            description="Closed Won prospects converted to clients will appear here."
          />
        ) : (
          <div className="ft-table-wrap">
            <div className="overflow-x-auto">
              <table>
                <thead>
                  <tr>
                    <th>Client Code</th>
                    <th>Client Name</th>
                    <th>Industry</th>
                    <th>Country</th>
                    <th>Owner</th>
                    <th>Manager</th>
                    <th>Source Prospect</th>
                  </tr>
                </thead>
                <tbody>
                  {query.data.map((a) => (
                    <tr key={String(a.id)}>
                      <td>
                        <Badge variant="accent">{String(a.clientCode)}</Badge>
                      </td>
                      <td className="font-semibold">{String(a.name)}</td>
                      <td>{String(a.industry || '—')}</td>
                      <td>{String(a.country || '—')}</td>
                      <td>{String(a.ownerName || '—')}</td>
                      <td>{String(a.managerName || '—')}</td>
                      <td>
                        {a.sourceSalesLeadId ? (
                          <Link
                            href={`/sales/prospects/${a.sourceSalesLeadId}`}
                            className="font-mono text-xs text-[var(--ft-accent)] hover:underline"
                          >
                            #{String(a.sourceSalesLeadId)}
                          </Link>
                        ) : (
                          '—'
                        )}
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
