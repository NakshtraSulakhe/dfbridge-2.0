'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowUpDown,
  CheckCircle2,
  Eye,
  RotateCcw,
  Search,
  ShieldCheck,
  Sparkles,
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
  Modal,
  PageHeader,
  Select,
} from '@dfbridge/ui';
import { AppShell } from '@/components/app-shell';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui-states';
import { useAuthUser } from '@/hooks/use-auth-user';
import { apiFetch, ApiError } from '@/lib/api-client';

interface FlaggedLeadItem {
  id: number;
  lead_id: string;
  campaign_id: number;
  campaign_name: string;
  campaign_code: string | null;
  first_name: string;
  last_name: string;
  email: string;
  company_name: string;
  company_domain: string;
  agent_name: string;
  qa_status: string;
  qa_comment: string;
  client_delivery_status: string;
  created_at: string | null;
}

interface DuplicateQueueResponse {
  items: FlaggedLeadItem[];
  total: number;
  page: number;
  perPage: number;
  totalPages: number;
  summary: {
    duplicate_count: number;
    duplicate_supp_count: number;
    total_flagged: number;
  };
  can_resolve: boolean;
}

interface DuplicateSearchMatch {
  id: number;
  lead_id: string;
  campaign_id: number;
  campaign_name: string;
  campaign_code: string | null;
  first_name: string;
  last_name: string;
  email: string;
  company_name: string;
  company_domain: string;
  qa_status: string;
  client_delivery_status: string;
  created_at: string | null;
  can_open_detail: boolean;
}

interface DuplicateSearchResponse {
  count: number;
  matches: DuplicateSearchMatch[];
}

const RESOLUTION_OPTIONS = [
  'Pending',
  'Qualified',
  'Rectified',
  'Rework Needed',
  'Disqualified',
  'Duplicate/Supp',
];

export default function LeadDuplicatesPage() {
  const authQuery = useAuthUser();
  const user = authQuery.data?.user;
  const queryClient = useQueryClient();

  const [activeTab, setActiveTab] = useState<'queue' | 'lookup'>('queue');

  // Queue filters
  const [qaStatus, setQaStatus] = useState('');
  const [search, setSearch] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [perPage, setPerPage] = useState('20');
  const [applied, setApplied] = useState({
    qaStatus: '',
    search: '',
    dateFrom: '',
    dateTo: '',
    perPage: '20',
    page: 1,
    sortBy: 'created_at',
    sortDir: 'desc' as 'asc' | 'desc',
  });

  // Resolution modal
  const [resolvingLead, setResolvingLead] = useState<FlaggedLeadItem | null>(null);
  const [nextStatus, setNextStatus] = useState('Rectified');
  const [resolutionReason, setResolutionReason] = useState('');
  const [resolveError, setResolveError] = useState<string | null>(null);
  const [resolveSuccess, setResolveSuccess] = useState<string | null>(null);

  // Live duplicate lookup state
  const [lookup, setLookup] = useState({
    first_name: '',
    last_name: '',
    email: '',
    company_name: '',
    search: '',
    campaign_id: '',
    all_data: false,
  });
  const [lookupResult, setLookupResult] = useState<DuplicateSearchResponse | null>(null);
  const [lookupError, setLookupError] = useState<string | null>(null);

  const qs = new URLSearchParams({
    ...(applied.qaStatus ? { qa_status: applied.qaStatus } : {}),
    ...(applied.search ? { search: applied.search } : {}),
    ...(applied.dateFrom ? { date_from: applied.dateFrom } : {}),
    ...(applied.dateTo ? { date_to: applied.dateTo } : {}),
    page: String(applied.page),
    per_page: applied.perPage,
    sort_by: applied.sortBy,
    sort_dir: applied.sortDir,
  }).toString();

  const queueQuery = useQuery({
    queryKey: ['leads', 'duplicates', 'queue', qs],
    queryFn: () => apiFetch<DuplicateQueueResponse>(`/leads/duplicates/queue?${qs}`),
    enabled: Boolean(user),
  });

  const resolveMutation = useMutation({
    mutationFn: async () => {
      if (!resolvingLead) throw new Error('No lead selected');
      return apiFetch<{ id: number; lead_id: string; qa_status: string }>(
        `/leads/duplicates/${resolvingLead.id}/resolve`,
        {
          method: 'PATCH',
          body: JSON.stringify({
            qa_status: nextStatus,
            qa_comment: resolutionReason,
          }),
        },
      );
    },
    onSuccess: (res) => {
      setResolveSuccess(`Updated ${res.lead_id} to ${res.qa_status}.`);
      setResolveError(null);
      setResolvingLead(null);
      setResolutionReason('');
      queryClient.invalidateQueries({ queryKey: ['leads', 'duplicates', 'queue'] });
    },
    onError: (err) => {
      setResolveError(
        err instanceof ApiError ? err.message : (err as Error)?.message || 'Failed to resolve lead',
      );
    },
  });

  const lookupMutation = useMutation({
    mutationFn: () =>
      apiFetch<DuplicateSearchResponse>('/leads/duplicates/search', {
        method: 'POST',
        body: JSON.stringify({
          first_name: lookup.first_name || undefined,
          last_name: lookup.last_name || undefined,
          email: lookup.email || undefined,
          company_name: lookup.company_name || undefined,
          search: lookup.search || undefined,
          campaign_id: lookup.campaign_id ? Number(lookup.campaign_id) : undefined,
          all_data: lookup.all_data,
        }),
      }),
    onSuccess: (data) => {
      setLookupResult(data);
      setLookupError(null);
    },
    onError: (err) => {
      setLookupError(
        err instanceof ApiError ? err.message : (err as Error)?.message || 'Lookup failed',
      );
    },
  });

  const toggleSort = (col: string) => {
    setApplied((prev) => ({
      ...prev,
      sortBy: col,
      sortDir: prev.sortBy === col && prev.sortDir === 'desc' ? 'asc' : 'desc',
      page: 1,
    }));
  };

  if (authQuery.isLoading || !user) {
    return (
      <div className="p-6">
        <LoadingState label="Loading Duplicate Detection workspace..." />
      </div>
    );
  }

  const queueData = queueQuery.data;
  const items = queueData?.items ?? [];

  return (
    <AppShell user={user}>
      <div className="space-y-6">
        <PageHeader
          title="Duplicate Detection & Review"
          subtitle="Inspect flagged Duplicate and Duplicate/Supp leads, run live duplicate lookups, and resolve permitted overrides with full audit logging."
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <Link href="/leads/suppression">
                <Button variant="outline" size="sm">
                  Suppression List
                </Button>
              </Link>
              <Button
                type="button"
                variant={activeTab === 'queue' ? 'primary' : 'outline'}
                size="sm"
                onClick={() => setActiveTab('queue')}
              >
                Flagged Queue ({queueData?.summary.total_flagged ?? 0})
              </Button>
              <Button
                type="button"
                variant={activeTab === 'lookup' ? 'primary' : 'outline'}
                size="sm"
                onClick={() => setActiveTab('lookup')}
              >
                <Sparkles className="mr-1.5 h-3.5 w-3.5" />
                Live Lookup
              </Button>
            </div>
          }
        />

        {/* Summary KPI Cards */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <Card>
            <CardContent className="py-4">
              <div className="text-xs font-semibold uppercase tracking-wide text-[var(--ft-text-muted)]">
                Flagged Duplicates
              </div>
              <div className="mt-1 text-2xl font-bold text-[var(--ft-text)]">
                {(queueData?.summary.duplicate_count ?? 0).toLocaleString()}
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="py-4">
              <div className="text-xs font-semibold uppercase tracking-wide text-[var(--ft-text-muted)]">
                Duplicate / Suppressed
              </div>
              <div className="mt-1 text-2xl font-bold text-[var(--ft-warning)]">
                {(queueData?.summary.duplicate_supp_count ?? 0).toLocaleString()}
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="py-4">
              <div className="text-xs font-semibold uppercase tracking-wide text-[var(--ft-text-muted)]">
                Total Requiring Review
              </div>
              <div className="mt-1 text-2xl font-bold text-[var(--ft-accent)]">
                {(queueData?.summary.total_flagged ?? 0).toLocaleString()}
              </div>
            </CardContent>
          </Card>
        </div>

        {resolveSuccess ? (
          <div className="flex items-center gap-2 rounded-[var(--ft-radius)] bg-[var(--ft-success-soft)] p-3.5 text-sm text-[var(--ft-success)]">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{resolveSuccess}</span>
          </div>
        ) : null}

        {activeTab === 'queue' ? (
          <>
            {/* Filter Card */}
            <Card>
              <CardContent className="pt-5">
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    setApplied((prev) => ({
                      ...prev,
                      qaStatus,
                      search,
                      dateFrom,
                      dateTo,
                      perPage,
                      page: 1,
                    }));
                  }}
                  className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6"
                >
                  <div>
                    <label
                      htmlFor="dup-status"
                      className="mb-1 block text-xs font-semibold text-[var(--ft-text-muted)]"
                    >
                      Flag Status
                    </label>
                    <Select
                      id="dup-status"
                      value={qaStatus}
                      onChange={(e) => setQaStatus(e.target.value)}
                    >
                      <option value="">Flagged (Duplicate/Supp)</option>
                      <option value="Duplicate/Supp">Duplicate/Supp</option>
                      <option value="Rework Needed">Rework Needed</option>
                    </Select>
                  </div>

                  <div>
                    <label
                      htmlFor="dup-search"
                      className="mb-1 block text-xs font-semibold text-[var(--ft-text-muted)]"
                    >
                      Search
                    </label>
                    <Input
                      id="dup-search"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="Lead ID, name, email, domain"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="dup-from"
                      className="mb-1 block text-xs font-semibold text-[var(--ft-text-muted)]"
                    >
                      From
                    </label>
                    <DatePicker
                      id="dup-from"
                      value={dateFrom}
                      onChange={(v) => setDateFrom(v)}
                      clearable={false}
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="dup-to"
                      className="mb-1 block text-xs font-semibold text-[var(--ft-text-muted)]"
                    >
                      To
                    </label>
                    <DatePicker
                      id="dup-to"
                      value={dateTo}
                      onChange={(v) => setDateTo(v)}
                      clearable={false}
                    />
                  </div>

                  <div className="flex flex-wrap items-end gap-2 sm:col-span-2 lg:col-span-2">
                    <div className="w-24 shrink-0">
                      <label
                        htmlFor="dup-rows"
                        className="mb-1 block text-xs font-semibold text-[var(--ft-text-muted)]"
                      >
                        Rows
                      </label>
                      <Select
                        id="dup-rows"
                        aria-label="Rows per page"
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
                    <Button type="submit" variant="primary" size="sm">
                      Apply
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      aria-label="Reset filters"
                      onClick={() => {
                        setQaStatus('');
                        setSearch('');
                        setDateFrom('');
                        setDateTo('');
                        setPerPage('20');
                        setApplied({
                          qaStatus: '',
                          search: '',
                          dateFrom: '',
                          dateTo: '',
                          perPage: '20',
                          page: 1,
                          sortBy: 'created_at',
                          sortDir: 'desc',
                        });
                      }}
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </form>
              </CardContent>
            </Card>

            {/* Flagged Queue Table */}
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle className="text-base">
                  Flagged Leads ({queueData?.total ?? 0})
                </CardTitle>
              </CardHeader>
              <CardContent>
                {queueQuery.isLoading ? (
                  <LoadingState label="Loading duplicate queue..." />
                ) : queueQuery.isError ? (
                  <ErrorState
                    message={(queueQuery.error as Error)?.message || 'Failed to load duplicate queue'}
                  />
                ) : items.length === 0 ? (
                  <EmptyState
                    title="No flagged duplicates"
                    description="No leads match your current duplicate or suppression filter criteria."
                  />
                ) : (
                  <>
                    <div className="overflow-x-auto">
                      <table className="w-full min-w-[720px] border-collapse text-left text-sm">
                        <thead>
                          <tr className="border-b border-[var(--ft-border-color)] text-xs uppercase tracking-wide text-[var(--ft-text-muted)]">
                            <th className="px-3 py-3">
                              <button
                                type="button"
                                onClick={() => toggleSort('lead_id')}
                                className="inline-flex items-center gap-1 font-semibold"
                              >
                                Lead <ArrowUpDown className="h-3 w-3" />
                              </button>
                            </th>
                            <th className="px-3 py-3">Email / Domain</th>
                            <th className="px-3 py-3">
                              <button
                                type="button"
                                onClick={() => toggleSort('company_name')}
                                className="inline-flex items-center gap-1 font-semibold"
                              >
                                Company <ArrowUpDown className="h-3 w-3" />
                              </button>
                            </th>
                            <th className="px-3 py-3">Campaign</th>
                            <th className="px-3 py-3">
                              <button
                                type="button"
                                onClick={() => toggleSort('qa_status')}
                                className="inline-flex items-center gap-1 font-semibold"
                              >
                                Status <ArrowUpDown className="h-3 w-3" />
                              </button>
                            </th>
                            <th className="px-3 py-3 text-right">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[var(--ft-border-color)]">
                          {items.map((item) => (
                            <tr key={item.id} className="hover:bg-[var(--ft-primary-soft)]/25">
                              <td className="px-3 py-3">
                                <div className="font-semibold text-[var(--ft-text)]">
                                  {`${item.first_name} ${item.last_name}`.trim() || `#${item.id}`}
                                </div>
                                <div className="text-xs text-[var(--ft-text-muted)]">
                                  {item.lead_id}
                                </div>
                              </td>
                              <td className="px-3 py-3">
                                <div className="text-[var(--ft-text)]">{item.email || '—'}</div>
                                <div className="text-xs text-[var(--ft-text-muted)]">
                                  {item.company_domain || '—'}
                                </div>
                              </td>
                              <td className="px-3 py-3 text-[var(--ft-text)]">
                                {item.company_name || '—'}
                              </td>
                              <td className="px-3 py-3">
                                <div className="text-[var(--ft-text)]">{item.campaign_name}</div>
                                <div className="text-xs text-[var(--ft-text-muted)]">
                                  {item.campaign_code || ''}
                                </div>
                              </td>
                              <td className="px-3 py-3">
                                <Badge
                                  variant={
                                    item.qa_status === 'Duplicate/Supp' ? 'warning' : 'danger'
                                  }
                                >
                                  {item.qa_status}
                                </Badge>
                                {item.qa_comment ? (
                                  <div className="mt-1 max-w-xs truncate text-xs text-[var(--ft-text-muted)]">
                                    {item.qa_comment}
                                  </div>
                                ) : null}
                              </td>
                              <td className="px-3 py-3 text-right">
                                <div className="inline-flex items-center gap-2">
                                  <Link href={`/leads/${item.id}`}>
                                    <Button variant="outline" size="sm" aria-label="View lead">
                                      <Eye className="h-3.5 w-3.5" />
                                    </Button>
                                  </Link>
                                  {queueData?.can_resolve ? (
                                    <Button
                                      type="button"
                                      variant="primary"
                                      size="sm"
                                      onClick={() => {
                                        setResolvingLead(item);
                                        setNextStatus('Rectified');
                                        setResolutionReason('');
                                        setResolveError(null);
                                      }}
                                    >
                                      <ShieldCheck className="mr-1 h-3.5 w-3.5" />
                                      Resolve
                                    </Button>
                                  ) : null}
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    {/* Pagination */}
                    {queueData && queueData.totalPages > 1 ? (
                      <div className="mt-4 flex items-center justify-between border-t border-[var(--ft-border-color)] pt-3 text-xs text-[var(--ft-text-muted)]">
                        <span>
                          Page {queueData.page} of {queueData.totalPages}
                        </span>
                        <div className="flex gap-2">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={queueData.page <= 1}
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
                            disabled={queueData.page >= queueData.totalPages}
                            onClick={() =>
                              setApplied((prev) => ({
                                ...prev,
                                page: Math.min(queueData.totalPages, prev.page + 1),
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
          </>
        ) : (
          /* Live Duplicate Lookup Tab */
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Live Duplicate Search (`check_duplicates`)</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  lookupMutation.mutate();
                }}
                className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3"
              >
                <Input
                  placeholder="First Name"
                  value={lookup.first_name}
                  onChange={(e) => setLookup((p) => ({ ...p, first_name: e.target.value }))}
                />
                <Input
                  placeholder="Last Name"
                  value={lookup.last_name}
                  onChange={(e) => setLookup((p) => ({ ...p, last_name: e.target.value }))}
                />
                <Input
                  placeholder="Work Email"
                  value={lookup.email}
                  onChange={(e) => setLookup((p) => ({ ...p, email: e.target.value }))}
                />
                <Input
                  placeholder="Company Name"
                  value={lookup.company_name}
                  onChange={(e) => setLookup((p) => ({ ...p, company_name: e.target.value }))}
                />
                <Input
                  placeholder="Quick Search (Lead ID, keyword)"
                  value={lookup.search}
                  onChange={(e) => setLookup((p) => ({ ...p, search: e.target.value }))}
                />
                <Input
                  placeholder="Campaign ID (optional)"
                  value={lookup.campaign_id}
                  onChange={(e) => setLookup((p) => ({ ...p, campaign_id: e.target.value }))}
                />
                <div className="flex items-center gap-2 sm:col-span-2 lg:col-span-3">
                  <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-[var(--ft-text)]">
                    <Checkbox
                      checked={lookup.all_data}
                      onChange={(e) => setLookup((p) => ({ ...p, all_data: e.target.checked }))}
                    />
                    <span>Global search across all campaigns (privileged roles only)</span>
                  </label>
                  <div className="ml-auto">
                    <Button type="submit" variant="primary" disabled={lookupMutation.isPending}>
                      <Search className="mr-1.5 h-4 w-4" />
                      {lookupMutation.isPending ? 'Searching...' : 'Search Duplicates'}
                    </Button>
                  </div>
                </div>
              </form>

              {lookupError ? <ErrorState message={lookupError} /> : null}

              {lookupResult ? (
                <div className="space-y-2 pt-2">
                  <div className="text-xs font-semibold text-[var(--ft-text-muted)]">
                    Found {lookupResult.count} matching record(s)
                  </div>
                  {lookupResult.matches.length === 0 ? (
                    <EmptyState
                      title="No duplicate matches"
                      description="No matching leads were found in your authorized scope."
                    />
                  ) : (
                    <div className="space-y-2">
                      {lookupResult.matches.map((m) => (
                        <div
                          key={m.id}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--ft-radius)] bg-[var(--ft-surface)] p-3 text-sm shadow-[var(--ft-shadow-inset-sm)]"
                        >
                          <div>
                            <div className="font-semibold text-[var(--ft-text)]">
                              {`${m.first_name} ${m.last_name}`.trim()} · {m.lead_id}
                            </div>
                            <div className="text-xs text-[var(--ft-text-muted)]">
                              {m.email} · {m.company_name} · {m.campaign_name}
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            <Badge variant="info">{m.qa_status}</Badge>
                            {m.can_open_detail ? (
                              <Link href={`/leads/${m.id}`}>
                                <Button variant="outline" size="sm">
                                  Open
                                </Button>
                              </Link>
                            ) : null}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ) : null}
            </CardContent>
          </Card>
        )}

        {/* Authorized Resolution Modal */}
        <Modal
          open={Boolean(resolvingLead)}
          onClose={() => setResolvingLead(null)}
          title={
            resolvingLead
              ? `Resolve Duplicate Decision — ${resolvingLead.lead_id}`
              : 'Resolve Duplicate'
          }
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!resolveMutation.isPending) resolveMutation.mutate();
            }}
            className="space-y-4"
          >
            {resolveError ? (
              <div className="flex items-center gap-2 rounded-[var(--ft-radius)] bg-[var(--ft-danger-soft)] p-3 text-xs text-[var(--ft-danger)]">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                <span>{resolveError}</span>
              </div>
            ) : null}

            <div>
              <label className="mb-1 block text-xs font-semibold text-[var(--ft-text-muted)]">
                Target QA Status
              </label>
              <Select value={nextStatus} onChange={(e) => setNextStatus(e.target.value)}>
                {RESOLUTION_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </Select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[var(--ft-text-muted)]">
                Audit Reason / QA Comment *
              </label>
              <textarea
                rows={3}
                required
                value={resolutionReason}
                onChange={(e) => setResolutionReason(e.target.value)}
                placeholder="Explain why this duplicate/suppression flag is being resolved or overridden..."
                className="w-full rounded-[var(--ft-radius)] border border-[var(--ft-border-color)] bg-[var(--ft-surface)] px-3 py-2 text-sm text-[var(--ft-text)] shadow-[var(--ft-shadow-inset-sm)] outline-none focus:border-[var(--ft-accent)]"
              />
            </div>

            <div className="flex justify-end gap-2">
              <Button type="button" variant="ghost" onClick={() => setResolvingLead(null)}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" disabled={resolveMutation.isPending}>
                {resolveMutation.isPending ? 'Saving...' : 'Confirm Resolution'}
              </Button>
            </div>
          </form>
        </Modal>
      </div>
    </AppShell>
  );
}
