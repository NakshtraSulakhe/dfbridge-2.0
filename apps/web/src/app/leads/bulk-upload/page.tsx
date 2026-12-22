'use client';

import React, { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CheckCircle2,
  Download,
  FileArchive,
  FileSpreadsheet,
  ShieldAlert,
  Upload,
} from 'lucide-react';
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
import { EmptyState, ErrorState, LoadingState } from '@/components/ui-states';
import { useAuthUser } from '@/hooks/use-auth-user';
import { apiFetch, ApiError } from '@/lib/api-client';

interface BulkCampaign {
  id: number;
  name: string;
  code: string | null;
  status: string;
  form_id: number;
  form_name: string;
}

interface BulkMeta {
  campaign: { id: number; name: string; code: string; status: string };
  form: { form_id: number; name: string } | null;
  table_name: string;
  base_fields: Array<{ key: string; label: string; required: boolean }>;
  custom_fields: Array<{
    key: string;
    label: string;
    type: string;
    options: string[];
    required: boolean;
  }>;
  template_headers: string[];
}

interface BulkUploadResult {
  run_id: number;
  token: string;
  campaign_id: number;
  total_rows: number;
  inserted_rows: number;
  rejected_rows: number;
  idempotent_replay: boolean;
}

interface UploadRunItem {
  id: number;
  token: string;
  campaign_id: number;
  campaign_name: string | null;
  uploaded_by: number;
  uploader_name: string | null;
  original_filename: string | null;
  total_rows: number;
  inserted_rows: number;
  rejected_rows: number;
  created_at: string | null;
  finished_at: string | null;
}

interface UploadRunsResponse {
  items: UploadRunItem[];
  total: number;
  page: number;
  perPage: number;
  totalPages: number;
}

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1';

export default function BulkUploadPage() {
  const authQuery = useAuthUser();
  const user = authQuery.data?.user;
  const queryClient = useQueryClient();

  const [campaignId, setCampaignId] = useState('');
  const [csvFile, setCsvFile] = useState<File | null>(null);
  const [zipFile, setZipFile] = useState<File | null>(null);
  const [uploadResult, setUploadResult] = useState<BulkUploadResult | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [runsPage, setRunsPage] = useState(1);

  const campaignsQuery = useQuery({
    queryKey: ['leads', 'bulk-upload', 'campaigns'],
    queryFn: () => apiFetch<BulkCampaign[]>('/leads/bulk-upload/campaigns'),
    enabled: Boolean(user),
  });

  useEffect(() => {
    const list = campaignsQuery.data ?? [];
    if (!campaignId && list.length > 0) {
      setCampaignId(String(list[0].id));
    }
  }, [campaignsQuery.data, campaignId]);

  const metaQuery = useQuery({
    queryKey: ['leads', 'bulk-upload', 'meta', campaignId],
    queryFn: () => apiFetch<BulkMeta>(`/leads/bulk-upload/campaigns/${campaignId}/meta`),
    enabled: Boolean(user && campaignId),
  });

  const runsQuery = useQuery({
    queryKey: ['leads', 'bulk-upload', 'runs', runsPage],
    queryFn: () => apiFetch<UploadRunsResponse>(`/leads/bulk-upload/runs?page=${runsPage}&per_page=10`),
    enabled: Boolean(user),
  });

  const uploadMutation = useMutation({
    mutationFn: async () => {
      if (!campaignId) throw new Error('Select a campaign first');
      if (!csvFile) throw new Error('Select a CSV or XLSX file');
      const fd = new FormData();
      fd.append('campaignId', campaignId);
      fd.append('csv_file', csvFile);
      if (zipFile) fd.append('recordings_zip', zipFile);
      const idem = `${campaignId}-${csvFile.name}-${csvFile.size}-${csvFile.lastModified}`;
      fd.append('idempotency_key', idem);
      return apiFetch<BulkUploadResult>('/leads/bulk-upload', {
        method: 'POST',
        body: fd,
      });
    },
    onSuccess: (res) => {
      setUploadResult(res);
      setUploadError(null);
      setCsvFile(null);
      setZipFile(null);
      queryClient.invalidateQueries({ queryKey: ['leads', 'bulk-upload', 'runs'] });
    },
    onError: (err) => {
      setUploadResult(null);
      setUploadError(
        err instanceof ApiError ? err.message : (err as Error)?.message || 'Bulk upload failed',
      );
    },
  });

  if (authQuery.isLoading || !user) {
    return (
      <div className="p-6">
        <LoadingState label="Loading Bulk Upload workspace..." />
      </div>
    );
  }

  const campaigns = campaignsQuery.data ?? [];
  const meta = metaQuery.data;
  const runs = runsQuery.data?.items ?? [];

  return (
    <AppShell user={user}>
      <div className="space-y-6">
        <PageHeader
          title="Bulk Lead Upload"
          subtitle="Download campaign-specific CSV/XLSX templates, upload leads with optional recording ZIPs, and review partial-success import runs."
        />

        {/* Campaign & Template Card */}
        <Card>
          <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <CardTitle className="text-base">1. Campaign & Template</CardTitle>
            {campaignId ? (
              <div className="flex flex-wrap gap-2">
                <a
                  href={`${API_BASE}/leads/bulk-upload/campaigns/${campaignId}/template?format=xlsx`}
                  target="_blank"
                  rel="noreferrer"
                >
                  <Button type="button" variant="outline" size="sm">
                    <Download className="mr-1.5 h-3.5 w-3.5" />
                    XLSX Template
                  </Button>
                </a>
                <a
                  href={`${API_BASE}/leads/bulk-upload/campaigns/${campaignId}/template?format=csv`}
                  target="_blank"
                  rel="noreferrer"
                >
                  <Button type="button" variant="outline" size="sm">
                    <Download className="mr-1.5 h-3.5 w-3.5" />
                    CSV Template
                  </Button>
                </a>
              </div>
            ) : null}
          </CardHeader>
          <CardContent className="space-y-4">
            {campaignsQuery.isLoading ? (
              <LoadingState label="Loading authorized campaigns..." />
            ) : campaignsQuery.isError ? (
              <ErrorState
                message={(campaignsQuery.error as Error)?.message || 'Failed to load campaigns'}
              />
            ) : campaigns.length === 0 ? (
              <EmptyState
                title="No Active Campaigns Available"
                description="You do not have access to any Active/Live campaigns with an assigned form."
              />
            ) : (
              <div>
                <label
                  htmlFor="bulk-campaign-select"
                  className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-[var(--ft-text-muted)]"
                >
                  Target Campaign
                </label>
                <Select
                  id="bulk-campaign-select"
                  value={campaignId}
                  onChange={(e) => {
                    setCampaignId(e.target.value);
                    setUploadResult(null);
                    setUploadError(null);
                  }}
                >
                  {campaigns.map((c) => (
                    <option key={c.id} value={String(c.id)}>
                      {c.name} {c.code ? `(${c.code})` : ''} — {c.form_name}
                    </option>
                  ))}
                </Select>
              </div>
            )}

            {meta ? (
              <div className="space-y-2 rounded-[var(--ft-radius)] bg-[var(--ft-surface)] p-4 shadow-[var(--ft-shadow-inset-sm)]">
                <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-[var(--ft-text)]">
                  <span>Expected Headers ({meta.template_headers.length}):</span>
                  <Badge variant="info">{meta.table_name}</Badge>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {meta.base_fields.map((bf) => (
                    <Badge key={bf.key} variant={bf.required ? 'default' : 'info'}>
                      {bf.key}
                      {bf.required ? ' *' : ''}
                    </Badge>
                  ))}
                  {meta.custom_fields.map((cf) => (
                    <Badge key={cf.key} variant="warning">
                      {cf.key}
                      {cf.required ? ' *' : ''}
                    </Badge>
                  ))}
                </div>
              </div>
            ) : null}
          </CardContent>
        </Card>

        {/* Upload Form */}
        {meta ? (
          <Card>
            <CardHeader>
              <CardTitle className="text-base">2. Upload Leads & Optional Recording ZIP</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {uploadError ? (
                <div className="flex items-start gap-2 rounded-[var(--ft-radius)] bg-[var(--ft-danger-soft)] p-3.5 text-sm text-[var(--ft-danger)]">
                  <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{uploadError}</span>
                </div>
              ) : null}

              {uploadResult ? (
                <div className="flex flex-col gap-3 rounded-[var(--ft-radius)] bg-[var(--ft-success-soft)] p-4 text-sm text-[var(--ft-success)] sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-start gap-2.5">
                    <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" />
                    <div>
                      <div className="font-bold">
                        Run #{uploadResult.run_id} Complete{' '}
                        {uploadResult.idempotent_replay ? '(Idempotent Replay)' : ''}
                      </div>
                      <div className="text-xs opacity-90">
                        Total: {uploadResult.total_rows} · Inserted: {uploadResult.inserted_rows} ·
                        Rejected: {uploadResult.rejected_rows}
                      </div>
                    </div>
                  </div>
                  {uploadResult.rejected_rows > 0 ? (
                    <a
                      href={`${API_BASE}/leads/bulk-upload/runs/${uploadResult.run_id}/rejections?format=xlsx`}
                      target="_blank"
                      rel="noreferrer"
                    >
                      <Button type="button" variant="outline" size="sm">
                        <Download className="mr-1.5 h-3.5 w-3.5" />
                        Download Rejections
                      </Button>
                    </a>
                  ) : null}
                </div>
              ) : null}

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!uploadMutation.isPending) uploadMutation.mutate();
                }}
                className="space-y-4"
              >
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <div className="rounded-[var(--ft-radius)] border border-dashed border-[var(--ft-border-color)] bg-[var(--ft-surface)] p-4 shadow-[var(--ft-shadow-inset-sm)]">
                    <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-[var(--ft-text)]">
                      <FileSpreadsheet className="h-4 w-4 text-[var(--ft-accent)]" />
                      <span>Leads CSV / XLSX File *</span>
                    </div>
                    <p className="mb-3 text-xs text-[var(--ft-text-muted)]">
                      Max 20 MB, up to 10,000 rows (.csv, .xlsx, .xls)
                    </p>
                    <input
                      id="bulk-csv-input"
                      type="file"
                      required
                      accept=".csv,.xlsx,.xls"
                      onChange={(e) => setCsvFile(e.target.files?.[0] || null)}
                      className="w-full text-xs text-[var(--ft-text)]"
                    />
                  </div>

                  <div className="rounded-[var(--ft-radius)] border border-dashed border-[var(--ft-border-color)] bg-[var(--ft-surface)] p-4 shadow-[var(--ft-shadow-inset-sm)]">
                    <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-[var(--ft-text)]">
                      <FileArchive className="h-4 w-4 text-[var(--ft-primary)]" />
                      <span>Recordings ZIP (Optional)</span>
                    </div>
                    <p className="mb-3 text-xs text-[var(--ft-text-muted)]">
                      Max 150 MB (.zip containing .mp3, .wav, .m4a, .aac, .ogg matching recording_file)
                    </p>
                    <input
                      id="bulk-zip-input"
                      type="file"
                      accept=".zip"
                      onChange={(e) => setZipFile(e.target.files?.[0] || null)}
                      className="w-full text-xs text-[var(--ft-text)]"
                    />
                  </div>
                </div>

                <div className="flex justify-end">
                  <Button type="submit" variant="primary" disabled={uploadMutation.isPending}>
                    <Upload className="mr-1.5 h-4 w-4" />
                    {uploadMutation.isPending ? 'Processing Bulk Import...' : 'Start Bulk Upload'}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        ) : null}

        {/* Import History */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              3. Import History ({runsQuery.data?.total ?? 0})
            </CardTitle>
          </CardHeader>
          <CardContent>
            {runsQuery.isLoading ? (
              <LoadingState label="Loading upload history..." />
            ) : runsQuery.isError ? (
              <ErrorState
                message={(runsQuery.error as Error)?.message || 'Failed to load upload runs'}
              />
            ) : runs.length === 0 ? (
              <EmptyState
                title="No bulk upload runs yet"
                description="Completed bulk upload runs and rejection reports will appear here."
              />
            ) : (
              <>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[720px] border-collapse text-left text-sm">
                    <thead>
                      <tr className="border-b border-[var(--ft-border-color)] text-xs uppercase tracking-wide text-[var(--ft-text-muted)]">
                        <th className="px-3 py-3">Run</th>
                        <th className="px-3 py-3">Campaign</th>
                        <th className="px-3 py-3">File</th>
                        <th className="px-3 py-3">Total</th>
                        <th className="px-3 py-3">Inserted</th>
                        <th className="px-3 py-3">Rejected</th>
                        <th className="px-3 py-3 text-right">Rejection Report</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--ft-border-color)]">
                      {runs.map((r) => (
                        <tr key={r.id} className="hover:bg-[var(--ft-primary-soft)]/25">
                          <td className="px-3 py-3">
                            <div className="font-semibold text-[var(--ft-text)]">#{r.id}</div>
                            <div className="text-xs text-[var(--ft-text-muted)]">
                              {r.created_at || '—'}
                            </div>
                          </td>
                          <td className="px-3 py-3 text-[var(--ft-text)]">
                            {r.campaign_name || `Campaign #${r.campaign_id}`}
                          </td>
                          <td className="px-3 py-3 text-xs text-[var(--ft-text-muted)]">
                            {r.original_filename || '—'}
                          </td>
                          <td className="px-3 py-3">{r.total_rows}</td>
                          <td className="px-3 py-3">
                            <Badge variant="success">{r.inserted_rows}</Badge>
                          </td>
                          <td className="px-3 py-3">
                            <Badge variant={r.rejected_rows > 0 ? 'danger' : 'default'}>
                              {r.rejected_rows}
                            </Badge>
                          </td>
                          <td className="px-3 py-3 text-right">
                            {r.rejected_rows > 0 ? (
                              <div className="inline-flex gap-2">
                                <a
                                  href={`${API_BASE}/leads/bulk-upload/runs/${r.id}/rejections?format=csv`}
                                  target="_blank"
                                  rel="noreferrer"
                                >
                                  <Button type="button" variant="outline" size="sm">
                                    CSV
                                  </Button>
                                </a>
                                <a
                                  href={`${API_BASE}/leads/bulk-upload/runs/${r.id}/rejections?format=xlsx`}
                                  target="_blank"
                                  rel="noreferrer"
                                >
                                  <Button type="button" variant="outline" size="sm">
                                    XLSX
                                  </Button>
                                </a>
                              </div>
                            ) : (
                              <span className="text-xs text-[var(--ft-text-muted)]">None</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {runsQuery.data && runsQuery.data.totalPages > 1 ? (
                  <div className="mt-4 flex items-center justify-between border-t border-[var(--ft-border-color)] pt-3 text-xs text-[var(--ft-text-muted)]">
                    <span>
                      Page {runsQuery.data.page} of {runsQuery.data.totalPages}
                    </span>
                    <div className="flex gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={runsPage <= 1}
                        onClick={() => setRunsPage((p) => Math.max(1, p - 1))}
                      >
                        Prev
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={runsPage >= runsQuery.data.totalPages}
                        onClick={() =>
                          setRunsPage((p) => Math.min(runsQuery.data!.totalPages, p + 1))
                        }
                      >
                        Next
                      </Button>
                    </div>
                  </div>
                ) : null}
              </>
            )}
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
