'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CopyCheck, Plus, Search, Trash2 } from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  CardContent,
  Input,
  Modal,
  PageHeader,
  Select,
  StatusBadge,
} from '@dfbridge/ui';
import { AppShell } from '@/components/app-shell';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui-states';
import { useAuthUser } from '@/hooks/use-auth-user';
import { apiFetch } from '@/lib/api-client';

const STATUSES = [
  'All',
  'New',
  'Contacted',
  'Follow-up Required',
  'Meeting Scheduled',
  'Proposal Sent',
  'Negotiation',
  'Closed Won',
  'Closed Lost',
];
const PRIORITIES = ['All', 'Low', 'Normal', 'High', 'Urgent'];
const DUE_FILTERS = ['All', 'Overdue', 'Due Today', 'Due 7 Days', 'No Follow-up'];

export default function SalesProspectsPage() {
  const auth = useAuthUser();
  const qc = useQueryClient();
  const user = auth.data?.user;

  const [q, setQ] = useState('');
  const [status, setStatus] = useState('All');
  const [priority, setPriority] = useState('All');
  const [due, setDue] = useState('All');
  const [page, setPage] = useState(1);

  const [dupOpen, setDupOpen] = useState(false);
  const [dupForm, setDupForm] = useState({ companyName: '', website: '', contactEmail: '', linkedinUrl: '' });
  const [dupResults, setDupResults] = useState<Array<Record<string, unknown>> | null>(null);

  const listQuery = useQuery({
    queryKey: ['sales', 'prospects', { q, status, priority, due, page }],
    queryFn: () => {
      const sp = new URLSearchParams({
        page: String(page),
        perPage: '25',
        status,
        priority,
        due,
      });
      if (q.trim()) sp.set('q', q.trim());
      return apiFetch<{
        items: Array<Record<string, unknown>>;
        meta: { page: number; perPage: number; total: number; totalPages: number };
      }>(`/sales/prospects?${sp.toString()}`);
    },
    enabled: !!user,
  });

  const deleteMut = useMutation({
    mutationFn: (id: number) => apiFetch(`/sales/prospects/${id}`, { method: 'DELETE' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['sales', 'prospects'] }),
  });

  const checkDupMut = useMutation({
    mutationFn: () =>
      apiFetch<Array<Record<string, unknown>>>('/sales/prospects/check-duplicate', {
        method: 'POST',
        body: JSON.stringify(dupForm),
      }),
    onSuccess: (res) => setDupResults(res),
  });

  if (auth.isLoading) return <LoadingState label="Loading prospects..." />;
  if (!user) return null;

  return (
    <AppShell user={user}>
      <div className="min-w-0 w-full max-w-full space-y-5">
        <PageHeader
          title="Sales Prospects"
          subtitle={`${listQuery.data?.meta.total ?? 0} prospects in your sales scope`}
          actions={
            <>
              <Button variant="outline" size="sm" onClick={() => setDupOpen(true)}>
                <CopyCheck className="h-3.5 w-3.5" />
                Check Duplicate
              </Button>
              <Link href="/sales/prospects/new">
                <Button variant="primary" size="sm">
                  <Plus className="h-3.5 w-3.5" />
                  New Prospect
                </Button>
              </Link>
            </>
          }
        />

        {/* Legacy 4-Control Filter Toolbar */}
        <Card className="overflow-hidden">
          <CardContent className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4 [&>*]:min-w-0">
            <Input
              className="w-full min-w-0"
              label="Search"
              type="search"
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setPage(1);
              }}
              placeholder="Search company, website, contact, email, LinkedIn"
              leftIcon={<Search className="h-3.5 w-3.5" />}
            />
            <Select
              className="w-full min-w-0"
              label="Status"
              value={status}
              onChange={(e) => {
                setStatus(e.target.value);
                setPage(1);
              }}
              options={STATUSES.map((s) => ({ value: s, label: s }))}
            />
            <Select
              className="w-full min-w-0"
              label="Priority"
              value={priority}
              onChange={(e) => {
                setPriority(e.target.value);
                setPage(1);
              }}
              options={PRIORITIES.map((p) => ({ value: p, label: p }))}
            />
            <Select
              className="w-full min-w-0"
              label="Follow-up"
              value={due}
              onChange={(e) => {
                setDue(e.target.value);
                setPage(1);
              }}
              options={DUE_FILTERS.map((d) => ({ value: d, label: d }))}
            />
          </CardContent>
        </Card>

        {listQuery.isLoading ? (
          <LoadingState label="Loading prospects..." />
        ) : listQuery.isError ? (
          <ErrorState message="Failed to load prospects." onRetry={() => listQuery.refetch()} />
        ) : !listQuery.data?.items.length ? (
          <EmptyState title="No prospects found." description="Try adjusting your search or pipeline filters." />
        ) : (
          <div className="ft-table-wrap w-full max-w-full min-w-0">
            <div className="overflow-x-auto">
              <table>
                <thead>
                  <tr>
                    <th>Company</th>
                    <th>Status</th>
                    <th>Priority</th>
                    <th>Owner</th>
                    <th>Manager / Director</th>
                    <th>Next Follow-up</th>
                    <th>Last Touch</th>
                    <th>Last Note</th>
                    <th>Updated</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {listQuery.data.items.map((row) => (
                    <tr key={String(row.id)}>
                      <td>
                        <Link
                          href={`/sales/prospects/${row.id}`}
                          className="font-semibold text-[var(--ft-accent)] hover:underline"
                        >
                          {String(row.companyName)}
                        </Link>
                        {Boolean(row.website) && (
                          <div className="text-[11px] text-[var(--ft-text-muted)]">
                            {String(row.website)}
                          </div>
                        )}
                      </td>
                      <td>
                        <StatusBadge status={String(row.status)} />
                      </td>
                      <td>
                        <Badge
                          variant={
                            row.priority === 'Urgent'
                              ? 'danger'
                              : row.priority === 'High'
                                ? 'warning'
                                : 'default'
                          }
                        >
                          {String(row.priority)}
                        </Badge>
                      </td>
                      <td>{String(row.ownerName || '—')}</td>
                      <td>{String(row.managerName || '—')}</td>
                      <td className="font-mono text-[11px]">
                        {row.nextFollowUpAt ? String(row.nextFollowUpAt).slice(0, 16) : '—'}
                      </td>
                      <td className="font-mono text-[11px] text-[var(--ft-text-muted)]">
                        {row.lastActivityAt ? String(row.lastActivityAt).slice(0, 16) : '—'}
                      </td>
                      <td className="max-w-48 truncate text-xs text-[var(--ft-text-muted)]">
                        {String(row.lastComment || '—')}
                      </td>
                      <td className="font-mono text-[11px] text-[var(--ft-text-muted)]">
                        {row.updatedAt ? String(row.updatedAt).slice(0, 16) : '—'}
                      </td>
                      <td className="whitespace-nowrap space-x-2">
                        <Link href={`/sales/prospects/${row.id}`}>
                          <Button variant="outline" size="sm">
                            View
                          </Button>
                        </Link>
                        {!row.clientId && (
                          <Button
                            variant="ghost"
                            size="icon"
                            title="Delete prospect"
                            onClick={() => deleteMut.mutate(Number(row.id))}
                          >
                            <Trash2 className="h-3.5 w-3.5 text-[var(--ft-danger)]" />
                          </Button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--ft-border-color)] px-4 py-3 text-xs text-[var(--ft-text-muted)]">
              <span>
                Page {listQuery.data.meta.page} of {listQuery.data.meta.totalPages} (
                {listQuery.data.meta.total} total)
              </span>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => p - 1)}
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
          </div>
        )}

        <Modal
          open={dupOpen}
          onClose={() => setDupOpen(false)}
          title="Check Duplicate Prospects"
          description="Matches against company name, website domain, contact email, or LinkedIn URL."
        >
          <div className="space-y-3">
            <Input
              label="Company Name"
              value={dupForm.companyName}
              onChange={(e) => setDupForm({ ...dupForm, companyName: e.target.value })}
            />
            <Input
              label="Website / Domain"
              value={dupForm.website}
              onChange={(e) => setDupForm({ ...dupForm, website: e.target.value })}
            />
            <Input
              label="Contact Email"
              value={dupForm.contactEmail}
              onChange={(e) => setDupForm({ ...dupForm, contactEmail: e.target.value })}
            />
            <Input
              label="LinkedIn URL"
              value={dupForm.linkedinUrl}
              onChange={(e) => setDupForm({ ...dupForm, linkedinUrl: e.target.value })}
            />
            <Button
              type="button"
              size="sm"
              loading={checkDupMut.isPending}
              onClick={() => checkDupMut.mutate()}
            >
              Check
            </Button>

            {dupResults !== null && (
              <div className="pt-2 text-xs">
                {dupResults.length === 0 ? (
                  <p className="text-[var(--ft-success)] font-semibold">No duplicates found.</p>
                ) : (
                  <div className="space-y-1.5">
                    {dupResults.map((d) => (
                      <div
                        key={String(d.id)}
                        className="flex items-center justify-between rounded-lg border border-[var(--ft-border-color)] p-2"
                      >
                        <Link
                          href={`/sales/prospects/${d.id}`}
                          className="font-semibold text-[var(--ft-accent)] hover:underline"
                        >
                          {String(d.companyName)}
                        </Link>
                        <span className="text-[var(--ft-text-muted)]">{String(d.ownerName || '')}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </Modal>
      </div>
    </AppShell>
  );
}
