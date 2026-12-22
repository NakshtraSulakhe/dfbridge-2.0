'use client';

import React from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { Badge, Card, CardContent, PageHeader } from '@dfbridge/ui';
import { AppShell } from '@/components/app-shell';
import { ErrorState, LoadingState } from '@/components/ui-states';
import { useAuthUser } from '@/hooks/use-auth-user';
import { hrmsService } from '@/services/hrms.service';

export default function TeamsPage() {
  const auth = useAuthUser();
  const user = auth.data?.user;

  const query = useQuery({
    queryKey: ['hrms', 'teams'],
    queryFn: () => hrmsService.listTeams(),
    enabled: !!user,
  });

  if (auth.isLoading) return <LoadingState label="Loading teams..." />;
  if (!user) return null;

  return (
    <AppShell user={user}>
      <div className="space-y-5">
        <PageHeader
          title="Teams"
          subtitle="Cross-functional teams, team managers, and member rosters"
        />

        {query.isLoading ? (
          <LoadingState />
        ) : query.isError ? (
          <ErrorState message="Failed to load teams." />
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {query.data?.map((team) => (
              <Card key={team.id}>
                <CardContent className="space-y-3">
                  <div className="flex items-center justify-between gap-2 border-b border-[var(--ft-border-color)] pb-2.5">
                    <div className="min-w-0">
                      <h2 className="truncate text-sm font-bold text-[var(--ft-text)]">
                        {team.teamName}
                      </h2>
                      <p className="truncate text-[11px] text-[var(--ft-text-muted)]">
                        Manager: {team.managerName || '—'} · Dept: {team.departmentName || '—'}
                      </p>
                    </div>
                    <Badge variant="accent">{team.memberCount} members</Badge>
                  </div>
                  <div className="space-y-1.5 text-xs">
                    {team.members.slice(0, 6).map((m) => (
                      <div key={m.userId} className="flex items-center justify-between gap-2">
                        <Link
                          href={`/hr/employees/${m.userId}`}
                          className="truncate font-medium text-[var(--ft-accent)] hover:underline"
                        >
                          {m.fullName}
                        </Link>
                        <span className="shrink-0 text-[11px] text-[var(--ft-text-muted)]">
                          {m.designation || m.memberRole}
                        </span>
                      </div>
                    ))}
                    {team.members.length === 0 && (
                      <p className="text-[11px] text-[var(--ft-text-muted)]">No members assigned.</p>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}
