'use client';

import React, { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, Checkbox, PageHeader } from '@dfbridge/ui';
import { AppShell } from '@/components/app-shell';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui-states';
import { useAuthUser } from '@/hooks/use-auth-user';
import { apiFetch } from '@/lib/api-client';

export default function SalesManagerMapPage() {
  const auth = useAuthUser();
  const qc = useQueryClient();
  const user = auth.data?.user;

  const query = useQuery({
    queryKey: ['sales', 'hierarchy'],
    queryFn: () =>
      apiFetch<{
        directors: Array<{ id: number; fullName: string; email: string }>;
        managers: Array<{ id: number; fullName: string; jobTitle: string | null }>;
        sdrs: Array<{ id: number; fullName: string; jobTitle: string | null }>;
        mappings: Array<{ managerUserId: number; sdrUserId: number }>;
        salesTeams: Array<{ id: number; teamName: string; managerName: string | null; memberCount: number }>;
      }>('/sales/hierarchy'),
    enabled: !!user,
  });

  const [selectedMap, setSelectedMap] = useState<Record<number, number[]>>({});
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!query.data) return;
    const next: Record<number, number[]> = {};
    for (const m of query.data.managers) next[m.id] = [];
    for (const row of query.data.mappings) {
      if (!next[row.managerUserId]) next[row.managerUserId] = [];
      next[row.managerUserId].push(row.sdrUserId);
    }
    setSelectedMap(next);
  }, [query.data]);

  const saveMut = useMutation({
    mutationFn: (payload: { managerUserId: number; sdrUserIds: number[] }) =>
      apiFetch('/sales/hierarchy/manager-map', {
        method: 'PUT',
        body: JSON.stringify(payload),
      }),
    onSuccess: () => {
      setMsg('Manager <-> SDR mapping updated.');
      qc.invalidateQueries({ queryKey: ['sales', 'hierarchy'] });
    },
  });

  if (auth.isLoading) return <LoadingState label="Loading sales hierarchy..." />;
  if (!user) return null;

  const canEdit =
    user.permissions.includes('*') ||
    ['admin', 'director', 'manager_director', 'sales_director'].includes(user.role);

  const toggleSdr = (mgrId: number, sdrId: number) => {
    setSelectedMap((prev) => {
      const cur = prev[mgrId] || [];
      const next = cur.includes(sdrId) ? cur.filter((id) => id !== sdrId) : [...cur, sdrId];
      return { ...prev, [mgrId]: next };
    });
  };

  return (
    <AppShell user={user}>
      <div className="space-y-6">
        <PageHeader
          title="Sales Hierarchy & Manager ↔ SDR Mapping"
          subtitle="Maintain reporting lines for Sales Directors, Sales Managers, SDRs, and Sales Teams"
        />

        {msg && (
          <div
            style={{ borderRadius: 'var(--ft-radius-sm)' }}
            className="border border-[var(--ft-success)]/40 bg-[var(--ft-success-soft)] px-4 py-2 text-xs font-semibold text-[var(--ft-success)]"
          >
            {msg}
          </div>
        )}

        {query.isLoading ? (
          <LoadingState />
        ) : query.isError ? (
          <ErrorState message="Failed to load sales hierarchy." />
        ) : (
          <div className="space-y-6">
            {/* Sales Directors & Sales Teams Summary */}
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
              <Card>
                <CardHeader>
                  <CardTitle>Sales Directors ({query.data?.directors.length ?? 0})</CardTitle>
                </CardHeader>
                <CardContent>
                  {!query.data?.directors.length ? (
                    <EmptyState title="No active Sales Directors" description="No users with the sales_director role are currently active." />
                  ) : (
                    <div className="space-y-2">
                      {query.data.directors.map((d) => (
                        <div
                          key={d.id}
                          style={{ borderRadius: 'var(--ft-radius-sm)' }}
                          className="flex items-center justify-between border border-[var(--ft-border-color)] px-3 py-2 text-xs"
                        >
                          <div>
                            <div className="font-semibold text-[var(--ft-text)]">{d.fullName}</div>
                            <div className="text-[11px] text-[var(--ft-text-muted)]">{d.email}</div>
                          </div>
                          <Badge variant="primary">Director</Badge>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Sales Teams ({query.data?.salesTeams.length ?? 0})</CardTitle>
                </CardHeader>
                <CardContent>
                  {!query.data?.salesTeams.length ? (
                    <EmptyState title="No Sales Teams configured" description="Create a Sales Team in HRMS to see team assignments here." />
                  ) : (
                    <div className="space-y-2">
                      {query.data.salesTeams.map((t) => (
                        <div
                          key={t.id}
                          style={{ borderRadius: 'var(--ft-radius-sm)' }}
                          className="flex items-center justify-between border border-[var(--ft-border-color)] px-3 py-2 text-xs"
                        >
                          <div>
                            <div className="font-semibold text-[var(--ft-text)]">{t.teamName}</div>
                            <div className="text-[11px] text-[var(--ft-text-muted)]">
                              Manager: {t.managerName || 'Unassigned'}
                            </div>
                          </div>
                          <Badge variant="accent">{t.memberCount} members</Badge>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>

            {/* Manager <-> SDR Mapping */}
            <div className="space-y-3">
              <h2 className="text-sm font-bold text-[var(--ft-text)]">
                Manager ↔ SDR Reporting Assignments ({query.data?.managers.length ?? 0} Managers,{' '}
                {query.data?.sdrs.length ?? 0} SDRs)
              </h2>
              {!query.data?.managers.length ? (
                <Card>
                  <CardContent className="space-y-4">
                    <EmptyState
                      title="No active Sales Managers found"
                      description="Assign the sales_manager role to an employee in HRMS to configure Manager ↔ SDR mappings."
                    />
                    {Boolean(query.data?.sdrs.length) && (
                      <div>
                        <div className="mb-2 text-xs font-semibold text-[var(--ft-text-muted)]">
                          Active SDRs ({query.data?.sdrs.length})
                        </div>
                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                          {query.data?.sdrs.map((s) => (
                            <div
                              key={s.id}
                              style={{ borderRadius: 'var(--ft-radius-sm)' }}
                              className="flex items-center justify-between border border-[var(--ft-border-color)] px-3 py-2 text-xs"
                            >
                              <span className="font-medium text-[var(--ft-text)]">{s.fullName}</span>
                              <Badge variant="default">SDR</Badge>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </CardContent>
                </Card>
              ) : (
                <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                  {query.data.managers.map((m) => (
                    <Card key={m.id}>
                      <CardContent className="space-y-3">
                        <div className="flex items-center justify-between border-b border-[var(--ft-border-color)] pb-2">
                          <div>
                            <div className="text-sm font-bold">{m.fullName}</div>
                            <div className="text-[11px] text-[var(--ft-text-muted)]">
                              {m.jobTitle || 'Sales Manager'}
                            </div>
                          </div>
                          <Badge variant="accent">{(selectedMap[m.id] || []).length} SDRs</Badge>
                        </div>

                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                          {query.data?.sdrs.map((s) => (
                            <Checkbox
                              key={s.id}
                              disabled={!canEdit}
                              label={s.fullName}
                              checked={(selectedMap[m.id] || []).includes(s.id)}
                              onChange={() => toggleSdr(m.id, s.id)}
                            />
                          ))}
                        </div>

                        {canEdit && (
                          <div className="pt-2">
                            <Button
                              type="button"
                              size="sm"
                              loading={saveMut.isPending}
                              onClick={() =>
                                saveMut.mutate({
                                  managerUserId: m.id,
                                  sdrUserIds: selectedMap[m.id] || [],
                                })
                              }
                            >
                              Save Mapping
                            </Button>
                          </div>
                        )}
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}
