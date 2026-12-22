'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Building2, CheckCircle2 } from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  CardContent,
  Input,
  PageHeader,
  Select,
  StatusBadge,
  Textarea,
} from '@dfbridge/ui';
import { AppShell } from '@/components/app-shell';
import { ErrorState, LoadingState } from '@/components/ui-states';
import { useAuthUser } from '@/hooks/use-auth-user';
import { apiFetch } from '@/lib/api-client';

const STATUSES = [
  'New',
  'Contacted',
  'Follow-up Required',
  'Meeting Scheduled',
  'Proposal Sent',
  'Negotiation',
  'Closed Won',
  'Closed Lost',
];

export default function ProspectDetailPage() {
  const params = useParams<{ id: string }>();
  const id = Number(params?.id || 0);
  const auth = useAuthUser();
  const qc = useQueryClient();
  const user = auth.data?.user;

  const [activityStatus, setActivityStatus] = useState('Contacted');
  const [activityComment, setActivityComment] = useState('');
  const [nextFollowUpAt, setNextFollowUpAt] = useState('');
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionMsg, setActionMsg] = useState<string | null>(null);

  const detailQuery = useQuery({
    queryKey: ['sales', 'prospect', id],
    queryFn: () =>
      apiFetch<{
        prospect: Record<string, unknown>;
        activities: Array<Record<string, unknown>>;
      }>(`/sales/prospects/${id}`),
    enabled: !!user && id > 0,
  });

  useEffect(() => {
    const curStatus = detailQuery.data?.prospect?.status;
    if (typeof curStatus === 'string' && curStatus) {
      setActivityStatus(curStatus);
    }
  }, [detailQuery.data?.prospect?.status]);

  const activityMut = useMutation({
    mutationFn: () =>
      apiFetch(`/sales/prospects/${id}/activities`, {
        method: 'POST',
        body: JSON.stringify({
          status: activityStatus,
          comment: activityComment,
          nextFollowUpAt: nextFollowUpAt || null,
        }),
      }),
    onSuccess: () => {
      setActionError(null);
      setActivityComment('');
      qc.invalidateQueries({ queryKey: ['sales', 'prospect', id] });
    },
    onError: (e: Error) => setActionError(e.message),
  });

  const convertMut = useMutation({
    mutationFn: () =>
      apiFetch<{ clientId: number; clientCode?: string }>(`/sales/prospects/${id}/convert`, {
        method: 'POST',
      }),
    onSuccess: (res) => {
      setActionError(null);
      setActionMsg(`Converted to Client #${res.clientId} (${res.clientCode || ''})`);
      qc.invalidateQueries({ queryKey: ['sales', 'prospect', id] });
    },
    onError: (e: Error) => setActionError(e.message),
  });

  if (auth.isLoading) return <LoadingState />;
  if (!user) return null;

  const p = detailQuery.data?.prospect;
  const activities = detailQuery.data?.activities || [];
  const canConvert = user.role !== 'sdr';

  return (
    <AppShell user={user}>
      <div className="space-y-5">
        <Link
          href="/sales/prospects"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--ft-text-muted)] hover:text-[var(--ft-accent)]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Pipeline
        </Link>

        {detailQuery.isLoading ? (
          <LoadingState label="Loading prospect..." />
        ) : detailQuery.isError || !p ? (
          <ErrorState message="Unable to load prospect." />
        ) : (
          <>
            <PageHeader
              title={String(p.company_name)}
              subtitle={`${String(p.website || 'No website')} · Owner: ${String(p.ownerName || '—')} · Manager: ${String(p.managerName || '—')}`}
              badge={<StatusBadge status={String(p.status)} />}
              actions={
                canConvert && String(p.status) === 'Closed Won' && !p.client_id ? (
                  <Button
                    type="button"
                    variant="success"
                    size="sm"
                    loading={convertMut.isPending}
                    onClick={() => convertMut.mutate()}
                  >
                    <Building2 className="h-3.5 w-3.5" />
                    Convert to Client
                  </Button>
                ) : p.client_id ? (
                  <Badge variant="success">
                    <CheckCircle2 className="h-3 w-3" />
                    Client: {String(p.convertedClientCode || `#${p.client_id}`)}
                  </Badge>
                ) : undefined
              }
            />

            {actionError && <ErrorState message={actionError} />}
            {actionMsg && (
              <div
                style={{ borderRadius: 'var(--ft-radius-sm)' }}
                className="border border-[var(--ft-success)]/40 bg-[var(--ft-success-soft)] px-4 py-2.5 text-xs font-semibold text-[var(--ft-success)]"
              >
                {actionMsg}
              </div>
            )}

            <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
              <Card>
                <CardContent className="space-y-2 text-xs">
                  <div className="border-b border-[var(--ft-border-color)] pb-2 font-bold uppercase tracking-wider text-[var(--ft-text-muted)]">
                    Company &amp; Contact
                  </div>
                  <Info label="Industry" value={p.industry} />
                  <Info label="Company Size" value={p.company_size} />
                  <Info label="Country" value={p.country} />
                  <Info label="Contact" value={p.contact_name} />
                  <Info label="Job Title" value={p.contact_job_title} />
                  <Info label="Email" value={p.contact_email} />
                  <Info label="Phone" value={p.contact_phone} />
                  <Info label="Source" value={p.lead_source} />
                  <Info label="Priority" value={p.priority} />
                  <Info label="Opp Size" value={p.expected_opportunity_size} />
                </CardContent>
              </Card>

              <div className="lg:col-span-2 space-y-5">
                <Card>
                  <CardContent>
                    <h2 className="mb-3 text-xs font-bold uppercase tracking-wider text-[var(--ft-text-muted)]">
                      Log Activity &amp; Update Status
                    </h2>
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        activityMut.mutate();
                      }}
                      className="space-y-3"
                    >
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <Select
                          label="Status"
                          value={activityStatus}
                          onChange={(e) => setActivityStatus(e.target.value)}
                          options={STATUSES.map((s) => ({ value: s, label: s }))}
                        />
                        <Input
                          label="Next Follow-up"
                          type="datetime-local"
                          value={nextFollowUpAt}
                          onChange={(e) => setNextFollowUpAt(e.target.value)}
                        />
                      </div>
                      <Textarea
                        required
                        label="Comment / Activity Note *"
                        value={activityComment}
                        onChange={(e) => setActivityComment(e.target.value)}
                        placeholder="Log call, email, meeting, or closure note..."
                      />
                      <Button type="submit" size="sm" loading={activityMut.isPending}>
                        Save Activity
                      </Button>
                    </form>
                  </CardContent>
                </Card>

                <Card>
                  <CardContent className="space-y-3">
                    <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--ft-text-muted)]">
                      Activity Timeline ({activities.length})
                    </h2>
                    <div className="space-y-2 text-xs">
                      {activities.map((a) => (
                        <div
                          key={String(a.id)}
                          className="border-b border-[var(--ft-border-color)]/60 pb-2"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <StatusBadge status={String(a.status || 'Note')} />
                              <span className="font-semibold">
                                {String(a.createdByName || `User #${a.createdBy}`)}
                              </span>
                            </div>
                            <span className="font-mono text-[11px] text-[var(--ft-text-muted)]">
                              {String(a.createdAt)}
                            </span>
                          </div>
                          <p className="mt-1 text-[var(--ft-text)]">{String(a.comment)}</p>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              </div>
            </div>
          </>
        )}
      </div>
    </AppShell>
  );
}

function Info({ label, value }: { label: string; value: unknown }) {
  return (
    <div className="flex justify-between gap-3 border-b border-[var(--ft-border-color)]/50 py-1">
      <span className="text-[var(--ft-text-muted)]">{label}</span>
      <span className="font-semibold text-right">{value ? String(value) : '—'}</span>
    </div>
  );
}
