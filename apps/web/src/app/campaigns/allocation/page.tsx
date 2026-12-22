'use client';

import React, { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Checkbox,
  PageHeader,
  Select,
} from '@dfbridge/ui';
import { AppShell } from '@/components/app-shell';
import { ErrorState, LoadingState } from '@/components/ui-states';
import { useAuthUser } from '@/hooks/use-auth-user';
import { apiFetch } from '@/lib/api-client';

export default function CampaignAllocationPage() {
  const auth = useAuthUser();
  const qc = useQueryClient();
  const user = auth.data?.user;

  const [campaignId, setCampaignId] = useState('');
  const [teamIds, setTeamIds] = useState<number[]>([]);
  const [userIds, setUserIds] = useState<number[]>([]);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const campaignsQuery = useQuery({
    queryKey: ['campaigns', 'alloc-list'],
    queryFn: () =>
      apiFetch<{ items: Array<{ id: number; name: string; code: string }> }>('/campaigns?perPage=100'),
    enabled: !!user,
  });

  const allocQuery = useQuery({
    queryKey: ['campaigns', 'allocation', campaignId],
    queryFn: () =>
      apiFetch<{
        teamIds: number[];
        userIds: number[];
        dailyTargets: Array<{ id: number; targetDate: string; dailyTarget: number; notes: string | null }>;
        availableTeams: Array<{ id: number; name: string }>;
        availableUsers: Array<{ id: number; fullName: string; role: string }>;
      }>(`/campaigns/${campaignId}/allocation`),
    enabled: !!user && !!campaignId,
  });

  useEffect(() => {
    if (allocQuery.data) {
      setTeamIds(allocQuery.data.teamIds || []);
      setUserIds(allocQuery.data.userIds || []);
    }
  }, [allocQuery.data]);

  const saveMut = useMutation({
    mutationFn: () =>
      apiFetch(`/campaigns/${campaignId}/allocation`, {
        method: 'PUT',
        body: JSON.stringify({ teamIds, userIds }),
      }),
    onSuccess: () => {
      setErr(null);
      setMsg('Campaign allocation updated.');
      qc.invalidateQueries({ queryKey: ['campaigns', 'allocation', campaignId] });
    },
    onError: (e: Error) => setErr(e.message),
  });

  if (auth.isLoading) return <LoadingState label="Loading allocation..." />;
  if (!user) return null;

  const toggle = (list: number[], setList: (v: number[]) => void, id: number) => {
    setList(list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);
  };

  return (
    <AppShell user={user}>
      <div className="min-w-0 w-full max-w-full space-y-5">
        <PageHeader
          title="Campaign Allocation"
          subtitle="Assign Teams (team_campaigns) and Operations Users (operations_campaign_assignments)"
        />

        {msg && (
          <div
            style={{ borderRadius: 'var(--ft-radius-sm)' }}
            className="border border-[var(--ft-success)]/40 bg-[var(--ft-success-soft)] px-4 py-2 text-xs font-semibold text-[var(--ft-success)]"
          >
            {msg}
          </div>
        )}
        {err && (
          <div
            style={{ borderRadius: 'var(--ft-radius-sm)' }}
            className="border border-[var(--ft-danger)]/40 bg-[var(--ft-danger-soft)] px-4 py-2 text-xs font-semibold text-[var(--ft-danger)]"
          >
            {err}
          </div>
        )}

        <Card>
          <CardContent>
            <Select
              label="Select Campaign"
              value={campaignId}
              onChange={(e) => {
                setCampaignId(e.target.value);
                setMsg(null);
                setErr(null);
              }}
              options={[
                { value: '', label: '-- Choose a Campaign --' },
                ...(campaignsQuery.data?.items || []).map((c) => ({
                  value: String(c.id),
                  label: `${c.code} — ${c.name}`,
                })),
              ]}
            />
          </CardContent>
        </Card>

        {campaignId && (
          <>
            {allocQuery.isLoading ? (
              <LoadingState />
            ) : allocQuery.isError ? (
              <ErrorState message="Failed to load allocation (requires Admin or Operations Manager/Director)." />
            ) : (
              <div className="space-y-5">
                <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                  <Card>
                    <CardHeader>
                      <CardTitle>Team Assignments ({teamIds.length})</CardTitle>
                    </CardHeader>
                    <CardContent className="grid grid-cols-1 gap-2 sm:grid-cols-2 max-h-80 overflow-y-auto">
                      {(allocQuery.data?.availableTeams || []).map((t) => (
                        <Checkbox
                          key={t.id}
                          label={t.name}
                          checked={teamIds.includes(t.id)}
                          onChange={() => toggle(teamIds, setTeamIds, t.id)}
                        />
                      ))}
                    </CardContent>
                  </Card>

                  <Card>
                    <CardHeader>
                      <CardTitle>Individual Operations Assignments ({userIds.length})</CardTitle>
                    </CardHeader>
                    <CardContent className="grid grid-cols-1 gap-2 sm:grid-cols-2 max-h-80 overflow-y-auto">
                      {(allocQuery.data?.availableUsers || []).map((u) => (
                        <Checkbox
                          key={u.id}
                          label={`${u.fullName} (${u.role})`}
                          checked={userIds.includes(u.id)}
                          onChange={() => toggle(userIds, setUserIds, u.id)}
                        />
                      ))}
                    </CardContent>
                  </Card>
                </div>

                <div className="flex justify-end">
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    loading={saveMut.isPending}
                    onClick={() => saveMut.mutate()}
                  >
                    Save Allocation
                  </Button>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </AppShell>
  );
}
