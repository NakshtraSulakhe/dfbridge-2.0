'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowUpDown,
  Eye,
  Filter,
  Pencil,
  Plus,
  RotateCcw,
  Search,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  DatePicker,
  Input,
  PageHeader,
  Select,
} from '@dfbridge/ui';
import { AppShell } from '@/components/app-shell';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui-states';
import { useAuthUser } from '@/hooks/use-auth-user';
import { apiFetch } from '@/lib/api-client';

interface MyLeadItem {
  id: number;
  lead_id: string;
  campaign_id: number;
  campaign_name: string;
  campaign_code: string | null;
  first_name: string;
  last_name: string;
  job_title: string;
  email: string;
  contact_phone: string;
  company_name: string;
  qa_status: string;
  qa_comment: string;
  qa_client_comment: string;
  client_delivery_status: string;
  created_at: string | null;
  recording_count: number;
  can_edit: boolean;
}

interface MyLeadsResponse {
  items: MyLeadItem[];
  total: number;
  page: number;
  perPage: number;
  totalPages: number;
  campaigns: Array<{ id: number; name: string; code: string | null }>;
}

const QA_STATUS_OPTIONS = [
  'Pending',
  'Qualified',
  'Disqualified',
  'Rectified',
  'Duplicate',
  'Rework Needed',
];

function qaBadgeVariant(status: string): 'default' | 'success' | 'warning' | 'danger' | 'info' {
  switch (status) {
    case 'Qualified':
    case 'Rectified':
      return 'success';
    case 'Disqualified':
    case 'Duplicate':
      return 'danger';
    case 'Rework Needed':
      return 'warning';
    default:
      return 'info';
  }
}

function formatDateTime(raw: string | null): { date: string; time: string } {
  if (!raw) return { date: '—', time: '—' };
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return { date: raw, time: '' };
  return {
    date: d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }),
    time: d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false }),
  };
}

export default function MyLeadsPage() {
  const authQuery = useAuthUser();
  const user = authQuery.data?.user;

  // Draft filter inputs
  const [campaignId, setCampaignId] = useState('');
  const [search, setSearch] = useState('');
  const [qaStatus, setQaStatus] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [perPage, setPerPage] = useState('10');

  // Applied query params
  const [applied, setApplied] = useState({
    campaignId: '',
    search: '',
    qaStatus: '',
    dateFrom: '',
    dateTo: '',
    perPage: '10',
    page: 1,
    sortBy: 'created_at',
    sortDir: 'desc' as 'asc' | 'desc',
  });

  const queryString = new URLSearchParams({
    ...(applied.campaignId ? { campaign_id: applied.campaignId } : {}),
    ...(applied.search ? { search: applied.search } : {}),
    ...(applied.qaStatus ? { qa_status: applied.qaStatus } : {}),
    ...(applied.dateFrom ? { date_from: applied.dateFrom } : {}),
    ...(applied.dateTo ? { date_to: applied.dateTo } : {}),
    page: String(applied.page),
    per_page: applied.perPage,
    sort_by: applied.sortBy,
    sort_dir: applied.sortDir,
  }).toString();

  const leadsQuery = useQuery({
    queryKey: ['leads', 'my', queryString],
    queryFn: () => apiFetch<MyLeadsResponse>(`/leads/my?${queryString}`),
    enabled: Boolean(user),
  });

  const canEntry =
    user?.permissions?.includes('*') ||
    user?.permissions?.includes('leads.entry') ||
    user?.permissions?.includes('leads.entry.page');

  const activeFilterCount = [
    applied.campaignId,
    applied.search,
    applied.qaStatus,
    applied.dateFrom,
    applied.dateTo,
  ].filter(Boolean).length;

  const handleApply = (e: React.FormEvent) => {
    e.preventDefault();
    setApplied((prev) => ({
      ...prev,
      campaignId,
      search,
      qaStatus,
      dateFrom,
      dateTo,
      perPage,
      page: 1,
    }));
  };

  const handleClear = () => {
    setCampaignId('');
    setSearch('');
    setQaStatus('');
    setDateFrom('');
    setDateTo('');
    setPerPage('10');
    setApplied({
      campaignId: '',
      search: '',
      qaStatus: '',
      dateFrom: '',
      dateTo: '',
      perPage: '10',
      page: 1,
      sortBy: 'created_at',
      sortDir: 'desc',
    });
  };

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
        <LoadingState label="Loading My Leads workspace..." />
      </div>
    );
  }

  const data = leadsQuery.data;
  const items = data?.items ?? [];
  const total = data?.total ?? 0;
  const page = data?.page ?? 1;
  const totalPages = data?.totalPages ?? 1;
  const currentPerPage = data?.perPage ?? Number(applied.perPage);
  const serialStart = (page - 1) * currentPerPage + 1;

  return (
    <AppShell user={user}>
      <div className="space-y-6">
        <PageHeader
          title="My Leads"
          subtitle="Review the leads you created, filter by campaign and QA status, and inspect or edit permitted records."
          actions={
            canEntry ? (
              <Link href="/leads/entry">
                <Button variant="primary" size="sm">
                  <Plus className="mr-1.5 h-4 w-4" />
                  New Lead
                </Button>
              </Link>
            ) : null
          }
        />

        {/* Legacy 6-Control Filter Bar */}
        <Card>
          <CardContent className="pt-5">
            <form
              onSubmit={handleApply}
              className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6"
            >
              <div>
                <label
                  htmlFor="my-leads-campaign"
                  className="mb-1 block text-xs font-semibold text-[var(--ft-text-muted)]"
                >
                  Campaign
                </label>
                <Select
                  id="my-leads-campaign"
                  value={campaignId}
                  onChange={(e) => setCampaignId(e.target.value)}
                >
                  <option value="">All Campaigns</option>
                  {(data?.campaigns ?? []).map((c) => (
                    <option key={c.id} value={String(c.id)}>
                      {c.name} {c.code ? `(${c.code})` : ''}
                    </option>
                  ))}
                </Select>
              </div>

              <div>
                <label
                  htmlFor="my-leads-search"
                  className="mb-1 block text-xs font-semibold text-[var(--ft-text-muted)]"
                >
                  Quick Search
                </label>
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--ft-text-muted)]" />
                  <Input
                    id="my-leads-search"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Name, email, company, lead ID"
                    className="pl-8"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="my-leads-qa-status"
                  className="mb-1 block text-xs font-semibold text-[var(--ft-text-muted)]"
                >
                  QA Status
                </label>
                <Select
                  id="my-leads-qa-status"
                  value={qaStatus}
                  onChange={(e) => setQaStatus(e.target.value)}
                >
                  <option value="">All Status</option>
                  {QA_STATUS_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </Select>
              </div>

              <div>
                <label
                  htmlFor="my-leads-date-from"
                  className="mb-1 block text-xs font-semibold text-[var(--ft-text-muted)]"
                >
                  From
                </label>
                <DatePicker
                  id="my-leads-date-from"
                  value={dateFrom}
                  onChange={(v) => setDateFrom(v)}
                  clearable={false}
                />
              </div>

              <div>
                <label
                  htmlFor="my-leads-date-to"
                  className="mb-1 block text-xs font-semibold text-[var(--ft-text-muted)]"
                >
                  To
                </label>
                <DatePicker
                  id="my-leads-date-to"
                  value={dateTo}
                  onChange={(v) => setDateTo(v)}
                  clearable={false}
                />
              </div>

              <div className="flex items-end gap-2">
                <div className="w-20 shrink-0">
                  <label
                    htmlFor="my-leads-per-page"
                    className="mb-1 block text-xs font-semibold text-[var(--ft-text-muted)]"
                  >
                    Rows
                  </label>
                  <Select
                    id="my-leads-per-page"
                    value={perPage}
                    onChange={(e) => setPerPage(e.target.value)}
                  >
                    {[10, 25, 50, 100, 500].map((n) => (
                      <option key={n} value={String(n)}>
                        {n}
                      </option>
                    ))}
                  </Select>
                </div>
                <Button type="submit" variant="primary" size="sm" className="flex-1">
                  Apply
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={handleClear}
                  aria-label="Clear filters"
                  title="Clear filters"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>

        {/* Lead Queue Table */}
        <Card>
          <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle className="text-base">Lead Queue</CardTitle>
              <p className="text-xs text-[var(--ft-text-muted)]">
                Showing {items.length} of {total.toLocaleString()} leads
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {activeFilterCount > 0 ? (
                <Badge variant="info">
                  <Filter className="mr-1 h-3 w-3" />
                  {activeFilterCount} filter(s) active
                </Badge>
              ) : null}
              <Badge variant="default">{currentPerPage} rows per page</Badge>
            </div>
          </CardHeader>
          <CardContent>
            {leadsQuery.isLoading ? (
              <LoadingState label="Loading your leads..." />
            ) : leadsQuery.isError ? (
              <ErrorState
                message={(leadsQuery.error as Error)?.message || 'Unable to load My Leads'}
              />
            ) : items.length === 0 ? (
              <EmptyState
                title="No leads found"
                description="No leads match your current ownership scope and filters."
              />
            ) : (
              <>
                {/* Desktop & Responsive Table (8 Legacy Columns) */}
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[820px] border-collapse text-left text-sm">
                    <thead>
                      <tr className="border-b border-[var(--ft-border-color)] text-xs uppercase tracking-wide text-[var(--ft-text-muted)]">
                        <th className="px-3 py-3">SR No.</th>
                        <th className="px-3 py-3">
                          <button
                            type="button"
                            onClick={() => toggleSort('created_at')}
                            className="inline-flex items-center gap-1 font-semibold hover:text-[var(--ft-text)]"
                          >
                            Date <ArrowUpDown className="h-3 w-3" />
                          </button>
                        </th>
                        <th className="px-3 py-3">
                          <button
                            type="button"
                            onClick={() => toggleSort('first_name')}
                            className="inline-flex items-center gap-1 font-semibold hover:text-[var(--ft-text)]"
                          >
                            Lead <ArrowUpDown className="h-3 w-3" />
                          </button>
                        </th>
                        <th className="px-3 py-3">Contact</th>
                        <th className="px-3 py-3">
                          <button
                            type="button"
                            onClick={() => toggleSort('company_name')}
                            className="inline-flex items-center gap-1 font-semibold hover:text-[var(--ft-text)]"
                          >
                            Company <ArrowUpDown className="h-3 w-3" />
                          </button>
                        </th>
                        <th className="px-3 py-3">
                          <button
                            type="button"
                            onClick={() => toggleSort('campaign_name')}
                            className="inline-flex items-center gap-1 font-semibold hover:text-[var(--ft-text)]"
                          >
                            Campaign <ArrowUpDown className="h-3 w-3" />
                          </button>
                        </th>
                        <th className="px-3 py-3">
                          <button
                            type="button"
                            onClick={() => toggleSort('qa_status')}
                            className="inline-flex items-center gap-1 font-semibold hover:text-[var(--ft-text)]"
                          >
                            QA / Comments <ArrowUpDown className="h-3 w-3" />
                          </button>
                        </th>
                        <th className="px-3 py-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--ft-border-color)]">
                      {items.map((lead, idx) => {
                        const dt = formatDateTime(lead.created_at);
                        const fullName =
                          `${lead.first_name} ${lead.last_name}`.trim() || `Lead #${lead.id}`;
                        return (
                          <tr
                            key={lead.id}
                            className="transition hover:bg-[var(--ft-primary-soft)]/30"
                          >
                            <td className="px-3 py-3 text-xs text-[var(--ft-text-muted)]">
                              {serialStart + idx}
                            </td>
                            <td className="px-3 py-3">
                              <div className="font-medium text-[var(--ft-text)]">{dt.date}</div>
                              <div className="text-xs text-[var(--ft-text-muted)]">
                                Created at · {dt.time}
                              </div>
                            </td>
                            <td className="px-3 py-3">
                              <div className="font-semibold text-[var(--ft-text)]">{fullName}</div>
                              <div className="text-xs text-[var(--ft-text-muted)]">
                                Lead reference · {lead.lead_id}
                              </div>
                            </td>
                            <td className="px-3 py-3">
                              <div className="text-[var(--ft-text)]">
                                {lead.email || 'No email'}
                              </div>
                              <div className="text-xs text-[var(--ft-text-muted)]">
                                Contact number · {lead.contact_phone || 'N/A'}
                              </div>
                            </td>
                            <td className="px-3 py-3">
                              <div className="font-medium text-[var(--ft-text)]">
                                {lead.company_name || 'No company'}
                              </div>
                              <div className="text-xs text-[var(--ft-text-muted)]">
                                Job title · {lead.job_title || 'N/A'}
                              </div>
                            </td>
                            <td className="px-3 py-3">
                              <div className="font-medium text-[var(--ft-text)]">
                                {lead.campaign_name}
                              </div>
                              <div className="text-xs text-[var(--ft-text-muted)]">
                                {lead.campaign_code
                                  ? `Campaign code · ${lead.campaign_code}`
                                  : 'Campaign assignment'}
                              </div>
                            </td>
                            <td className="px-3 py-3">
                              <Badge variant={qaBadgeVariant(lead.qa_status)}>
                                {lead.qa_status}
                              </Badge>
                              {lead.qa_comment ? (
                                <div className="mt-1 text-xs text-[var(--ft-text-muted)]">
                                  QA: {lead.qa_comment}
                                </div>
                              ) : null}
                              {lead.qa_client_comment ? (
                                <div className="text-xs text-[var(--ft-text-muted)]">
                                  Client: {lead.qa_client_comment}
                                </div>
                              ) : null}
                              {!lead.qa_comment && !lead.qa_client_comment ? (
                                <div className="mt-1 text-xs text-[var(--ft-text-muted)]">
                                  No QA comments yet
                                </div>
                              ) : null}
                            </td>
                            <td className="px-3 py-3 text-right">
                              <div className="inline-flex items-center gap-2">
                                <Link href={`/leads/${lead.id}`} title="View Details">
                                  <Button variant="outline" size="sm">
                                    <Eye className="h-3.5 w-3.5" />
                                  </Button>
                                </Link>
                                {lead.can_edit ? (
                                  <Link href={`/leads/${lead.id}?edit=1`} title="Edit Lead">
                                    <Button variant="outline" size="sm">
                                      <Pencil className="h-3.5 w-3.5" />
                                    </Button>
                                  </Link>
                                ) : null}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Pagination */}
                <div className="mt-5 flex flex-col items-center justify-between gap-3 border-t border-[var(--ft-border-color)] pt-4 sm:flex-row">
                  <div className="text-xs text-[var(--ft-text-muted)]">
                    Page {page} of {totalPages} ({total.toLocaleString()} total leads)
                  </div>
                  {totalPages > 1 ? (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={page <= 1}
                        onClick={() =>
                          setApplied((prev) => ({ ...prev, page: Math.max(1, page - 1) }))
                        }
                      >
                        Prev
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={page >= totalPages}
                        onClick={() =>
                          setApplied((prev) => ({
                            ...prev,
                            page: Math.min(totalPages, page + 1),
                          }))
                        }
                      >
                        Next
                      </Button>
                    </div>
                  ) : null}
                </div>
              </>
            )}
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
