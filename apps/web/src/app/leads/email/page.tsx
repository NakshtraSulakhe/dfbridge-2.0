'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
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
import { ErrorState, LoadingState } from '@/components/ui-states';
import { useAuthUser } from '@/hooks/use-auth-user';
import { apiFetch } from '@/lib/api-client';

const EMAIL_STATUSES = ['All', 'Pending', 'Sent', 'Delivered', 'Opened', 'Bounced', 'Unsubscribed', 'No Response'];
const DELIVERY_STATUSES = ['All', 'Pending', 'Delivered', 'Accepted', 'Rejected'];

export default function EmailLeadsPage() {
  const { data: authData } = useAuthUser();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [emailStatus, setEmailStatus] = useState('All');
  const [deliveryStatus, setDeliveryStatus] = useState('All');
  const [page, setPage] = useState(1);
  const [editingLead, setEditingLead] = useState<any | null>(null);
  const [editEmailStatus, setEditEmailStatus] = useState('Pending');
  const [editComment, setEditComment] = useState('');

  const { data, isLoading, isError } = useQuery<any>({
    queryKey: ['marketing-email-leads', search, emailStatus, deliveryStatus, page],
    queryFn: () => {
      const qs = new URLSearchParams();
      if (search.trim()) qs.set('search', search.trim());
      if (emailStatus !== 'All') qs.set('email_status', emailStatus);
      if (deliveryStatus !== 'All') qs.set('delivery_status', deliveryStatus);
      qs.set('page', String(page));
      qs.set('per_page', '25');
      return apiFetch(`/marketing/email-leads?${qs.toString()}`);
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ leadId, email_status, email_status_comment }: any) =>
      apiFetch(`/marketing/email-leads/${leadId}`, {
        method: 'PATCH',
        body: JSON.stringify({ email_status, email_status_comment }),
      }),
    onSuccess: () => {
      setEditingLead(null);
      queryClient.invalidateQueries({ queryKey: ['marketing-email-leads'] });
    },
  });

  if (!authData?.user) {
    return <LoadingState label="Loading session..." />;
  }

  return (
    <AppShell user={authData.user}>
      <div className="space-y-6">
        <PageHeader
          title="Email Marketing Leads"
          subtitle="Verify email delivery status, bounce handling, and client delivery readiness"
          actions={
            <Link href="/marketing/dashboard">
              <Button variant="secondary" size="sm">Marketing Dashboard</Button>
            </Link>
          }
        />

        <Card>
          <CardContent className="grid grid-cols-1 gap-3 pt-4 sm:grid-cols-3">
            <Input
              placeholder="Search lead ID, name, email, company..."
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            />
            <Select
              value={emailStatus}
              onChange={(e) => { setEmailStatus(e.target.value); setPage(1); }}
              options={EMAIL_STATUSES.map((s) => ({ label: `Email: ${s}`, value: s }))}
            />
            <Select
              value={deliveryStatus}
              onChange={(e) => { setDeliveryStatus(e.target.value); setPage(1); }}
              options={DELIVERY_STATUSES.map((s) => ({ label: `Delivery: ${s}`, value: s }))}
            />
          </CardContent>
        </Card>

        {editingLead && (
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Update Email Status — {editingLead.lead_id}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <Select
                value={editEmailStatus}
                onChange={(e) => setEditEmailStatus(e.target.value)}
                options={EMAIL_STATUSES.filter((s) => s !== 'All').map((s) => ({ label: s, value: s }))}
              />
              <Input
                placeholder="Email verification comment..."
                value={editComment}
                onChange={(e) => setEditComment(e.target.value)}
              />
              <div className="flex justify-end gap-2">
                <Button variant="ghost" size="sm" onClick={() => setEditingLead(null)}>Cancel</Button>
                <Button
                  size="sm"
                  disabled={updateMutation.isPending}
                  onClick={() =>
                    updateMutation.mutate({
                      leadId: editingLead.id,
                      email_status: editEmailStatus,
                      email_status_comment: editComment,
                    })
                  }
                >
                  Save
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {isLoading ? (
          <LoadingState label="Loading email leads..." />
        ) : isError || !data ? (
          <ErrorState message="Failed to load email leads." />
        ) : (
          <Card>
            <CardContent className="overflow-x-auto pt-4">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-[var(--ft-border)] text-xs text-[var(--ft-text-muted)]">
                    <th className="py-2 pr-3">Lead ID</th>
                    <th className="py-2 pr-3">Contact</th>
                    <th className="py-2 pr-3">Company</th>
                    <th className="py-2 pr-3">Campaign</th>
                    <th className="py-2 pr-3">Email Status</th>
                    <th className="py-2 pr-3">QA Status</th>
                    <th className="py-2 pr-3">Delivery</th>
                    <th className="py-2">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {(data.items ?? []).map((row: any) => (
                    <tr key={row.id} className="border-b border-[var(--ft-border)]">
                      <td className="py-2 pr-3 font-mono text-xs">{row.lead_id}</td>
                      <td className="py-2 pr-3">{row.first_name} {row.last_name} ({row.email})</td>
                      <td className="py-2 pr-3">{row.company_name || '—'}</td>
                      <td className="py-2 pr-3">{row.campaign_name || '—'}</td>
                      <td className="py-2 pr-3"><Badge variant="default">{row.email_status}</Badge></td>
                      <td className="py-2 pr-3">{row.qa_status || '—'}</td>
                      <td className="py-2 pr-3">{row.client_delivery_status}</td>
                      <td className="py-2 flex gap-2">
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => {
                            setEditingLead(row);
                            setEditEmailStatus(row.email_status || 'Pending');
                            setEditComment(row.email_status_comment || '');
                          }}
                        >
                          Verify
                        </Button>
                        <Link href={`/leads/${row.id}`}>
                          <Button size="sm" variant="ghost">View</Button>
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="mt-4 flex items-center justify-between text-xs text-[var(--ft-text-muted)]">
                <span>Page {data.page} of {data.totalPages} ({data.total} total)</span>
                <div className="flex gap-2">
                  <Button size="sm" variant="secondary" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Previous</Button>
                  <Button size="sm" variant="secondary" disabled={page >= data.totalPages} onClick={() => setPage((p) => p + 1)}>Next</Button>
                </div>
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </AppShell>
  );
}
