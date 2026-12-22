'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { Eye, Search } from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  CardContent,
  DatePicker,
  Input,
  PageHeader,
  Select,
} from '@dfbridge/ui';
import { AppShell } from '@/components/app-shell';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui-states';
import { useAuthUser } from '@/hooks/use-auth-user';
import { apiFetch } from '@/lib/api-client';

interface QaQueueResponse {
  items: Array<{
    id: number;
    lead_id: string;
    campaign_id: number;
    campaign_name: string | null;
    first_name: string | null;
    last_name: string | null;
    email: string | null;
    company_name: string | null;
    agent_name: string | null;
    qa_status: string;
    client_delivery_status: string | null;
    created_at: string | null;
  }>;
  total: number;
  page: number;
  perPage: number;
  totalPages: number;
  campaigns: Array<{ id: number; name: string }>;
}

export default function QaAuditQueuePage() {
  const authQuery = useAuthUser();
  const user = authQuery.data?.user;

  const [campaignId, setCampaignId] = useState('');
  const [qaStatus, setQaStatus] = useState('PendingQueue');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const qs = new URLSearchParams();
  if (campaignId) qs.set('campaign_id', campaignId);
  if (qaStatus) qs.set('qa_status', qaStatus);
  if (dateFrom) qs.set('date_from', dateFrom);
  if (dateTo) qs.set('date_to', dateTo);
  if (search.trim()) qs.set('search', search.trim());
  qs.set('page', String(page));
  qs.set('per_page', '25');

  const queueQuery = useQuery({
    queryKey: ['qa', 'pending', qs.toString()],
    queryFn: () => apiFetch<QaQueueResponse>(`/qa/pending?${qs.toString()}`),
    enabled: Boolean(user),
  });

  if (authQuery.isLoading || !user) {
    return (
      <div className="p-6">
        <LoadingState label="Loading QA Audit Queue..." />
      </div>
    );
  }

  const data = queueQuery.data;

  return (
    <AppShell user={user}>
      <div className="space-y-5">
        <PageHeader
          title="Pending QA Audit Queue"
          subtitle={`${data?.total.toLocaleString() ?? 0} lead(s) matching QA queue criteria`}
          actions={
            <Link href="/qa">
              <Button variant="outline" size="sm">
                Back to QA Dashboard
              </Button>
            </Link>
          }
        />

        <Card>
          <CardContent className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-2 lg:grid-cols-5">
            <Input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search Lead ID, email, company..."
              leftIcon={<Search className="h-3.5 w-3.5" />}
            />
            <Select
              value={campaignId}
              onChange={(e) => {
                setCampaignId(e.target.value);
                setPage(1);
              }}
            >
              <option value="">All Permitted Campaigns</option>
              {(data?.campaigns || []).map((c) => (
                <option key={c.id} value={String(c.id)}>
                  {c.name}
                </option>
              ))}
            </Select>
            <Select
              value={qaStatus}
              onChange={(e) => {
                setQaStatus(e.target.value);
                setPage(1);
              }}
            >
              <option value="PendingQueue">Pending Audit Queue</option>
              <option value="Pending">Pending</option>
              <option value="In Progress">In Progress</option>
              <option value="Rework Needed">Rework Needed</option>
              <option value="Qualified">Qualified</option>
              <option value="Disqualified">Disqualified</option>
              <option value="All">All Statuses</option>
            </Select>
            <DatePicker
              value={dateFrom}
              onChange={(v) => {
                setDateFrom(v);
                setPage(1);
              }}
              placeholder="From Date"
            />
            <DatePicker
              value={dateTo}
              onChange={(v) => {
                setDateTo(v);
                setPage(1);
              }}
              placeholder="To Date"
            />
          </CardContent>
        </Card>

        {queueQuery.isLoading ? (
          <LoadingState label="Loading QA queue..." />
        ) : queueQuery.isError ? (
          <ErrorState message={(queueQuery.error as Error)?.message || 'Failed to load QA queue'} />
        ) : !data?.items.length ? (
          <EmptyState title="No leads in queue" description="No leads match your current QA filters." />
        ) : (
          <Card>
            <CardContent className="overflow-x-auto p-0">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[var(--ft-border-color)] bg-[var(--ft-surface-solid)] text-[var(--ft-text-muted)]">
                  <tr>
                    <th className="px-4 py-3">Lead ID</th>
                    <th className="px-4 py-3">Contact & Company</th>
                    <th className="px-4 py-3">Campaign</th>
                    <th className="px-4 py-3">Agent</th>
                    <th className="px-4 py-3">QA Status</th>
                    <th className="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {data.items.map((row) => (
                    <tr key={row.id} className="border-b border-[var(--ft-border-color)]/60">
                      <td className="px-4 py-2.5 font-mono font-semibold text-[var(--ft-accent)]">
                        {row.lead_id}
                      </td>
                      <td className="px-4 py-2.5">
                        <div className="font-semibold">
                          {`${row.first_name || ''} ${row.last_name || ''}`.trim() || '—'}
                        </div>
                        <div className="text-[11px] text-[var(--ft-text-muted)]">
                          {row.email || '—'} · {row.company_name || '—'}
                        </div>
                      </td>
                      <td className="px-4 py-2.5">{row.campaign_name || '—'}</td>
                      <td className="px-4 py-2.5 text-[var(--ft-text-muted)]">{row.agent_name || '—'}</td>
                      <td className="px-4 py-2.5">
                        <Badge variant="warning">{row.qa_status}</Badge>
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <Link href={`/leads/${row.id}`}>
                          <Button variant="outline" size="sm">
                            <Eye className="mr-1 h-3 w-3" />
                            Review
                          </Button>
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>
        )}

        {data && data.totalPages > 1 ? (
          <div className="flex items-center justify-between text-xs text-[var(--ft-text-muted)]">
            <span>
              Page {data.page} of {data.totalPages} ({data.total.toLocaleString()} total)
            </span>
            <div className="flex gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                Previous
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={page >= data.totalPages}
                onClick={() => setPage((p) => p + 1)}
              >
                Next
              </Button>
            </div>
          </div>
        ) : null}
      </div>
    </AppShell>
  );
}
