'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useMutation, useQuery } from '@tanstack/react-query';
import {
  CheckCircle2,
  FileSpreadsheet,
  Globe,
  RotateCcw,
  Search,
  ShieldAlert,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Input,
  PageHeader,
  Select,
} from '@dfbridge/ui';
import { AppShell } from '@/components/app-shell';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui-states';
import { useAuthUser } from '@/hooks/use-auth-user';
import { apiFetch, ApiError } from '@/lib/api-client';

interface SuppressionItem {
  id: number;
  lead_id: string;
  company_domain: string;
  company_name: string;
  campaign_id: number;
  campaign_name: string;
  campaign_code: string | null;
  client_id: number | null;
  client_code: string | null;
  client_name: string | null;
  delivered_at: string | null;
}

interface SuppressionListResponse {
  items: SuppressionItem[];
  total: number;
  page: number;
  perPage: number;
  totalPages: number;
  days: number;
  campaign_files: Array<{
    campaign_id: number;
    campaign_name: string;
    campaign_code: string | null;
    has_suppression_file: number;
  }>;
}

interface DomainCheckResult {
  suppressed: boolean;
  domain: string;
  client_id: number | null;
  days: number;
  reason: string | null;
}

export default function LeadSuppressionPage() {
  const authQuery = useAuthUser();
  const user = authQuery.data?.user;

  const [search, setSearch] = useState('');
  const [days, setDays] = useState('90');
  const [perPage, setPerPage] = useState('20');
  const [applied, setApplied] = useState({
    search: '',
    days: '90',
    perPage: '20',
    page: 1,
  });

  // Domain checker state
  const [checkCampaignId, setCheckCampaignId] = useState('');
  const [checkDomainInput, setCheckDomainInput] = useState('');
  const [checkResult, setCheckResult] = useState<DomainCheckResult | null>(null);
  const [checkError, setCheckError] = useState<string | null>(null);

  const qs = new URLSearchParams({
    ...(applied.search ? { search: applied.search } : {}),
    days: applied.days,
    page: String(applied.page),
    per_page: applied.perPage,
  }).toString();

  const suppQuery = useQuery({
    queryKey: ['leads', 'suppression', qs],
    queryFn: () => apiFetch<SuppressionListResponse>(`/leads/suppression?${qs}`),
    enabled: Boolean(user),
  });

  const checkMutation = useMutation({
    mutationFn: () =>
      apiFetch<DomainCheckResult>('/leads/suppression/check-domain', {
        method: 'POST',
        body: JSON.stringify({
          campaignId: Number(checkCampaignId),
          domain: checkDomainInput,
          days: Number(applied.days || 90),
        }),
      }),
    onSuccess: (res) => {
      setCheckResult(res);
      setCheckError(null);
    },
    onError: (err) => {
      setCheckResult(null);
      setCheckError(
        err instanceof ApiError ? err.message : (err as Error)?.message || 'Domain check failed',
      );
    },
  });

  if (authQuery.isLoading || !user) {
    return (
      <div className="p-6">
        <LoadingState label="Loading Suppression Center..." />
      </div>
    );
  }

  const data = suppQuery.data;
  const items = data?.items ?? [];

  return (
    <AppShell user={user}>
      <div className="space-y-6">
        <PageHeader
          title="Client Domain Suppression"
          subtitle="Monitor automatic 90-day client Delivered domain suppressions and campaign suppression lists."
          actions={
            <Link href="/leads/duplicates">
              <Button variant="outline" size="sm">
                Duplicate Review Center
              </Button>
            </Link>
          }
        />

        {/* Quick Domain Suppression Checker */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Globe className="h-4 w-4 text-[var(--ft-accent)]" />
              <span>Check Domain Against Campaign Client Suppression</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!checkMutation.isPending) checkMutation.mutate();
              }}
              className="grid grid-cols-1 gap-3 sm:grid-cols-3"
            >
              <Input
                type="number"
                required
                min={1}
                placeholder="Campaign ID"
                value={checkCampaignId}
                onChange={(e) => setCheckCampaignId(e.target.value)}
              />
              <Input
                required
                placeholder="Domain, website, or work email"
                value={checkDomainInput}
                onChange={(e) => setCheckDomainInput(e.target.value)}
              />
              <Button type="submit" variant="primary" disabled={checkMutation.isPending}>
                <Search className="mr-1.5 h-4 w-4" />
                {checkMutation.isPending ? 'Checking...' : 'Check Suppression'}
              </Button>
            </form>

            {checkError ? <ErrorState message={checkError} /> : null}

            {checkResult ? (
              <div
                className={`flex items-start gap-2.5 rounded-[var(--ft-radius)] p-3.5 text-sm ${
                  checkResult.suppressed
                    ? 'bg-[var(--ft-danger-soft)] text-[var(--ft-danger)]'
                    : 'bg-[var(--ft-success-soft)] text-[var(--ft-success)]'
                }`}
              >
                {checkResult.suppressed ? (
                  <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
                ) : (
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                )}
                <div>
                  <div className="font-semibold">
                    {checkResult.suppressed ? 'Suppressed' : 'Clear'} — {checkResult.domain}
                  </div>
                  <div className="text-xs opacity-90">
                    {checkResult.reason ||
                      `No Delivered lead found for this domain within the last ${checkResult.days} days.`}
                  </div>
                </div>
              </div>
            ) : null}
          </CardContent>
        </Card>

        {/* Active 90-Day Suppression Filter */}
        <Card>
          <CardContent className="pt-5">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                setApplied({ search, days, perPage, page: 1 });
              }}
              className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4"
            >
              <div>
                <label
                  htmlFor="supp-search"
                  className="mb-1 block text-xs font-semibold text-[var(--ft-text-muted)]"
                >
                  Domain / Company / Lead ID
                </label>
                <Input
                  id="supp-search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="e.g. acme.com"
                />
              </div>
              <div>
                <label
                  htmlFor="supp-days"
                  className="mb-1 block text-xs font-semibold text-[var(--ft-text-muted)]"
                >
                  Suppression Window
                </label>
                <Select
                  id="supp-days"
                  value={days}
                  onChange={(e) => setDays(e.target.value)}
                >
                  <option value="30">Last 30 Days</option>
                  <option value="60">Last 60 Days</option>
                  <option value="90">Last 90 Days (Default)</option>
                  <option value="180">Last 180 Days</option>
                  <option value="365">Last 365 Days</option>
                </Select>
              </div>
              <div>
                <label
                  htmlFor="supp-rows"
                  className="mb-1 block text-xs font-semibold text-[var(--ft-text-muted)]"
                >
                  Rows
                </label>
                <Select
                  id="supp-rows"
                  value={perPage}
                  onChange={(e) => setPerPage(e.target.value)}
                >
                  {[10, 20, 50, 100].map((n) => (
                    <option key={n} value={String(n)}>
                      {n}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="flex items-end gap-2">
                <Button type="submit" variant="primary" size="sm" className="flex-1">
                  Apply
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  aria-label="Reset suppression filters"
                  onClick={() => {
                    setSearch('');
                    setDays('90');
                    setPerPage('20');
                    setApplied({ search: '', days: '90', perPage: '20', page: 1 });
                  }}
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>

        {/* Active Suppression Table */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-base">
              Active Delivered Domain Suppressions ({data?.total ?? 0})
            </CardTitle>
            <Badge variant="info">{data?.days ?? 90}-Day Window</Badge>
          </CardHeader>
          <CardContent>
            {suppQuery.isLoading ? (
              <LoadingState label="Loading suppressed domains..." />
            ) : suppQuery.isError ? (
              <ErrorState
                message={(suppQuery.error as Error)?.message || 'Failed to load suppression list'}
              />
            ) : items.length === 0 ? (
              <EmptyState
                title="No active domain suppressions"
                description="No Delivered leads with domains matched this window."
              />
            ) : (
              <>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[720px] border-collapse text-left text-sm">
                    <thead>
                      <tr className="border-b border-[var(--ft-border-color)] text-xs uppercase tracking-wide text-[var(--ft-text-muted)]">
                        <th className="px-3 py-3">Domain</th>
                        <th className="px-3 py-3">Company</th>
                        <th className="px-3 py-3">Client</th>
                        <th className="px-3 py-3">Campaign</th>
                        <th className="px-3 py-3">Lead Ref</th>
                        <th className="px-3 py-3">Delivered At</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--ft-border-color)]">
                      {items.map((item) => (
                        <tr key={item.id} className="hover:bg-[var(--ft-primary-soft)]/25">
                          <td className="px-3 py-3 font-semibold text-[var(--ft-text)]">
                            {item.company_domain}
                          </td>
                          <td className="px-3 py-3 text-[var(--ft-text)]">
                            {item.company_name || '—'}
                          </td>
                          <td className="px-3 py-3 text-xs text-[var(--ft-text-muted)]">
                            {item.client_name || item.client_code || `Client #${item.client_id ?? '—'}`}
                          </td>
                          <td className="px-3 py-3">
                            <div className="text-[var(--ft-text)]">{item.campaign_name}</div>
                            <div className="text-xs text-[var(--ft-text-muted)]">
                              {item.campaign_code || ''}
                            </div>
                          </td>
                          <td className="px-3 py-3 text-xs">
                            <Link
                              href={`/leads/${item.id}`}
                              className="font-semibold text-[var(--ft-accent)] hover:underline"
                            >
                              {item.lead_id}
                            </Link>
                          </td>
                          <td className="px-3 py-3 text-xs text-[var(--ft-text-muted)]">
                            {item.delivered_at || '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {data && data.totalPages > 1 ? (
                  <div className="mt-4 flex items-center justify-between border-t border-[var(--ft-border-color)] pt-3 text-xs text-[var(--ft-text-muted)]">
                    <span>
                      Page {data.page} of {data.totalPages}
                    </span>
                    <div className="flex gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={data.page <= 1}
                        onClick={() =>
                          setApplied((prev) => ({ ...prev, page: Math.max(1, prev.page - 1) }))
                        }
                      >
                        Prev
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={data.page >= data.totalPages}
                        onClick={() =>
                          setApplied((prev) => ({
                            ...prev,
                            page: Math.min(data.totalPages, prev.page + 1),
                          }))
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

        {/* Campaigns with Uploaded Suppression Lists */}
        {data && data.campaign_files.length > 0 ? (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <FileSpreadsheet className="h-4 w-4 text-[var(--ft-primary)]" />
                <span>Campaigns with Suppression Files ({data.campaign_files.length})</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-2">
              {data.campaign_files.map((cf) => (
                <Badge key={cf.campaign_id} variant="default">
                  {cf.campaign_name} {cf.campaign_code ? `(${cf.campaign_code})` : ''}
                </Badge>
              ))}
            </CardContent>
          </Card>
        ) : null}
      </div>
    </AppShell>
  );
}
