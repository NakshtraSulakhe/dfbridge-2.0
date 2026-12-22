'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Eye, Pencil, Plus, Search } from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  CardContent,
  Input,
  Modal,
  PageHeader,
  Textarea,
} from '@dfbridge/ui';
import { AppShell } from '@/components/app-shell';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui-states';
import { useAuthUser } from '@/hooks/use-auth-user';
import { apiFetch } from '@/lib/api-client';

interface ClientRow {
  id: number;
  clientCode: string;
  name: string;
  website: string | null;
  industry: string | null;
  country: string | null;
  tags: string | null;
  notes: string | null;
  contactsCount: number;
  ownerId: number | null;
  ownerName: string | null;
  ownerRole: string | null;
  ownerJobTitle: string | null;
  managerName: string | null;
  managerRole: string | null;
  managerJobTitle: string | null;
  assignedAt: string | null;
  assignedByName: string | null;
  campaignsTotal: number;
  campaignsLive: number;
}

export default function ClientsDirectoryPage() {
  const auth = useAuthUser();
  const qc = useQueryClient();
  const user = auth.data?.user;

  const [qInput, setQInput] = useState('');
  const [q, setQ] = useState('');

  // Add / Edit Client Modal
  const [editOpen, setEditOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [dupWarning, setDupWarning] = useState<Array<{ id: number; clientCode: string; name: string }>>([]);
  const [form, setForm] = useState({
    clientCode: '',
    name: '',
    website: '',
    industry: '',
    country: '',
    tags: '',
    notes: '',
  });

  // Client Info Quick Preview Modal (#clientInfoModal)
  const [previewId, setPreviewId] = useState<number | null>(null);

  const listQuery = useQuery({
    queryKey: ['clients', 'list', q],
    queryFn: () =>
      apiFetch<{ items: ClientRow[]; total: number }>(
        `/clients${q ? `?q=${encodeURIComponent(q)}` : ''}`,
      ),
    enabled: !!user,
  });

  const previewQuery = useQuery({
    queryKey: ['clients', 'detail', previewId],
    queryFn: () =>
      apiFetch<{
        client: Record<string, unknown>;
        contacts: Array<Record<string, unknown>>;
        users: Array<Record<string, unknown>>;
        campaigns: Array<Record<string, unknown>>;
      }>(`/clients/${previewId}`),
    enabled: !!user && previewId !== null && previewId > 0,
  });

  const saveMut = useMutation({
    mutationFn: () =>
      apiFetch<{ id: number; clientCode: string }>(
        editingId ? `/clients/${editingId}` : '/clients',
        {
          method: editingId ? 'PATCH' : 'POST',
          body: JSON.stringify(form),
        },
      ),
    onSuccess: () => {
      setEditOpen(false);
      setFormError(null);
      setDupWarning([]);
      qc.invalidateQueries({ queryKey: ['clients'] });
    },
    onError: (e: Error) => setFormError(e.message),
  });

  const dupCheckMut = useMutation({
    mutationFn: () =>
      apiFetch<Array<{ id: number; clientCode: string; name: string }>>('/clients/check-duplicate', {
        method: 'POST',
        body: JSON.stringify({ name: form.name, website: form.website, excludeId: editingId || 0 }),
      }),
    onSuccess: (res) => setDupWarning(res),
  });

  if (auth.isLoading) return <LoadingState label="Loading clients..." />;
  if (!user) return null;

  const canManage =
    user.permissions.includes('*') ||
    ['admin', 'director', 'manager_director', 'sales_director', 'sales_manager'].includes(user.role);

  const openCreateModal = () => {
    setEditingId(null);
    setFormError(null);
    setDupWarning([]);
    setForm({ clientCode: '', name: '', website: '', industry: '', country: '', tags: '', notes: '' });
    setEditOpen(true);
  };

  const openEditModal = (c: ClientRow) => {
    setEditingId(c.id);
    setFormError(null);
    setDupWarning([]);
    setForm({
      clientCode: c.clientCode || '',
      name: c.name || '',
      website: c.website || '',
      industry: c.industry || '',
      country: c.country || '',
      tags: c.tags || '',
      notes: c.notes || '',
    });
    setEditOpen(true);
  };

  return (
    <AppShell user={user}>
      <div className="min-w-0 w-full max-w-full space-y-5">
        <PageHeader
          title="Clients"
          subtitle={`${listQuery.data?.total ?? 0} clients in directory`}
          actions={
            canManage ? (
              <Button variant="primary" size="sm" onClick={openCreateModal}>
                <Plus className="h-3.5 w-3.5" />
                Add Client
              </Button>
            ) : undefined
          }
        />

        {/* Legacy Search Toolbar */}
        <Card>
          <CardContent>
            <form
              className="flex flex-col gap-3 sm:flex-row sm:items-end"
              onSubmit={(e) => {
                e.preventDefault();
                setQ(qInput);
              }}
            >
              <div className="flex-1 min-w-0">
                <Input
                  label="Search"
                  type="search"
                  value={qInput}
                  onChange={(e) => setQInput(e.target.value)}
                  placeholder="Client code, name, website, industry"
                  leftIcon={<Search className="h-3.5 w-3.5" />}
                />
              </div>
              <div className="flex gap-2">
                <Button type="submit" variant="outline" size="sm">
                  <Search className="h-3.5 w-3.5" />
                  Search
                </Button>
                {q && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setQInput('');
                      setQ('');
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
          <LoadingState label="Loading clients directory..." />
        ) : listQuery.isError ? (
          <ErrorState message="Failed to load clients." onRetry={() => listQuery.refetch()} />
        ) : !listQuery.data?.items.length ? (
          <EmptyState title="No clients found." description="Try adjusting your search or add a new client." />
        ) : (
          <div className="ft-table-wrap">
            <div className="overflow-x-auto">
              <table>
                <thead>
                  <tr>
                    <th>Client</th>
                    <th>Owner</th>
                    <th>Manager</th>
                    <th className="text-right">Campaigns</th>
                    <th className="text-right">Live</th>
                    <th>Assigned</th>
                    <th className="text-right">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {listQuery.data.items.map((c) => (
                    <tr key={c.id}>
                      <td>
                        <Link
                          href={`/clients/${c.id}`}
                          className="font-semibold text-[var(--ft-accent)] hover:underline"
                        >
                          {c.name}
                        </Link>
                        <div className="text-[11px] text-[var(--ft-text-muted)]">
                          {c.clientCode}
                          {c.industry ? ` · ${c.industry}` : ''}
                          {c.contactsCount > 0 ? ` · ${c.contactsCount} contacts` : ''}
                        </div>
                      </td>
                      <td className="text-xs">{c.ownerName || '—'}</td>
                      <td className="text-xs">{c.managerName || '—'}</td>
                      <td className="text-right font-mono text-xs">{c.campaignsTotal}</td>
                      <td className="text-right font-mono text-xs">{c.campaignsLive}</td>
                      <td className="text-xs text-[var(--ft-text-muted)]">
                        {c.assignedAt ? (
                          <div>
                            <div>{new Date(c.assignedAt).toLocaleString()}</div>
                            {c.assignedByName && <div>by {c.assignedByName}</div>}
                          </div>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className="text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <Button
                            variant="outline"
                            size="sm"
                            title="Open"
                            onClick={() => setPreviewId(c.id)}
                          >
                            <Eye className="h-3.5 w-3.5" />
                            <span className="hidden sm:inline">Open</span>
                          </Button>
                          {canManage && (
                            <Button
                              variant="ghost"
                              size="sm"
                              title="Edit"
                              onClick={() => openEditModal(c)}
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Add / Edit Client Modal */}
        <Modal
          open={editOpen}
          onClose={() => setEditOpen(false)}
          title={editingId ? 'Edit Client' : 'Add Client'}
        >
          <form
            className="space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              saveMut.mutate();
            }}
          >
            {formError && (
              <div
                style={{ borderRadius: 'var(--ft-radius-sm)' }}
                className="border border-[var(--ft-danger)]/40 bg-[var(--ft-danger-soft)] px-3 py-2 text-xs text-[var(--ft-danger)]"
              >
                {formError}
              </div>
            )}

            {dupWarning.length > 0 && (
              <div
                style={{ borderRadius: 'var(--ft-radius-sm)' }}
                className="border border-[var(--ft-warning)]/40 bg-[var(--ft-warning-soft)] px-3 py-2 text-xs text-[var(--ft-warning)]"
              >
                Possible duplicates:{' '}
                {dupWarning.map((d) => `${d.name} (${d.clientCode})`).join(', ')}
              </div>
            )}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <Input
                label="Client Code"
                required
                value={form.clientCode}
                onChange={(e) => setForm({ ...form, clientCode: e.target.value })}
                placeholder="DFB-ACM-0001"
              />
              <div className="sm:col-span-2">
                <Input
                  label="Client Name"
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <Input
                label="Website"
                value={form.website}
                onChange={(e) => setForm({ ...form, website: e.target.value })}
                placeholder="https://"
              />
              <Input
                label="Industry"
                value={form.industry}
                onChange={(e) => setForm({ ...form, industry: e.target.value })}
              />
              <Input
                label="Country"
                value={form.country}
                onChange={(e) => setForm({ ...form, country: e.target.value })}
              />
            </div>

            <Input
              label="Tags"
              value={form.tags}
              onChange={(e) => setForm({ ...form, tags: e.target.value })}
              placeholder="Comma-separated tags"
            />

            <Textarea
              label="Notes"
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
            />

            <div className="flex flex-wrap justify-between gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                loading={dupCheckMut.isPending}
                onClick={() => dupCheckMut.mutate()}
              >
                Check Duplicate
              </Button>
              <div className="flex gap-2">
                <Button type="button" variant="ghost" size="sm" onClick={() => setEditOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" variant="primary" size="sm" loading={saveMut.isPending}>
                  Save
                </Button>
              </div>
            </div>
          </form>
        </Modal>

        {/* Client Info Quick Preview Modal (#clientInfoModal parity) */}
        <Modal
          open={previewId !== null}
          onClose={() => setPreviewId(null)}
          title={String(previewQuery.data?.client?.name || 'Client Information')}
        >
          {previewQuery.isLoading ? (
            <LoadingState label="Loading client details..." />
          ) : previewQuery.data?.client ? (
            <div className="space-y-4 text-xs">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <div className="text-[var(--ft-text-muted)]">Client Code</div>
                  <div className="font-mono font-semibold">
                    {String(previewQuery.data.client.clientCode || '—')}
                  </div>
                </div>
                <div>
                  <div className="text-[var(--ft-text-muted)]">Website</div>
                  <div>{String(previewQuery.data.client.website || '—')}</div>
                </div>
                <div>
                  <div className="text-[var(--ft-text-muted)]">Industry</div>
                  <div>{String(previewQuery.data.client.industry || '—')}</div>
                </div>
                <div>
                  <div className="text-[var(--ft-text-muted)]">HQ Location</div>
                  <div>{String(previewQuery.data.client.country || '—')}</div>
                </div>
                <div>
                  <div className="text-[var(--ft-text-muted)]">Assigned SDR / Owner</div>
                  <div className="font-semibold">
                    {String(previewQuery.data.client.ownerName || '—')}
                  </div>
                </div>
                <div>
                  <div className="text-[var(--ft-text-muted)]">Assigned Manager</div>
                  <div className="font-semibold">
                    {String(previewQuery.data.client.managerName || '—')}
                  </div>
                </div>
              </div>

              {Boolean(previewQuery.data.client.tags) && (
                <div className="flex flex-wrap gap-1.5">
                  {String(previewQuery.data.client.tags)
                    .split(',')
                    .map((t) => t.trim())
                    .filter(Boolean)
                    .map((t) => (
                      <Badge key={t} variant="accent">
                        {t}
                      </Badge>
                    ))}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--ft-border-color)] pt-3">
                <div className="text-[var(--ft-text-muted)]">
                  Contacts: {previewQuery.data.contacts.length} · Portal Users:{' '}
                  {previewQuery.data.users.length} · Campaigns:{' '}
                  {previewQuery.data.campaigns.length}
                </div>
                <Link href={`/clients/${previewId}`}>
                  <Button variant="primary" size="sm">
                    View Full Profile
                  </Button>
                </Link>
              </div>
            </div>
          ) : null}
        </Modal>
      </div>
    </AppShell>
  );
}
