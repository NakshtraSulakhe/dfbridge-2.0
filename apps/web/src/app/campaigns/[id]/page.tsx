'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Download, Upload } from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  PageHeader,
  Select,
  StatusBadge,
  Textarea,
} from '@dfbridge/ui';
import { AppShell } from '@/components/app-shell';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui-states';
import { useAuthUser } from '@/hooks/use-auth-user';
import { apiFetch } from '@/lib/api-client';

const STATUSES = ['Draft', 'Active', 'Live', 'Pause', 'Complete'];

export default function CampaignDetailPage() {
  const params = useParams<{ id: string }>();
  const id = Number(params?.id || 0);
  const auth = useAuthUser();
  const qc = useQueryClient();
  const user = auth.data?.user;

  const [noteText, setNoteText] = useState('');
  const [deliveryFormat, setDeliveryFormat] = useState('');
  const [deliveryFormatOther, setDeliveryFormatOther] = useState('');
  const [deliveryNotes, setDeliveryNotes] = useState('');
  const [deliveryFile, setDeliveryFile] = useState<File | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const deliveryQuery = useQuery({
    queryKey: ['campaigns', 'delivery-files', id],
    queryFn: () =>
      apiFetch<{
        can_upload: boolean;
        delivery_summary: { pending: number; delivered: number; accepted: number; rejected: number };
        items: Array<{
          id: number;
          file_name: string;
          file_type: string;
          format: string | null;
          notes: string;
          uploader_name: string;
          created_at: string | null;
          exists_on_disk: boolean;
          download_url: string;
        }>;
      }>(`/campaigns/${id}/delivery-files`),
    enabled: !!user && id > 0,
  });

  const uploadDeliveryMut = useMutation({
    mutationFn: async () => {
      if (!deliveryFile) throw new Error('Select a delivery file');
      const fd = new FormData();
      fd.append('file', deliveryFile);
      if (deliveryFormat) fd.append('format', deliveryFormat);
      if (deliveryFormatOther) fd.append('delivery_format_other', deliveryFormatOther);
      if (deliveryNotes) fd.append('notes', deliveryNotes);
      return apiFetch(`/campaigns/${id}/delivery-files`, { method: 'POST', body: fd });
    },
    onSuccess: () => {
      setDeliveryFile(null);
      setDeliveryNotes('');
      setMsg('Delivery file uploaded.');
      setErr(null);
      qc.invalidateQueries({ queryKey: ['campaigns', 'delivery-files', id] });
    },
    onError: (e) => setErr((e as Error)?.message || 'Upload failed'),
  });

  const detailQuery = useQuery({
    queryKey: ['campaigns', 'detail', id],
    queryFn: () =>
      apiFetch<{
        campaign: Record<string, unknown>;
        notes: Array<Record<string, unknown>>;
        additionalFiles: Array<Record<string, unknown>>;
        leadStats: {
          total: number;
          pendingQa: number;
          approved: number;
          rejected: number;
          clientDelivered: number;
          clientAccepted: number;
        };
        canViewFinancials: boolean;
        canManageCampaigns: boolean;
      }>(`/campaigns/${id}`),
    enabled: !!user && id > 0,
  });

  const statusMut = useMutation({
    mutationFn: (nextStatus: string) =>
      apiFetch(`/campaigns/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus }),
      }),
    onSuccess: () => {
      setErr(null);
      setMsg('Campaign status updated.');
      qc.invalidateQueries({ queryKey: ['campaigns'] });
    },
    onError: (e: Error) => setErr(e.message),
  });

  const noteMut = useMutation({
    mutationFn: () =>
      apiFetch(`/campaigns/${id}/notes`, {
        method: 'POST',
        body: JSON.stringify({ noteText }),
      }),
    onSuccess: () => {
      setErr(null);
      setNoteText('');
      qc.invalidateQueries({ queryKey: ['campaigns', 'detail', id] });
    },
    onError: (e: Error) => setErr(e.message),
  });

  if (auth.isLoading) return <LoadingState />;
  if (!user) return null;

  const c = detailQuery.data?.campaign;
  const stats = detailQuery.data?.leadStats;
  const notes = detailQuery.data?.notes || [];
  const files = detailQuery.data?.additionalFiles || [];

  return (
    <AppShell user={user}>
      <div className="min-w-0 w-full max-w-full space-y-5">
        <Link
          href="/campaigns/list"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--ft-text-muted)] hover:text-[var(--ft-accent)]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Campaigns
        </Link>

        {detailQuery.isLoading ? (
          <LoadingState label="Loading campaign..." />
        ) : detailQuery.isError || !c ? (
          <ErrorState message="Campaign not found or access denied." />
        ) : (
          <>
            <PageHeader
              title={String(c.name)}
              subtitle={`${String(c.code || '')} · Client ${String(c.clientCode || '—')}${detailQuery.data?.canViewFinancials && c.clientName ? ` (${String(c.clientName)})` : ''}`}
              actions={
                detailQuery.data?.canManageCampaigns ? (
                  <div className="w-40">
                    <Select
                      value={String(c.status || 'Draft')}
                      onChange={(e) => statusMut.mutate(e.target.value)}
                      options={STATUSES.map((s) => ({ value: s, label: s }))}
                    />
                  </div>
                ) : (
                  <StatusBadge status={String(c.status || 'Draft')} />
                )
              }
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

            {/* Lead Stats Summary */}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
              {[
                { label: 'Total Leads', val: stats?.total ?? 0 },
                { label: 'Pending QA', val: stats?.pendingQa ?? 0 },
                { label: 'Qualified', val: stats?.approved ?? 0 },
                { label: 'Disqualified', val: stats?.rejected ?? 0 },
                { label: 'Delivered', val: stats?.clientDelivered ?? 0 },
                { label: 'Accepted', val: stats?.clientAccepted ?? 0 },
              ].map((k) => (
                <Card key={k.label}>
                  <CardContent className="p-3">
                    <div className="text-[11px] text-[var(--ft-text-muted)]">{k.label}</div>
                    <div className="mt-1 text-lg font-bold">{k.val}</div>
                  </CardContent>
                </Card>
              ))}
            </div>

            <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
              <Card className="lg:col-span-6">
                <CardHeader>
                  <CardTitle>Configuration & Targeting</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2 text-xs">
                  <div>
                    <span className="text-[var(--ft-text-muted)]">Type:</span>{' '}
                    <Badge variant="default">{String(c.campaignType || '—')}</Badge>
                  </div>
                  <div>
                    <span className="text-[var(--ft-text-muted)]">Timeline:</span>{' '}
                    {c.startDate ? String(c.startDate).slice(0, 10) : '—'} →{' '}
                    {c.endDate ? String(c.endDate).slice(0, 10) : '—'}
                  </div>
                  <div>
                    <span className="text-[var(--ft-text-muted)]">Target Leads:</span>{' '}
                    {c.totalLeads !== null && c.totalLeads !== undefined ? String(c.totalLeads) : '—'}
                  </div>
                  <div>
                    <span className="text-[var(--ft-text-muted)]">Assigned Form:</span>{' '}
                    {c.assignedFormId ? (
                      <Badge variant="accent">{String(c.assignedFormName || `#${c.assignedFormId}`)}</Badge>
                    ) : (
                      <Badge variant="warning">None</Badge>
                    )}
                  </div>
                  {detailQuery.data?.canViewFinancials && (
                    <div>
                      <span className="text-[var(--ft-text-muted)]">CPL:</span>{' '}
                      <span className="font-mono font-semibold">
                        {c.cpl !== null && c.cpl !== undefined
                          ? `${String(c.cplCurrency || 'USD')} ${String(c.cpl)}`
                          : '—'}
                      </span>
                    </div>
                  )}
                  <div>
                    <span className="text-[var(--ft-text-muted)]">Instructions:</span>
                    <div className="mt-1 whitespace-pre-wrap">{String(c.instruction || '—')}</div>
                  </div>
                </CardContent>
              </Card>

              <Card className="lg:col-span-6">
                <CardHeader>
                  <CardTitle>Campaign Notes ({notes.length}) & Files ({files.length})</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  {detailQuery.data?.canManageCampaigns && (
                    <form
                      className="space-y-2"
                      onSubmit={(e) => {
                        e.preventDefault();
                        if (noteText.trim()) noteMut.mutate();
                      }}
                    >
                      <Textarea
                        label="Add Note"
                        value={noteText}
                        onChange={(e) => setNoteText(e.target.value)}
                      />
                      <Button type="submit" size="sm" variant="primary" loading={noteMut.isPending}>
                        Save Note
                      </Button>
                    </form>
                  )}
                  {!notes.length ? (
                    <EmptyState title="No notes yet" description="Campaign notes will appear here." />
                  ) : (
                    <div className="space-y-2 max-h-64 overflow-y-auto">
                      {notes.map((n) => (
                        <div
                          key={String(n.id)}
                          style={{ borderRadius: 'var(--ft-radius-sm)' }}
                          className="border border-[var(--ft-border-color)] p-2.5 text-xs"
                        >
                          <div className="flex justify-between text-[11px] text-[var(--ft-text-muted)]">
                            <span>{String(n.createdByName || 'User')}</span>
                            <span>{n.createdAt ? new Date(String(n.createdAt)).toLocaleString() : ''}</span>
                          </div>
                          <div className="mt-1 whitespace-pre-wrap">{String(n.noteText)}</div>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>

            {/* M6E-2: Campaign Delivery Files & Read-Only Delivery Tracking */}
            <Card>
              <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <CardTitle>
                  Delivery Files & Tracking ({deliveryQuery.data?.items.length ?? 0})
                </CardTitle>
                {deliveryQuery.data ? (
                  <div className="flex flex-wrap gap-2 text-xs">
                    <Badge variant="default">Pending: {deliveryQuery.data.delivery_summary.pending}</Badge>
                    <Badge variant="info">Delivered: {deliveryQuery.data.delivery_summary.delivered}</Badge>
                    <Badge variant="success">Accepted: {deliveryQuery.data.delivery_summary.accepted}</Badge>
                    <Badge variant="danger">Rejected: {deliveryQuery.data.delivery_summary.rejected}</Badge>
                  </div>
                ) : null}
              </CardHeader>
              <CardContent className="space-y-4">
                {deliveryQuery.data?.can_upload ? (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!uploadDeliveryMut.isPending) uploadDeliveryMut.mutate();
                    }}
                    className="grid grid-cols-1 gap-3 rounded-[var(--ft-radius-sm)] border border-[var(--ft-border-color)] p-3 sm:grid-cols-4"
                  >
                    <div>
                      <Select
                        value={deliveryFormat}
                        onChange={(e) => setDeliveryFormat(e.target.value)}
                        aria-label="Delivery Format"
                      >
                        <option value="">Format...</option>
                        {['CSV', 'XLS', 'XLSX', 'ZIP', 'PDF', 'JSON', 'Other'].map((f) => (
                          <option key={f} value={f}>{f}</option>
                        ))}
                      </Select>
                      {deliveryFormat === 'Other' ? (
                        <input
                          type="text"
                          value={deliveryFormatOther}
                          onChange={(e) => setDeliveryFormatOther(e.target.value)}
                          placeholder="Custom format"
                          className="mt-2 w-full rounded border border-[var(--ft-border-color)] bg-[var(--ft-surface)] px-2 py-1 text-xs"
                        />
                      ) : null}
                    </div>
                    <input
                      type="text"
                      value={deliveryNotes}
                      onChange={(e) => setDeliveryNotes(e.target.value)}
                      placeholder="Delivery notes..."
                      className="rounded-[var(--ft-radius-sm)] border border-[var(--ft-border-color)] bg-[var(--ft-surface)] px-3 py-1.5 text-xs text-[var(--ft-text)]"
                    />
                    <input
                      type="file"
                      required
                      accept=".csv,.xls,.xlsx,.zip,.pdf,.json"
                      onChange={(e) => setDeliveryFile(e.target.files?.[0] || null)}
                      className="text-xs text-[var(--ft-text)]"
                    />
                    <Button type="submit" size="sm" variant="primary" loading={uploadDeliveryMut.isPending}>
                      <Upload className="mr-1 h-3.5 w-3.5" />
                      Upload Delivery
                    </Button>
                  </form>
                ) : null}

                {deliveryQuery.isLoading ? (
                  <LoadingState label="Loading delivery files..." />
                ) : !deliveryQuery.data?.items.length ? (
                  <EmptyState title="No delivery files" description="No delivery files uploaded for this campaign yet." />
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[640px] border-collapse text-left text-xs">
                      <thead>
                        <tr className="border-b border-[var(--ft-border-color)] text-[var(--ft-text-muted)]">
                          <th className="py-2 pr-3">File</th>
                          <th className="py-2 pr-3">Type / Format</th>
                          <th className="py-2 pr-3">Notes</th>
                          <th className="py-2 pr-3">Uploaded By</th>
                          <th className="py-2 pr-3">Timestamp</th>
                          <th className="py-2 text-right">Download</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--ft-border-color)]">
                        {deliveryQuery.data.items.map((df) => (
                          <tr key={df.id}>
                            <td className="py-2 pr-3 font-medium text-[var(--ft-text)]">{df.file_name}</td>
                            <td className="py-2 pr-3 text-[var(--ft-text-muted)]">{df.format || df.file_type}</td>
                            <td className="py-2 pr-3 text-[var(--ft-text-muted)]">{df.notes || '—'}</td>
                            <td className="py-2 pr-3 text-[var(--ft-text-muted)]">{df.uploader_name}</td>
                            <td className="py-2 pr-3 text-[var(--ft-text-muted)]">{df.created_at || '—'}</td>
                            <td className="py-2 text-right">
                              {df.exists_on_disk ? (
                                <a
                                  href={`${(process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1').replace('/api/v1', '')}${df.download_url}`}
                                  target="_blank"
                                  rel="noreferrer"
                                >
                                  <Button type="button" size="sm" variant="outline">
                                    <Download className="h-3.5 w-3.5" />
                                  </Button>
                                </a>
                              ) : (
                                <Badge variant="warning">Missing file</Badge>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </CardContent>
            </Card>
          </>
        )}
      </div>
    </AppShell>
  );
}
