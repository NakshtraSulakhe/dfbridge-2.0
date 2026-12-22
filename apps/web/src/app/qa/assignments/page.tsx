'use client';

import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, Plus, Trash2, X } from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  PageHeader,
  Select,
} from '@dfbridge/ui';
import { AppShell } from '@/components/app-shell';
import { ErrorState, LoadingState } from '@/components/ui-states';
import { useAuthUser } from '@/hooks/use-auth-user';
import { apiFetch } from '@/lib/api-client';

interface AssignmentsResponse {
  assignments: Array<{
    id: number;
    campaign_id: number;
    campaign_name: string | null;
    user_id: number;
    user_name: string | null;
    user_role: string | null;
    assigned_at: string | null;
  }>;
  campaigns: Array<{ id: number; name: string }>;
  qaUsers: Array<{ id: number; full_name: string; role: string }>;
}

interface AssignmentRequestRow {
  id: number;
  requested_by: number;
  requester_name: string | null;
  message: string;
  status: string;
  created_at: string | null;
}

export default function QaAssignmentsPage() {
  const authQuery = useAuthUser();
  const qc = useQueryClient();
  const user = authQuery.data?.user;

  const [campaignId, setCampaignId] = useState('');
  const [userId, setUserId] = useState('');

  const assignQuery = useQuery({
    queryKey: ['qa', 'assignments'],
    queryFn: () => apiFetch<AssignmentsResponse>('/qa/assignments'),
    enabled: Boolean(user),
  });

  const reqQuery = useQuery({
    queryKey: ['qa', 'assignment-requests'],
    queryFn: () => apiFetch<AssignmentRequestRow[]>('/qa/assignment-requests'),
    enabled: Boolean(user),
  });

  const createMutation = useMutation({
    mutationFn: () =>
      apiFetch('/qa/assignments', {
        method: 'POST',
        body: JSON.stringify({ campaignId: Number(campaignId), userId: Number(userId) }),
      }),
    onSuccess: () => {
      setCampaignId('');
      setUserId('');
      qc.invalidateQueries({ queryKey: ['qa', 'assignments'] });
    },
  });

  const removeMutation = useMutation({
    mutationFn: (id: number) => apiFetch(`/qa/assignments/${id}`, { method: 'DELETE' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['qa', 'assignments'] }),
  });

  const resolveMutation = useMutation({
    mutationFn: ({ id, status }: { id: number; status: 'Approved' | 'Rejected' }) =>
      apiFetch(`/qa/assignment-requests/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['qa', 'assignment-requests'] }),
  });

  if (authQuery.isLoading || !user) {
    return (
      <div className="p-6">
        <LoadingState label="Loading QA Assignments..." />
      </div>
    );
  }

  const data = assignQuery.data;
  const requests = reqQuery.data || [];

  return (
    <AppShell user={user}>
      <div className="space-y-6">
        <PageHeader
          title="QA Campaign Assignments"
          subtitle="Assign QA users to campaigns and resolve open assignment requests."
        />

        {assignQuery.isError ? (
          <ErrorState
            message={
              (assignQuery.error as Error)?.message ||
              'You do not have permission to manage QA assignments.'
            }
          />
        ) : data ? (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <Card className="lg:col-span-7">
              <CardHeader>
                <CardTitle className="text-base">Assign QA User to Campaign</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <Select value={campaignId} onChange={(e) => setCampaignId(e.target.value)}>
                    <option value="">Select Campaign</option>
                    {data.campaigns.map((c) => (
                      <option key={c.id} value={String(c.id)}>
                        {c.name}
                      </option>
                    ))}
                  </Select>
                  <Select value={userId} onChange={(e) => setUserId(e.target.value)}>
                    <option value="">Select QA User</option>
                    {data.qaUsers.map((u) => (
                      <option key={u.id} value={String(u.id)}>
                        {u.full_name} ({u.role})
                      </option>
                    ))}
                  </Select>
                  <Button
                    type="button"
                    variant="primary"
                    disabled={!campaignId || !userId || createMutation.isPending}
                    onClick={() => createMutation.mutate()}
                  >
                    <Plus className="mr-1.5 h-3.5 w-3.5" />
                    Assign
                  </Button>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-[var(--ft-border-color)] text-[var(--ft-text-muted)]">
                      <tr>
                        <th className="py-2">Campaign</th>
                        <th className="py-2">QA User</th>
                        <th className="py-2 text-right">Remove</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.assignments.length === 0 ? (
                        <tr>
                          <td colSpan={3} className="py-4 text-center text-[var(--ft-text-muted)]">
                            No campaign QA assignments configured yet.
                          </td>
                        </tr>
                      ) : (
                        data.assignments.map((a) => (
                          <tr key={a.id} className="border-b border-[var(--ft-border-color)]/60">
                            <td className="py-2 font-medium">{a.campaign_name || `#${a.campaign_id}`}</td>
                            <td className="py-2">{a.user_name || `User #${a.user_id}`}</td>
                            <td className="py-2 text-right">
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                onClick={() => removeMutation.mutate(a.id)}
                              >
                                <Trash2 className="h-3.5 w-3.5 text-[var(--ft-danger)]" />
                              </Button>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>

            <Card className="lg:col-span-5">
              <CardHeader>
                <CardTitle className="text-base">Assignment Requests ({requests.length})</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-xs">
                {requests.length === 0 ? (
                  <div className="text-[var(--ft-text-muted)]">No assignment requests found.</div>
                ) : (
                  requests.map((r) => (
                    <div
                      key={r.id}
                      className="space-y-2 rounded-[var(--ft-radius)] bg-[var(--ft-surface)] p-3 shadow-[var(--ft-inset-shadow)]"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-semibold">{r.requester_name || `User #${r.requested_by}`}</span>
                        <Badge
                          variant={
                            r.status === 'Approved'
                              ? 'success'
                              : r.status === 'Rejected'
                                ? 'danger'
                                : 'warning'
                          }
                        >
                          {r.status}
                        </Badge>
                      </div>
                      <p className="text-[var(--ft-text-muted)]">{r.message}</p>
                      {r.status === 'Open' ? (
                        <div className="flex gap-2">
                          <Button
                            type="button"
                            size="sm"
                            variant="accent"
                            onClick={() => resolveMutation.mutate({ id: r.id, status: 'Approved' })}
                          >
                            <Check className="mr-1 h-3 w-3" />
                            Approve
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="danger"
                            onClick={() => resolveMutation.mutate({ id: r.id, status: 'Rejected' })}
                          >
                            <X className="mr-1 h-3 w-3" />
                            Reject
                          </Button>
                        </div>
                      ) : null}
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          </div>
        ) : null}
      </div>
    </AppShell>
  );
}
