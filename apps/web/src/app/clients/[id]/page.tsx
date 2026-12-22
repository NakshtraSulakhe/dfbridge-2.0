'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Plus } from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Checkbox,
  Input,
  Modal,
  PageHeader,
  Select,
  Tabs,
  Textarea,
} from '@dfbridge/ui';
import { AppShell } from '@/components/app-shell';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui-states';
import { useAuthUser } from '@/hooks/use-auth-user';
import { apiFetch } from '@/lib/api-client';

export default function ClientDetailPage() {
  const params = useParams<{ id: string }>();
  const clientId = Number(params?.id || 0);
  const auth = useAuthUser();
  const qc = useQueryClient();
  const user = auth.data?.user;

  const [tab, setTab] = useState('overview');
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  // Contact form
  const [contactOpen, setContactOpen] = useState(false);
  const [contactForm, setContactForm] = useState({ name: '', email: '', phone: '', title: '' });

  // Client User form
  const [userOpen, setUserOpen] = useState(false);
  const [userForm, setUserForm] = useState({
    username: '',
    fullName: '',
    email: '',
    role: 'client_sdr',
    password: '',
    isActive: true,
  });

  // Ownership form
  const [ownerId, setOwnerId] = useState('');
  const [managerId, setManagerId] = useState('');

  // Billing form
  const [billing, setBilling] = useState({
    billingName: '',
    billingEmail: '',
    billingPhone: '',
    billingAddress: '',
    taxId: '',
    bankName: '',
    bankAccountName: '',
    bankAccountNumber: '',
    bankIfscSwift: '',
    bankIban: '',
    notes: '',
  });

  const detailQuery = useQuery({
    queryKey: ['clients', 'detail', clientId],
    queryFn: () =>
      apiFetch<{
        client: Record<string, unknown>;
        contacts: Array<Record<string, unknown>>;
        billing: Record<string, unknown> | null;
        users: Array<Record<string, unknown>>;
        campaigns: Array<Record<string, unknown>>;
      }>(`/clients/${clientId}`),
    enabled: !!user && clientId > 0,
  });

  const canManage =
    !!user &&
    (user.permissions.includes('*') ||
      ['admin', 'director', 'manager_director', 'sales_director', 'sales_manager'].includes(user.role));

  const candidatesQuery = useQuery({
    queryKey: ['clients', 'ownership-candidates'],
    queryFn: () =>
      apiFetch<Array<{ id: number; fullName: string; role: string }>>('/clients/ownership-candidates'),
    enabled: !!user && canManage,
  });

  const leadsQuery = useQuery({
    queryKey: ['clients', 'leads', clientId],
    queryFn: () => apiFetch<{ items: Array<Record<string, unknown>> }>(`/clients/${clientId}/leads`),
    enabled: !!user && clientId > 0 && tab === 'campaigns',
  });

  useEffect(() => {
    const c = detailQuery.data?.client;
    if (c) {
      setOwnerId(c.ownerId ? String(c.ownerId) : '');
      setManagerId(c.managerId ? String(c.managerId) : '');
    }
    const b = detailQuery.data?.billing;
    if (b) {
      setBilling({
        billingName: String(b.billingName || ''),
        billingEmail: String(b.billingEmail || ''),
        billingPhone: String(b.billingPhone || ''),
        billingAddress: String(b.billingAddress || ''),
        taxId: String(b.taxId || ''),
        bankName: String(b.bankName || ''),
        bankAccountName: String(b.bankAccountName || ''),
        bankAccountNumber: String(b.bankAccountNumber || ''),
        bankIfscSwift: String(b.bankIfscSwift || ''),
        bankIban: String(b.bankIban || ''),
        notes: String(b.notes || ''),
      });
    }
  }, [detailQuery.data]);

  const addContactMut = useMutation({
    mutationFn: () =>
      apiFetch(`/clients/${clientId}/contacts`, {
        method: 'POST',
        body: JSON.stringify(contactForm),
      }),
    onSuccess: () => {
      setContactOpen(false);
      setContactForm({ name: '', email: '', phone: '', title: '' });
      setMsg('Contact added.');
      setErr(null);
      qc.invalidateQueries({ queryKey: ['clients', 'detail', clientId] });
    },
    onError: (e: Error) => setErr(e.message),
  });

  const createUserMut = useMutation({
    mutationFn: () =>
      apiFetch(`/clients/${clientId}/users`, {
        method: 'POST',
        body: JSON.stringify(userForm),
      }),
    onSuccess: () => {
      setUserOpen(false);
      setUserForm({ username: '', fullName: '', email: '', role: 'client_sdr', password: '', isActive: true });
      setMsg('Client portal user created.');
      setErr(null);
      qc.invalidateQueries({ queryKey: ['clients', 'detail', clientId] });
    },
    onError: (e: Error) => setErr(e.message),
  });

  const toggleActiveMut = useMutation({
    mutationFn: ({ userId, isActive }: { userId: number; isActive: boolean }) =>
      apiFetch(`/clients/${clientId}/users/${userId}/active`, {
        method: 'PATCH',
        body: JSON.stringify({ isActive }),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['clients', 'detail', clientId] });
    },
    onError: (e: Error) => setErr(e.message),
  });

  const ownershipMut = useMutation({
    mutationFn: () =>
      apiFetch(`/clients/${clientId}/ownership`, {
        method: 'PUT',
        body: JSON.stringify({
          ownerId: Number(ownerId),
          managerId: managerId ? Number(managerId) : null,
        }),
      }),
    onSuccess: () => {
      setMsg('Client ownership updated.');
      setErr(null);
      qc.invalidateQueries({ queryKey: ['clients', 'detail', clientId] });
    },
    onError: (e: Error) => setErr(e.message),
  });

  const billingMut = useMutation({
    mutationFn: () =>
      apiFetch(`/clients/${clientId}/billing`, {
        method: 'PUT',
        body: JSON.stringify(billing),
      }),
    onSuccess: () => {
      setMsg('Billing profile saved.');
      setErr(null);
      qc.invalidateQueries({ queryKey: ['clients', 'detail', clientId] });
    },
    onError: (e: Error) => setErr(e.message),
  });

  if (auth.isLoading) return <LoadingState />;
  if (!user) return null;

  const c = detailQuery.data?.client;
  const contacts = detailQuery.data?.contacts || [];
  const portalUsers = detailQuery.data?.users || [];
  const campaigns = detailQuery.data?.campaigns || [];
  const canEditBilling = canManage || user.role === 'client_admin';

  return (
    <AppShell user={user}>
      <div className="min-w-0 w-full max-w-full space-y-5">
        <Link
          href="/clients"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--ft-text-muted)] hover:text-[var(--ft-accent)]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Clients
        </Link>

        {detailQuery.isLoading ? (
          <LoadingState label="Loading client..." />
        ) : detailQuery.isError || !c ? (
          <ErrorState message="Client not found or access denied." />
        ) : (
          <>
            <PageHeader
              title={String(c.name)}
              subtitle={`${String(c.clientCode)}${c.industry ? ` · ${String(c.industry)}` : ''}${c.country ? ` · ${String(c.country)}` : ''}`}
            />

            {msg && (
              <div
                style={{ borderRadius: 'var(--ft-radius-sm)' }}
                className="border border-[var(--ft-success)]/40 bg-[var(--ft-success-soft)] px-4 py-2 text-xs font-semibold text-[var(--ft-success)]"
              >
                {msg}
              </div>
            )}
            {err && (
              <div
                style={{ borderRadius: 'var(--ft-radius-sm)' }}
                className="border border-[var(--ft-danger)]/40 bg-[var(--ft-danger-soft)] px-4 py-2 text-xs font-semibold text-[var(--ft-danger)]"
              >
                {err}
              </div>
            )}

            <Tabs
              value={tab}
              onChange={setTab}
              items={[
                { id: 'overview', label: `Overview & Contacts (${contacts.length})` },
                { id: 'users', label: `Portal Users (${portalUsers.length})` },
                { id: 'ownership', label: 'Sales Ownership' },
                { id: 'billing', label: 'Billing Profile' },
                { id: 'campaigns', label: `Campaigns (${campaigns.length})` },
              ]}
            />

            {tab === 'overview' && (
              <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
                <Card className="lg:col-span-5">
                  <CardHeader>
                    <CardTitle>Client Information</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3 text-xs">
                    <div>
                      <div className="text-[var(--ft-text-muted)]">Client Code</div>
                      <div className="font-mono font-semibold">{String(c.clientCode)}</div>
                    </div>
                    <div>
                      <div className="text-[var(--ft-text-muted)]">Website</div>
                      <div>{String(c.website || '—')}</div>
                    </div>
                    <div>
                      <div className="text-[var(--ft-text-muted)]">Notes</div>
                      <div className="whitespace-pre-wrap">{String(c.notes || '—')}</div>
                    </div>
                    {Boolean(c.tags) && (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {String(c.tags)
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
                  </CardContent>
                </Card>

                <Card className="lg:col-span-7">
                  <CardHeader>
                    <CardTitle>Client Contacts ({contacts.length})</CardTitle>
                    {canManage && (
                      <Button size="sm" variant="primary" onClick={() => setContactOpen(true)}>
                        <Plus className="h-3.5 w-3.5" />
                        Add Contact
                      </Button>
                    )}
                  </CardHeader>
                  <CardContent>
                    {!contacts.length ? (
                      <EmptyState title="No contacts recorded" description="Add a contact person for this client." />
                    ) : (
                      <div className="space-y-2">
                        {contacts.map((ct) => (
                          <div
                            key={String(ct.id)}
                            style={{ borderRadius: 'var(--ft-radius-sm)' }}
                            className="flex flex-wrap items-center justify-between gap-2 border border-[var(--ft-border-color)] px-3 py-2 text-xs"
                          >
                            <div>
                              <div className="font-semibold">{String(ct.name)}</div>
                              <div className="text-[11px] text-[var(--ft-text-muted)]">
                                {String(ct.title || 'Contact')} · {String(ct.email || '—')} ·{' '}
                                {String(ct.phone || '—')}
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>
              </div>
            )}

            {tab === 'users' && (
              <Card>
                <CardHeader>
                  <CardTitle>Client Portal Logins ({portalUsers.length})</CardTitle>
                  {(canManage || user.role === 'client_admin') && (
                    <Button size="sm" variant="primary" onClick={() => setUserOpen(true)}>
                      <Plus className="h-3.5 w-3.5" />
                      Create Client Login
                    </Button>
                  )}
                </CardHeader>
                <CardContent>
                  {!portalUsers.length ? (
                    <EmptyState title="No portal logins created yet" description="Create a client_admin or client_sdr login." />
                  ) : (
                    <div className="ft-table-wrap">
                      <div className="overflow-x-auto">
                        <table>
                          <thead>
                            <tr>
                              <th>User</th>
                              <th>Role</th>
                              <th>Status</th>
                              <th className="text-right">Action</th>
                            </tr>
                          </thead>
                          <tbody>
                            {portalUsers.map((u) => (
                              <tr key={String(u.id)}>
                                <td>
                                  <div className="font-semibold">{String(u.fullName)}</div>
                                  <div className="text-[11px] text-[var(--ft-text-muted)]">
                                    @{String(u.username)} · {String(u.email)}
                                  </div>
                                </td>
                                <td>
                                  <Badge variant="primary">{String(u.role)}</Badge>
                                </td>
                                <td>
                                  <Badge variant={u.isActive ? 'success' : 'default'}>
                                    {u.isActive ? 'Active' : 'Inactive'}
                                  </Badge>
                                </td>
                                <td className="text-right">
                                  {(canManage || user.role === 'client_admin') && (
                                    <Button
                                      size="sm"
                                      variant="outline"
                                      onClick={() =>
                                        toggleActiveMut.mutate({
                                          userId: Number(u.id),
                                          isActive: !u.isActive,
                                        })
                                      }
                                    >
                                      {u.isActive ? 'Deactivate' : 'Activate'}
                                    </Button>
                                  )}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            )}

            {tab === 'ownership' && (
              <Card>
                <CardHeader>
                  <CardTitle>Sales Client Ownership</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4 text-xs">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <div>
                      <div className="text-[var(--ft-text-muted)]">Current Owner</div>
                      <div className="font-semibold">{String(c.ownerName || 'Unassigned')}</div>
                    </div>
                    <div>
                      <div className="text-[var(--ft-text-muted)]">Current Manager</div>
                      <div className="font-semibold">{String(c.managerName || '—')}</div>
                    </div>
                    <div>
                      <div className="text-[var(--ft-text-muted)]">Source Sales Prospect</div>
                      <div>
                        {c.sourceSalesLeadId ? (
                          <Link
                            href={`/sales/prospects/${c.sourceSalesLeadId}`}
                            className="font-semibold text-[var(--ft-accent)] hover:underline"
                          >
                            Prospect #{String(c.sourceSalesLeadId)}
                          </Link>
                        ) : (
                          'Manual Client'
                        )}
                      </div>
                    </div>
                  </div>

                  {canManage && (
                    <form
                      className="grid grid-cols-1 gap-3 border-t border-[var(--ft-border-color)] pt-4 sm:grid-cols-3 sm:items-end"
                      onSubmit={(e) => {
                        e.preventDefault();
                        ownershipMut.mutate();
                      }}
                    >
                      <Select
                        label="Owner"
                        required
                        value={ownerId}
                        onChange={(e) => setOwnerId(e.target.value)}
                        options={[
                          { value: '', label: '-- Select Owner --' },
                          ...(candidatesQuery.data || []).map((u) => ({
                            value: String(u.id),
                            label: `${u.fullName} (${u.role})`,
                          })),
                        ]}
                      />
                      <Select
                        label="Sales Manager (optional)"
                        value={managerId}
                        onChange={(e) => setManagerId(e.target.value)}
                        options={[
                          { value: '', label: '-- None --' },
                          ...(candidatesQuery.data || []).map((u) => ({
                            value: String(u.id),
                            label: `${u.fullName} (${u.role})`,
                          })),
                        ]}
                      />
                      <Button type="submit" variant="primary" size="sm" loading={ownershipMut.isPending}>
                        Update Ownership
                      </Button>
                    </form>
                  )}
                </CardContent>
              </Card>
            )}

            {tab === 'billing' && (
              <Card>
                <CardHeader>
                  <CardTitle>Client Billing Profile</CardTitle>
                  {!canEditBilling && <Badge variant="warning">Read-only (client_sdr)</Badge>}
                </CardHeader>
                <CardContent>
                  <form
                    className="space-y-3"
                    onSubmit={(e) => {
                      e.preventDefault();
                      billingMut.mutate();
                    }}
                  >
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                      <Input
                        label="Billing Name"
                        disabled={!canEditBilling}
                        value={billing.billingName}
                        onChange={(e) => setBilling({ ...billing, billingName: e.target.value })}
                      />
                      <Input
                        label="Billing Email"
                        type="email"
                        disabled={!canEditBilling}
                        value={billing.billingEmail}
                        onChange={(e) => setBilling({ ...billing, billingEmail: e.target.value })}
                      />
                      <Input
                        label="Billing Phone"
                        disabled={!canEditBilling}
                        value={billing.billingPhone}
                        onChange={(e) => setBilling({ ...billing, billingPhone: e.target.value })}
                      />
                    </div>
                    <Textarea
                      label="Billing Address"
                      disabled={!canEditBilling}
                      value={billing.billingAddress}
                      onChange={(e) => setBilling({ ...billing, billingAddress: e.target.value })}
                    />
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                      <Input
                        label="Tax ID / GST / VAT"
                        disabled={!canEditBilling}
                        value={billing.taxId}
                        onChange={(e) => setBilling({ ...billing, taxId: e.target.value })}
                      />
                      <Input
                        label="Bank Name"
                        disabled={!canEditBilling}
                        value={billing.bankName}
                        onChange={(e) => setBilling({ ...billing, bankName: e.target.value })}
                      />
                      <Input
                        label="Account Name"
                        disabled={!canEditBilling}
                        value={billing.bankAccountName}
                        onChange={(e) => setBilling({ ...billing, bankAccountName: e.target.value })}
                      />
                      <Input
                        label="Account Number"
                        disabled={!canEditBilling}
                        value={billing.bankAccountNumber}
                        onChange={(e) => setBilling({ ...billing, bankAccountNumber: e.target.value })}
                      />
                      <Input
                        label="IFSC / SWIFT"
                        disabled={!canEditBilling}
                        value={billing.bankIfscSwift}
                        onChange={(e) => setBilling({ ...billing, bankIfscSwift: e.target.value })}
                      />
                      <Input
                        label="IBAN"
                        disabled={!canEditBilling}
                        value={billing.bankIban}
                        onChange={(e) => setBilling({ ...billing, bankIban: e.target.value })}
                      />
                    </div>
                    <Textarea
                      label="Notes"
                      disabled={!canEditBilling}
                      value={billing.notes}
                      onChange={(e) => setBilling({ ...billing, notes: e.target.value })}
                    />
                    {canEditBilling && (
                      <div className="flex justify-end pt-2">
                        <Button type="submit" variant="primary" size="sm" loading={billingMut.isPending}>
                          Save Billing Profile
                        </Button>
                      </div>
                    )}
                  </form>
                </CardContent>
              </Card>
            )}

            {tab === 'campaigns' && (
              <div className="space-y-5">
                <Card>
                  <CardHeader>
                    <CardTitle>Client Campaigns ({campaigns.length})</CardTitle>
                  </CardHeader>
                  <CardContent>
                    {!campaigns.length ? (
                      <EmptyState title="No campaigns linked" description="Campaigns for this client will appear here." />
                    ) : (
                      <div className="ft-table-wrap">
                        <div className="overflow-x-auto">
                          <table>
                            <thead>
                              <tr>
                                <th>Campaign</th>
                                <th>Code</th>
                                <th>Status</th>
                                <th className="text-right">Target Leads</th>
                              </tr>
                            </thead>
                            <tbody>
                              {campaigns.map((cp) => (
                                <tr key={String(cp.id)}>
                                  <td className="font-semibold">{String(cp.displayName)}</td>
                                  <td className="font-mono text-xs">{String(cp.campaignCode || '—')}</td>
                                  <td>
                                    <Badge variant={cp.status === 'Live' ? 'success' : 'default'}>
                                      {String(cp.status || 'Draft')}
                                    </Badge>
                                  </td>
                                  <td className="text-right font-mono text-xs">
                                    {String(cp.totalLeads ?? 0)}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    )}
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle>Delivered Leads ({leadsQuery.data?.items.length ?? 0})</CardTitle>
                  </CardHeader>
                  <CardContent>
                    {leadsQuery.isLoading ? (
                      <LoadingState />
                    ) : !leadsQuery.data?.items.length ? (
                      <EmptyState title="No delivered leads" description="Delivered or accepted leads appear here." />
                    ) : (
                      <div className="ft-table-wrap">
                        <div className="overflow-x-auto">
                          <table>
                            <thead>
                              <tr>
                                <th>Lead ID</th>
                                <th>Campaign</th>
                                <th>QA Status</th>
                                <th>Delivery Status</th>
                              </tr>
                            </thead>
                            <tbody>
                              {leadsQuery.data.items.map((ld) => (
                                <tr key={String(ld.id)}>
                                  <td className="font-mono text-xs">#{String(ld.id)}</td>
                                  <td>{String(ld.campaignName)}</td>
                                  <td>
                                    <Badge variant="primary">{String(ld.qaStatus || '—')}</Badge>
                                  </td>
                                  <td>
                                    <Badge variant="accent">{String(ld.clientDeliveryStatus || '—')}</Badge>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    )}
                  </CardContent>
                </Card>
              </div>
            )}
          </>
        )}

        {/* Add Contact Modal */}
        <Modal open={contactOpen} onClose={() => setContactOpen(false)} title="Add Client Contact">
          <form
            className="space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              addContactMut.mutate();
            }}
          >
            <Input
              label="Contact Name"
              required
              value={contactForm.name}
              onChange={(e) => setContactForm({ ...contactForm, name: e.target.value })}
            />
            <Input
              label="Email"
              type="email"
              value={contactForm.email}
              onChange={(e) => setContactForm({ ...contactForm, email: e.target.value })}
            />
            <Input
              label="Phone"
              value={contactForm.phone}
              onChange={(e) => setContactForm({ ...contactForm, phone: e.target.value })}
            />
            <Input
              label="Title"
              value={contactForm.title}
              onChange={(e) => setContactForm({ ...contactForm, title: e.target.value })}
            />
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="ghost" size="sm" onClick={() => setContactOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" size="sm" loading={addContactMut.isPending}>
                Add Contact
              </Button>
            </div>
          </form>
        </Modal>

        {/* Create Client Login Modal */}
        <Modal open={userOpen} onClose={() => setUserOpen(false)} title="Create Client Login">
          <form
            className="space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              createUserMut.mutate();
            }}
          >
            <Input
              label="Username"
              required
              value={userForm.username}
              onChange={(e) => setUserForm({ ...userForm, username: e.target.value })}
            />
            <Input
              label="Full Name"
              required
              value={userForm.fullName}
              onChange={(e) => setUserForm({ ...userForm, fullName: e.target.value })}
            />
            <Input
              label="Email"
              type="email"
              required
              value={userForm.email}
              onChange={(e) => setUserForm({ ...userForm, email: e.target.value })}
            />
            <Select
              label="Role"
              value={userForm.role}
              onChange={(e) => setUserForm({ ...userForm, role: e.target.value })}
              options={[
                { value: 'client_sdr', label: 'Client SDR (client_sdr)' },
                { value: 'client_admin', label: 'Client Admin (client_admin)' },
              ]}
            />
            <Input
              label="Password (optional — auto-generated if blank)"
              type="password"
              value={userForm.password}
              onChange={(e) => setUserForm({ ...userForm, password: e.target.value })}
            />
            <Checkbox
              label="Active"
              checked={userForm.isActive}
              onChange={(e) => setUserForm({ ...userForm, isActive: e.target.checked })}
            />
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="ghost" size="sm" onClick={() => setUserOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" size="sm" loading={createUserMut.isPending}>
                Create Login
              </Button>
            </div>
          </form>
        </Modal>
      </div>
    </AppShell>
  );
}
