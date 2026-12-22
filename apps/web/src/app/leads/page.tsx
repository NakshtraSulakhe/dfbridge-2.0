'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { Download, Eye, Search } from 'lucide-react';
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

interface ManageLeadsResponse {
  items: Array<{
    id: number;
    lead_id: string;
    campaign_id: number;
    campaign_name: string | null;
    campaign_code: string | null;
    client_code: string | null;
    agent_name: string | null;
    first_name: string | null;
    last_name: string | null;
    email: string | null;
    company_name: string | null;
    qa_status: string;
    client_delivery_status: string | null;
    created_at: string | null;
  }>;
  total: number;
  page: number;
  perPage: number;
  totalPages: number;
  campaigns: Array<{ id: number; name: string; code: string | null }>;
  scope: 'global' | 'restricted' | 'client' | 'vendor';
}

export default function ManageLeadsPage() {
  const authQuery = useAuthUser();
  const user = authQuery.data?.user;

  const [campaignId, setCampaignId] = useState('');
  const [clientCode, setClientCode] = useState('');
  const [qaStatus, setQaStatus] = useState('');
  const [deliveryStatus, setDeliveryStatus] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState('created_at');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(1);

  const queryParams = new URLSearchParams();
  if (campaignId) queryParams.set('campaign_id', campaignId);
  if (clientCode.trim()) queryParams.set('client_code', clientCode.trim());
  if (qaStatus) queryParams.set('qa_status', qaStatus);
  if (deliveryStatus) queryParams.set('client_delivery_status', deliveryStatus);
  if (dateFrom) queryParams.set('date_from', dateFrom);
  if (dateTo) queryParams.set('date_to', dateTo);
  if (search.trim()) queryParams.set('search', search.trim());
  queryParams.set('sort_by', sortBy);
  queryParams.set('sort_dir', sortDir);
  queryParams.set('page', String(page));
  queryParams.set('per_page', '25');

  const leadsQuery = useQuery({
    queryKey: ['leads', 'manage', queryParams.toString()],
    queryFn: () => apiFetch<ManageLeadsResponse>(`/leads/manage?${queryParams.toString()}`),
    enabled: Boolean(user),
  });

  if (authQuery.isLoading || !user) {
    return (
      <div className="p-6">
        <LoadingState label="Loading Manage Leads..." />
      </div>
    );
  }

  const data = leadsQuery.data;

  return (
    <AppShell user={user}>
      <div className="space-y-5">
        <PageHeader
          title="Manage Leads"
          subtitle={
            data
              ? `${data.total.toLocaleString()} authorized lead(s) · Scope: ${data.scope}`
              : 'Global lead inventory with role-based scoping, filters, and export.'
          }
          actions={
            <div className="flex flex-wrap gap-2">
              <Link href="/leads/export">
                <Button variant="outline" size="sm">
                  <Download className="mr-1.5 h-3.5 w-3.5" />
                  Export CSV
                </Button>
              </Link>
            </div>
          }
        />

        <Card>
          <CardContent className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4">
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
              <option value="">All Campaigns</option>
              {(data?.campaigns || []).map((c) => (
                <option key={c.id} value={String(c.id)}>
                  {c.name} {c.code ? `(${c.code})` : ''}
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
              <option value="">All QA Statuses</option>
              <option value="Pending">Pending</option>
              <option value="Qualified">Qualified</option>
              <option value="Disqualified">Disqualified</option>
              <option value="Rework Needed">Rework Needed</option>
              <option value="Duplicate/Supp">Duplicate/Supp</option>
            </Select>

            <Select
              value={deliveryStatus}
              onChange={(e) => {
                setDeliveryStatus(e.target.value);
                setPage(1);
              }}
            >
              <option value="">All Delivery Statuses</option>
              <option value="Pending">Pending</option>
              <option value="Delivered">Delivered</option>
              <option value="Accepted">Accepted</option>
              <option value="Rejected">Rejected</option>
            </Select>

            <Input
              value={clientCode}
              onChange={(e) => {
                setClientCode(e.target.value);
                setPage(1);
              }}
              placeholder="Client Code (e.g. TG-1010)"
            />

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

            <Select
              value={`${sortBy}:${sortDir}`}
              onChange={(e) => {
                const [col, dir] = e.target.value.split(':');
                setSortBy(col);
                setSortDir(dir === 'asc' ? 'asc' : 'desc');
                setPage(1);
              }}
            >
              <option value="created_at:desc">Newest First</option>
              <option value="created_at:asc">Oldest First</option>
              <option value="company_name:asc">Company (A–Z)</option>
              <option value="qa_status:asc">QA Status</option>
            </Select>
          </CardContent>
        </Card>

        {leadsQuery.isLoading ? (
          <LoadingState label="Loading leads..." />
        ) : leadsQuery.isError ? (
          <ErrorState
            message={(leadsQuery.error as Error)?.message || 'Failed to load Manage Leads'}
          />
        ) : !data?.items.length ? (
          <EmptyState title="No leads found" description="Try adjusting your search or filter criteria." />
        ) : (
          <Card>
            <CardContent className="overflow-x-auto p-0">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[var(--ft-border-color)] bg-[var(--ft-surface-solid)] text-[var(--ft-text-muted)]">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Lead ID</th>
                    <th className="px-4 py-3 font-semibold">Contact & Company</th>
                    <th className="px-4 py-3 font-semibold">Campaign</th>
                    <th className="px-4 py-3 font-semibold">Agent</th>
                    <th className="px-4 py-3 font-semibold">QA Status</th>
                    <th className="px-4 py-3 font-semibold">Delivery</th>
                    <th className="px-4 py-3 text-right font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {data.items.map((row) => (
                    <tr
                      key={row.id}
                      className="border-b border-[var(--ft-border-color)]/60 transition-colors hover:bg-[var(--ft-primary-soft)]/40"
                    >
                      <td className="px-4 py-2.5 font-mono font-semibold text-[var(--ft-accent)]">
                        {row.lead_id}
                      </td>
                      <td className="px-4 py-2.5">
                        <div className="font-semibold text-[var(--ft-text)]">
                          {`${row.first_name || ''} ${row.last_name || ''}`.trim() || '—'}
                        </div>
                        <div className="text-[11px] text-[var(--ft-text-muted)]">
                          {row.email || '—'} · {row.company_name || '—'}
                        </div>
                      </td>
                      <td className="px-4 py-2.5">
                        <div className="font-medium text-[var(--ft-text)]">
                          {row.campaign_name || '—'}
                        </div>
                        {row.client_code ? (
                          <div className="font-mono text-[10px] text-[var(--ft-text-muted)]">
                            {row.client_code}
                          </div>
                        ) : null}
                      </td>
                      <td className="px-4 py-2.5 text-[var(--ft-text-muted)]">
                        {row.agent_name || '—'}
                      </td>
                      <td className="px-4 py-2.5">
                        <Badge
                          variant={
                            row.qa_status === 'Qualified'
                              ? 'success'
                              : row.qa_status === 'Disqualified'
                                ? 'danger'
                                : 'warning'
                          }
                        >
                          {row.qa_status}
                        </Badge>
                      </td>
                      <td className="px-4 py-2.5">
                        <Badge variant="default">{row.client_delivery_status || 'Pending'}</Badge>
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <Link href={`/leads/${row.id}`}>
                          <Button variant="outline" size="sm">
                            <Eye className="mr-1 h-3 w-3" />
                            View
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
