'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Search } from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  CardContent,
  DatePicker,
  Input,
  PageHeader,
  Select,
  StatusBadge,
  Tabs,
} from '@dfbridge/ui';
import { AppShell } from '@/components/app-shell';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui-states';
import { useAuthUser } from '@/hooks/use-auth-user';
import { apiFetch } from '@/lib/api-client';

const STATUSES = ['Draft', 'Active', 'Live', 'Pause', 'Complete'];

export default function CampaignsListPage() {
  const auth = useAuthUser();
  const qc = useQueryClient();
  const user = auth.data?.user;

  const [status, setStatus] = useState('All');
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [page, setPage] = useState(1);
  const [statusErr, setStatusErr] = useState<string | null>(null);

  const listQuery = useQuery({
    queryKey: ['campaigns', 'list', { status, search, dateFrom, dateTo, page }],
    queryFn: () => {
      const sp = new URLSearchParams({
        status,
        page: String(page),
        perPage: '25',
      });
      if (search.trim()) sp.set('search', search.trim());
      if (dateFrom) sp.set('dateFrom', dateFrom);
      if (dateTo) sp.set('dateTo', dateTo);
      return apiFetch<{
        items: Array<Record<string, unknown>>;
        tabCounts: Record<string, number>;
        canViewFinancials: boolean;
        canManageCampaigns: boolean;
        meta: { page: number; perPage: number; total: number; totalPages: number };
      }>(`/campaigns?${sp.toString()}`);
    },
    enabled: !!user,
  });

  const statusMut = useMutation({
    mutationFn: ({ id, nextStatus }: { id: number; nextStatus: string }) =>
      apiFetch(`/campaigns/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus }),
      }),
    onSuccess: () => {
      setStatusErr(null);
      qc.invalidateQueries({ queryKey: ['campaigns'] });
    },
    onError: (e: Error) => setStatusErr(e.message),
  });

  if (auth.isLoading) return <LoadingState label="Loading campaigns..." />;
  if (!user) return null;

  const tc = listQuery.data?.tabCounts || { All: 0, Draft: 0, Active: 0, Live: 0, Pause: 0, Complete: 0 };
  const canManage = !!listQuery.data?.canManageCampaigns;
  const canFin = !!listQuery.data?.canViewFinancials;

  return (
    <AppShell user={user}>
      <div className="min-w-0 w-full max-w-full space-y-5">
        <PageHeader
          title="All Campaigns"
          subtitle={`${listQuery.data?.meta.total ?? 0} campaigns`}
          actions={
            canManage ? (
              <Link href="/campaigns/create">
                <Button variant="primary" size="sm">
                  <Plus className="h-3.5 w-3.5" />
                  Create Campaign
                </Button>
              </Link>
            ) : undefined
          }
        />

        {statusErr && (
          <div
            style={{ borderRadius: 'var(--ft-radius-sm)' }}
            className="border border-[var(--ft-danger)]/40 bg-[var(--ft-danger-soft)] px-4 py-2 text-xs font-semibold text-[var(--ft-danger)]"
          >
            {statusErr}
          </div>
        )}

        <Tabs
          value={status}
          onChange={(v) => {
            setStatus(v);
            setPage(1);
          }}
          items={[
            { id: 'All', label: `All (${tc.All ?? 0})` },
            { id: 'Draft', label: `Draft (${tc.Draft ?? 0})` },
            { id: 'Active', label: `Active (${tc.Active ?? 0})` },
            { id: 'Live', label: `Live (${tc.Live ?? 0})` },
            { id: 'Pause', label: `Pause (${tc.Pause ?? 0})` },
            { id: 'Complete', label: `Complete (${tc.Complete ?? 0})` },
          ]}
        />

        <Card>
          <CardContent>
            <form
              className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4 lg:items-end"
              onSubmit={(e) => {
                e.preventDefault();
                setSearch(searchInput);
                setPage(1);
              }}
            >
              <Input
                label="Search"
                type="search"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Campaign name, code, client"
                leftIcon={<Search className="h-3.5 w-3.5" />}
              />
              <DatePicker
                label="Start Date From"
                value={dateFrom}
                clearable={false}
                onChange={(v) => {
                  setDateFrom(v);
                  setPage(1);
                }}
              />
              <DatePicker
                label="End Date To"
                value={dateTo}
                clearable={false}
                onChange={(v) => {
                  setDateTo(v);
                  setPage(1);
                }}
              />
              <div className="flex gap-2">
                <Button type="submit" variant="outline" size="sm">
                  <Search className="h-3.5 w-3.5" />
                  Filter
                </Button>
                {(search || dateFrom || dateTo) && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setSearchInput('');
                      setSearch('');
                      setDateFrom('');
                      setDateTo('');
                      setPage(1);
                    }}
                  >
                    Clear
                  </Button>
                )}
              </div>
            </form>
          </CardContent>
        </Card>

        {listQuery.isLoading ? (
          <LoadingState label="Loading campaigns..." />
        ) : listQuery.isError ? (
          <ErrorState message="Failed to load campaigns." onRetry={() => listQuery.refetch()} />
        ) : !listQuery.data?.items.length ? (
          <EmptyState title="No campaigns found" description="Try adjusting your filters or create a new campaign." />
        ) : (
          <div className="ft-table-wrap">
            <div className="overflow-x-auto">
              <table>
                <thead>
                  <tr>
                    <th>Campaign</th>
                    <th>Client</th>
                    <th>Type</th>
                    <th>Status</th>
                    <th>Timeline</th>
                    <th className="text-right">Target</th>
                    {canFin && <th className="text-right">CPL</th>}
                    <th>Form</th>
                    <th className="text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {listQuery.data.items.map((c) => (
                    <tr key={String(c.id)}>
                      <td>
                        <Link
                          href={`/campaigns/${c.id}`}
                          className="font-semibold text-[var(--ft-accent)] hover:underline"
                        >
                          {String(c.name)}
                        </Link>
                        <div className="font-mono text-[11px] text-[var(--ft-text-muted)]">
                          {String(c.code || '—')}
                        </div>
                      </td>
                      <td className="text-xs">
                        <div className="font-semibold">{String(c.clientCode || '—')}</div>
                        {canFin && Boolean(c.clientName) && (
                          <div className="text-[11px] text-[var(--ft-text-muted)]">
                            {String(c.clientName)}
                          </div>
                        )}
                      </td>
                      <td className="text-xs">
                        <Badge variant="default">{String(c.campaignType || '—')}</Badge>
                      </td>
                      <td>
                        {canManage ? (
                          <Select
                            value={String(c.status || 'Draft')}
                            onChange={(e) =>
                              statusMut.mutate({ id: Number(c.id), nextStatus: e.target.value })
                            }
                            options={STATUSES.map((s) => ({ value: s, label: s }))}
                          />
                        ) : (
                          <StatusBadge status={String(c.status || 'Draft')} />
                        )}
                      </td>
                      <td className="text-xs text-[var(--ft-text-muted)]">
                        {c.startDate ? String(c.startDate).slice(0, 10) : '—'} →{' '}
                        {c.endDate ? String(c.endDate).slice(0, 10) : '—'}
                      </td>
                      <td className="text-right font-mono text-xs">
                        {c.totalLeads !== null && c.totalLeads !== undefined ? String(c.totalLeads) : '—'}
                      </td>
                      {canFin && (
                        <td className="text-right font-mono text-xs">
                          {c.cpl !== null && c.cpl !== undefined
                            ? `${String(c.cplCurrency || 'USD')} ${String(c.cpl)}`
                            : '—'}
                        </td>
                      )}
                      <td className="text-xs">
                        {c.assignedFormId ? (
                          <Badge variant="accent">{String(c.assignedFormName || `#${c.assignedFormId}`)}</Badge>
                        ) : (
                          <Badge variant="warning">Unassigned</Badge>
                        )}
                      </td>
                      <td className="text-right">
                        <Link href={`/campaigns/${c.id}`}>
                          <Button variant="outline" size="sm">
                            Open
                          </Button>
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {listQuery.data && listQuery.data.meta.totalPages > 1 && (
          <div className="flex items-center justify-between text-xs text-[var(--ft-text-muted)]">
            <span>
              Page {listQuery.data.meta.page} of {listQuery.data.meta.totalPages}
            </span>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                Previous
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={page >= listQuery.data.meta.totalPages}
                onClick={() => setPage((p) => p + 1)}
              >
                Next
              </Button>
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}
