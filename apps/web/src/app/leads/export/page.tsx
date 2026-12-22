'use client';

import React, { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Lock,
  RotateCcw,
  ShieldAlert,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Checkbox,
  DatePicker,
  Input,
  PageHeader,
  Select,
} from '@dfbridge/ui';
import { AppShell } from '@/components/app-shell';
import { ErrorState, LoadingState } from '@/components/ui-states';
import { useAuthUser } from '@/hooks/use-auth-user';
import { apiFetch } from '@/lib/api-client';

interface ExportOptionsPayload {
  is_operations_manager: boolean;
  can_see_all_campaigns: boolean;
  campaigns: Array<{ id: number; name: string; code: string | null; status: string }>;
  agents: Array<{ id: number; full_name: string }>;
  available_columns: Array<{ key: string; label: string }>;
  qa_statuses: string[];
  delivery_statuses: string[];
}

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1';

function getCookie(name: string): string | null {
  if (typeof document === 'undefined') return null;
  const match = document.cookie.match(new RegExp(`(?:^|; )${name}=([^;]*)`));
  return match ? decodeURIComponent(match[1]) : null;
}

export default function LeadExportPage() {
  const authQuery = useAuthUser();
  const user = authQuery.data?.user;

  const [campaignId, setCampaignId] = useState('');
  const [agentId, setAgentId] = useState('');
  const [clientCode, setClientCode] = useState('');
  const [qaStatus, setQaStatus] = useState('');
  const [deliveryStatus, setDeliveryStatus] = useState('');
  const [formDone, setFormDone] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [search, setSearch] = useState('');
  const [selectedCols, setSelectedCols] = useState<string[]>([]);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const [exportSuccess, setExportSuccess] = useState<{
    message: string;
    downloadUrl?: string;
    filename?: string;
  } | null>(null);

  const optionsQuery = useQuery({
    queryKey: ['leads', 'export', 'options'],
    queryFn: () => apiFetch<ExportOptionsPayload>('/leads/export/options'),
    enabled: Boolean(user),
  });

  useEffect(() => {
    if (optionsQuery.data?.available_columns) {
      setSelectedCols(optionsQuery.data.available_columns.map((c) => c.key));
    }
  }, [optionsQuery.data]);

  const handleExport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (exporting) return;
    setExporting(true);
    setExportError(null);
    setExportSuccess(null);

    try {
      const headers = new Headers({ 'Content-Type': 'application/json' });
      const csrf = getCookie('df_csrf_token');
      if (csrf) headers.set('X-CSRF-Token', csrf);

      const res = await fetch(`${API_BASE}/leads/export`, {
        method: 'POST',
        credentials: 'include',
        headers,
        body: JSON.stringify({
          campaignId: campaignId ? Number(campaignId) : 0,
          agentId: agentId ? Number(agentId) : 0,
          clientCode: clientCode || undefined,
          qaStatus: qaStatus || undefined,
          clientDeliveryStatus: deliveryStatus || undefined,
          formDone: formDone || undefined,
          dateFrom: dateFrom || undefined,
          dateTo: dateTo || undefined,
          search: search || undefined,
          columns: selectedCols,
        }),
      });

      const contentType = res.headers.get('content-type') || '';
      if (!res.ok) {
        const errPayload = await res.json().catch(() => null);
        throw new Error(errPayload?.message || `Export failed (${res.status})`);
      }

      if (contentType.includes('application/json')) {
        const json = (await res.json()) as {
          data?: { job_id: string; filename: string; row_count: number; download_url: string };
        };
        const info = json.data;
        setExportSuccess({
          message: `Large export ready (${info?.row_count ?? 0} rows).`,
          downloadUrl: info?.download_url
            ? `${API_BASE.replace('/api/v1', '')}${info.download_url}`
            : undefined,
          filename: info?.filename,
        });
      } else {
        const blob = await res.blob();
        const disp = res.headers.get('content-disposition') || '';
        const match = disp.match(/filename="([^"]+)"/);
        const filename = match?.[1] || `leads_export_${new Date().toISOString().slice(0, 10)}.csv`;
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
        setExportSuccess({ message: `Downloaded ${filename}` });
      }
    } catch (err) {
      setExportError(err instanceof Error ? err.message : 'Export failed');
    } finally {
      setExporting(false);
    }
  };

  if (authQuery.isLoading || !user) {
    return (
      <div className="p-6">
        <LoadingState label="Loading Lead Export workspace..." />
      </div>
    );
  }

  const opts = optionsQuery.data;

  return (
    <AppShell user={user}>
      <div className="space-y-6">
        <PageHeader
          title="Export Leads"
          subtitle="Export all matching leads to UTF-8 BOM CSV with campaign form columns and role-enforced column restrictions."
          actions={
            opts?.is_operations_manager ? (
              <Badge variant="warning">
                <Lock className="mr-1 h-3 w-3" />
                Operations Manager: 5 Restricted Columns
              </Badge>
            ) : null
          }
        />

        {optionsQuery.isLoading ? (
          <LoadingState label="Loading export options..." />
        ) : optionsQuery.isError ? (
          <ErrorState
            message={(optionsQuery.error as Error)?.message || 'Unable to load export options'}
          />
        ) : opts ? (
          <form onSubmit={handleExport} className="space-y-6">
            {exportError ? (
              <div className="flex items-center gap-2 rounded-[var(--ft-radius)] bg-[var(--ft-danger-soft)] p-3.5 text-sm text-[var(--ft-danger)]">
                <ShieldAlert className="h-4 w-4 shrink-0" />
                <span>{exportError}</span>
              </div>
            ) : null}

            {exportSuccess ? (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--ft-radius)] bg-[var(--ft-success-soft)] p-4 text-sm text-[var(--ft-success)]">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>{exportSuccess.message}</span>
                </div>
                {exportSuccess.downloadUrl ? (
                  <a href={exportSuccess.downloadUrl} target="_blank" rel="noreferrer">
                    <Button type="button" variant="outline" size="sm">
                      <Download className="mr-1.5 h-3.5 w-3.5" />
                      Download {exportSuccess.filename || 'CSV'}
                    </Button>
                  </a>
                ) : null}
              </div>
            ) : null}

            {/* Filters Card */}
            <Card>
              <CardHeader>
                <CardTitle className="text-base">1. Export Filters</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  <div>
                    <label
                      htmlFor="export-campaign"
                      className="mb-1 block text-xs font-semibold text-[var(--ft-text-muted)]"
                    >
                      Campaign
                    </label>
                    <Select
                      id="export-campaign"
                      value={campaignId}
                      onChange={(e) => setCampaignId(e.target.value)}
                    >
                      <option value="">All Permitted Campaigns</option>
                      {opts.campaigns.map((c) => (
                        <option key={c.id} value={String(c.id)}>
                          {c.name} {c.code ? `(${c.code})` : ''}
                        </option>
                      ))}
                    </Select>
                  </div>

                  {opts.agents.length > 0 ? (
                    <div>
                      <label
                        htmlFor="export-agent"
                        className="mb-1 block text-xs font-semibold text-[var(--ft-text-muted)]"
                      >
                        Agent
                      </label>
                      <Select
                        id="export-agent"
                        value={agentId}
                        onChange={(e) => setAgentId(e.target.value)}
                      >
                        <option value="">All Agents</option>
                        {opts.agents.map((a) => (
                          <option key={a.id} value={String(a.id)}>
                            {a.full_name}
                          </option>
                        ))}
                      </Select>
                    </div>
                  ) : null}

                  <div>
                    <label
                      htmlFor="export-qa-status"
                      className="mb-1 block text-xs font-semibold text-[var(--ft-text-muted)]"
                    >
                      QA Status
                    </label>
                    <Select
                      id="export-qa-status"
                      value={qaStatus}
                      onChange={(e) => setQaStatus(e.target.value)}
                    >
                      <option value="">All QA Statuses</option>
                      {opts.qa_statuses.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </Select>
                  </div>

                  <div>
                    <label
                      htmlFor="export-delivery-status"
                      className="mb-1 block text-xs font-semibold text-[var(--ft-text-muted)]"
                    >
                      Delivery Status
                    </label>
                    <Select
                      id="export-delivery-status"
                      value={deliveryStatus}
                      onChange={(e) => setDeliveryStatus(e.target.value)}
                    >
                      <option value="">All Delivery Statuses</option>
                      {opts.delivery_statuses.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </Select>
                  </div>

                  <div>
                    <label
                      htmlFor="export-client-code"
                      className="mb-1 block text-xs font-semibold text-[var(--ft-text-muted)]"
                    >
                      Client Code
                    </label>
                    <Input
                      id="export-client-code"
                      value={clientCode}
                      onChange={(e) => setClientCode(e.target.value)}
                      placeholder="e.g. DFB-ACM-1010"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="export-form-done"
                      className="mb-1 block text-xs font-semibold text-[var(--ft-text-muted)]"
                    >
                      Form Done
                    </label>
                    <Select
                      id="export-form-done"
                      value={formDone}
                      onChange={(e) => setFormDone(e.target.value)}
                    >
                      <option value="">All</option>
                      <option value="Yes">Yes</option>
                      <option value="No">No</option>
                    </Select>
                  </div>

                  <div>
                    <label
                      htmlFor="export-date-from"
                      className="mb-1 block text-xs font-semibold text-[var(--ft-text-muted)]"
                    >
                      From
                    </label>
                    <DatePicker
                      id="export-date-from"
                      value={dateFrom}
                      onChange={(v) => setDateFrom(v)}
                      clearable={false}
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="export-date-to"
                      className="mb-1 block text-xs font-semibold text-[var(--ft-text-muted)]"
                    >
                      To
                    </label>
                    <DatePicker
                      id="export-date-to"
                      value={dateTo}
                      onChange={(v) => setDateTo(v)}
                      clearable={false}
                    />
                  </div>

                  <div className="sm:col-span-2 lg:col-span-4">
                    <label
                      htmlFor="export-search"
                      className="mb-1 block text-xs font-semibold text-[var(--ft-text-muted)]"
                    >
                      Quick Search
                    </label>
                    <Input
                      id="export-search"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="Lead ID, name, email, company..."
                    />
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Columns Card */}
            <Card>
              <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <CardTitle className="flex items-center gap-2 text-base">
                  <FileSpreadsheet className="h-4 w-4 text-[var(--ft-accent)]" />
                  <span>
                    2. Select Columns ({selectedCols.length} / {opts.available_columns.length})
                  </span>
                </CardTitle>
                <div className="flex gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setSelectedCols(opts.available_columns.map((c) => c.key))}
                  >
                    Select All
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setSelectedCols([])}
                  >
                    Clear
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
                  {opts.available_columns.map((col) => {
                    const checked = selectedCols.includes(col.key);
                    return (
                      <label
                        key={col.key}
                        className="inline-flex cursor-pointer items-center gap-2 rounded-[var(--ft-radius)] bg-[var(--ft-surface)] px-3 py-2 text-xs text-[var(--ft-text)] shadow-[var(--ft-shadow-inset-sm)]"
                      >
                        <Checkbox
                          checked={checked}
                          onChange={(e) => {
                            setSelectedCols((prev) =>
                              e.target.checked
                                ? [...prev, col.key]
                                : prev.filter((k) => k !== col.key),
                            );
                          }}
                        />
                        <span className="truncate">{col.label}</span>
                      </label>
                    );
                  })}
                </div>
                {!opts.is_operations_manager && campaignId ? (
                  <p className="mt-3 text-xs text-[var(--ft-text-muted)]">
                    Campaign-specific dynamic form fields (`Form - ...`) will also be appended
                    automatically for the selected campaign.
                  </p>
                ) : null}
              </CardContent>
            </Card>

            <div className="flex justify-end gap-3">
              <Button
                type="button"
                variant="ghost"
                onClick={() => {
                  setCampaignId('');
                  setAgentId('');
                  setClientCode('');
                  setQaStatus('');
                  setDeliveryStatus('');
                  setFormDone('');
                  setDateFrom('');
                  setDateTo('');
                  setSearch('');
                  setSelectedCols(opts.available_columns.map((c) => c.key));
                }}
              >
                <RotateCcw className="mr-1.5 h-4 w-4" />
                Reset
              </Button>
              <Button type="submit" variant="primary" disabled={exporting}>
                <Download className="mr-1.5 h-4 w-4" />
                {exporting ? 'Generating CSV...' : 'Export CSV'}
              </Button>
            </div>
          </form>
        ) : null}
      </div>
    </AppShell>
  );
}
