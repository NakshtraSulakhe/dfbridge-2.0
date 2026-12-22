'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMutation, useQuery } from '@tanstack/react-query';
import { ArrowLeft } from 'lucide-react';
import {
  Button,
  Card,
  CardContent,
  Input,
  PageHeader,
  Select,
  Tabs,
  Textarea,
} from '@dfbridge/ui';
import { AppShell } from '@/components/app-shell';
import { LoadingState } from '@/components/ui-states';
import { useAuthUser } from '@/hooks/use-auth-user';
import { apiFetch } from '@/lib/api-client';

const STATUSES = [
  'New',
  'Contacted',
  'Follow-up Required',
  'Meeting Scheduled',
  'Proposal Sent',
  'Negotiation',
  'Closed Won',
  'Closed Lost',
];
const PRIORITIES = ['Low', 'Normal', 'High', 'Urgent'];
const SOURCES = ['Manual Outreach', 'LinkedIn', 'Referral', 'Event', 'Website', 'Other'];

const PRESETS = [
  { id: 'called', label: 'Called', status: 'Contacted', hours: 48, note: 'Completed discovery call; scheduled follow-up.' },
  { id: 'emailed', label: 'Emailed', status: 'Contacted', hours: 48, note: 'Sent introductory outreach email.' },
  { id: 'linkedin', label: 'LinkedIn', status: 'Contacted', hours: 72, note: 'Sent LinkedIn connection & message.' },
  { id: 'voicemail', label: 'No Answer', status: 'Follow-up Required', hours: 24, note: 'No answer / left voicemail; retry tomorrow.' },
  { id: 'meeting', label: 'Meeting', status: 'Meeting Scheduled', hours: 24, note: 'Discovery meeting scheduled with stakeholder.' },
];

export default function CreateProspectPage() {
  const router = useRouter();
  const auth = useAuthUser();
  const user = auth.data?.user;

  const [tab, setTab] = useState('company');
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    companyName: '',
    website: '',
    industry: '',
    companySize: '',
    country: '',
    contactName: '',
    contactJobTitle: '',
    contactEmail: '',
    contactPhone: '',
    linkedinUrl: '',
    salesManagerId: '',
    leadSource: 'Manual Outreach',
    status: 'New',
    priority: 'Normal',
    nextFollowUpAt: '',
    expectedOpportunitySize: '',
    notes: '',
  });

  const hierarchyQuery = useQuery({
    queryKey: ['sales', 'hierarchy'],
    queryFn: () =>
      apiFetch<{
        directors: Array<{ id: number; fullName: string }>;
        managers: Array<{ id: number; fullName: string }>;
      }>('/sales/hierarchy'),
    enabled: !!user,
  });

  const createMut = useMutation({
    mutationFn: () =>
      apiFetch<{ id: number }>('/sales/prospects', {
        method: 'POST',
        body: JSON.stringify({
          ...form,
          salesManagerId: form.salesManagerId ? Number(form.salesManagerId) : null,
          expectedOpportunitySize: form.expectedOpportunitySize
            ? Number(form.expectedOpportunitySize)
            : null,
          nextFollowUpAt: form.nextFollowUpAt || null,
        }),
      }),
    onSuccess: (res) => {
      router.replace(`/sales/prospects/${res.id}`);
    },
    onError: (e: Error) => setError(e.message),
  });

  if (auth.isLoading) return <LoadingState />;
  if (!user) return null;

  const managerOptions = [
    ...(hierarchyQuery.data?.managers || []),
    ...(hierarchyQuery.data?.directors || []),
  ];
  const isSdr = user.role === 'sdr';

  const applyPreset = (p: (typeof PRESETS)[number]) => {
    const dt = new Date(Date.now() + p.hours * 3600 * 1000).toISOString().slice(0, 16);
    setForm((prev) => ({
      ...prev,
      status: p.status,
      nextFollowUpAt: dt,
      notes: prev.notes ? `${prev.notes}\n${p.note}` : p.note,
    }));
  };

  return (
    <AppShell user={user}>
      <div className="space-y-5">
        <PageHeader
          title="New Prospect"
          subtitle="Exact 18-field outbound prospect intake across Company, Contact, and Pipeline"
          actions={
            <Link href="/sales/prospects">
              <Button variant="outline" size="sm">
                <ArrowLeft className="h-3.5 w-3.5" />
                Back to Pipeline
              </Button>
            </Link>
          }
        />

        {error && (
          <div
            style={{ borderRadius: 'var(--ft-radius-sm)' }}
            className="border border-[var(--ft-danger)]/40 bg-[var(--ft-danger-soft)] px-4 py-2.5 text-xs font-medium text-[var(--ft-danger)]"
          >
            {error}
          </div>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            createMut.mutate();
          }}
          className="grid grid-cols-1 gap-5 lg:grid-cols-12"
        >
          <div className="lg:col-span-8 space-y-4">
            <Tabs
              value={tab}
              onChange={setTab}
              items={[
                { id: 'company', label: '1. Company' },
                { id: 'contact', label: '2. Contact' },
                { id: 'pipeline', label: '3. Pipeline' },
              ]}
            />

            <Card>
              <CardContent>
                {tab === 'company' && (
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <Input
                      required
                      label="Company Name *"
                      value={form.companyName}
                      onChange={(e) => setForm({ ...form, companyName: e.target.value })}
                    />
                    <Input
                      label="Company Website / Domain"
                      placeholder="example.com"
                      value={form.website}
                      onChange={(e) => setForm({ ...form, website: e.target.value })}
                    />
                    <Input
                      label="Industry"
                      value={form.industry}
                      onChange={(e) => setForm({ ...form, industry: e.target.value })}
                    />
                    <Input
                      label="Company Size"
                      placeholder="1-10, 11-50, 51-200..."
                      value={form.companySize}
                      onChange={(e) => setForm({ ...form, companySize: e.target.value })}
                    />
                    <Input
                      label="Country"
                      value={form.country}
                      onChange={(e) => setForm({ ...form, country: e.target.value })}
                    />
                    <div className="sm:col-span-2 flex justify-end">
                      <Button type="button" variant="outline" size="sm" onClick={() => setTab('contact')}>
                        Next: Contact
                      </Button>
                    </div>
                  </div>
                )}

                {tab === 'contact' && (
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <Input
                      label="Contact Person Name"
                      value={form.contactName}
                      onChange={(e) => setForm({ ...form, contactName: e.target.value })}
                    />
                    <Input
                      label="Job Title"
                      value={form.contactJobTitle}
                      onChange={(e) => setForm({ ...form, contactJobTitle: e.target.value })}
                    />
                    <Input
                      label="LinkedIn Profile"
                      placeholder="https://linkedin.com/in/..."
                      value={form.linkedinUrl}
                      onChange={(e) => setForm({ ...form, linkedinUrl: e.target.value })}
                    />
                    <Input
                      label="Email"
                      type="email"
                      value={form.contactEmail}
                      onChange={(e) => setForm({ ...form, contactEmail: e.target.value })}
                    />
                    <Input
                      label="Phone"
                      value={form.contactPhone}
                      onChange={(e) => setForm({ ...form, contactPhone: e.target.value })}
                    />
                    <div className="sm:col-span-2 flex justify-between">
                      <Button type="button" variant="ghost" size="sm" onClick={() => setTab('company')}>
                        Back
                      </Button>
                      <Button type="button" variant="outline" size="sm" onClick={() => setTab('pipeline')}>
                        Next: Pipeline
                      </Button>
                    </div>
                  </div>
                )}

                {tab === 'pipeline' && (
                  <div className="space-y-4">
                    <div>
                      <div className="mb-1.5 text-xs font-semibold text-[var(--ft-text-muted)]">
                        Outreach Presets
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {PRESETS.map((p) => (
                          <Button
                            key={p.id}
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => applyPreset(p)}
                          >
                            {p.label}
                          </Button>
                        ))}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                      <Input label="Lead Owner" value={user.fullName} disabled />
                      <Select
                        label="Sales Manager"
                        disabled={isSdr}
                        value={form.salesManagerId}
                        onChange={(e) => setForm({ ...form, salesManagerId: e.target.value })}
                      >
                        <option value="">{isSdr ? 'Auto-assigned from Manager Map' : 'Unassigned'}</option>
                        {managerOptions.map((m) => (
                          <option key={m.id} value={String(m.id)}>
                            {m.fullName}
                          </option>
                        ))}
                      </Select>
                      <Select
                        label="Lead Source"
                        value={form.leadSource}
                        onChange={(e) => setForm({ ...form, leadSource: e.target.value })}
                        options={SOURCES.map((s) => ({ value: s, label: s }))}
                      />
                      <Select
                        label="Current Status"
                        value={form.status}
                        onChange={(e) => setForm({ ...form, status: e.target.value })}
                        options={STATUSES.map((s) => ({ value: s, label: s }))}
                      />
                      <Select
                        label="Priority"
                        value={form.priority}
                        onChange={(e) => setForm({ ...form, priority: e.target.value })}
                        options={PRIORITIES.map((p) => ({ value: p, label: p }))}
                      />
                      <Input
                        label="Next Follow-up (optional)"
                        type="datetime-local"
                        value={form.nextFollowUpAt}
                        onChange={(e) => setForm({ ...form, nextFollowUpAt: e.target.value })}
                      />
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <Input
                        label="Expected Opportunity Size (optional)"
                        type="number"
                        placeholder="10000"
                        value={form.expectedOpportunitySize}
                        onChange={(e) => setForm({ ...form, expectedOpportunitySize: e.target.value })}
                      />
                      <Textarea
                        label="Notes"
                        value={form.notes}
                        onChange={(e) => setForm({ ...form, notes: e.target.value })}
                      />
                    </div>

                    <div className="flex justify-between pt-2">
                      <Button type="button" variant="ghost" size="sm" onClick={() => setTab('contact')}>
                        Back
                      </Button>
                      <div className="flex gap-2">
                        <Link href="/sales/prospects">
                          <Button type="button" variant="outline" size="sm">
                            Cancel
                          </Button>
                        </Link>
                        <Button type="submit" variant="primary" size="sm" loading={createMut.isPending}>
                          Create Prospect
                        </Button>
                      </div>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          <Card className="lg:col-span-4 h-fit">
            <CardContent className="space-y-3 text-xs">
              <div className="border-b border-[var(--ft-border-color)] pb-2 text-xs font-bold uppercase tracking-wider text-[var(--ft-text-muted)]">
                Summary
              </div>
              <div>
                <div className="text-[var(--ft-text-muted)]">Company</div>
                <div className="font-semibold">{form.companyName || '—'}</div>
              </div>
              <div>
                <div className="text-[var(--ft-text-muted)]">Website</div>
                <div>{form.website || '—'}</div>
              </div>
              <div>
                <div className="text-[var(--ft-text-muted)]">Contact</div>
                <div>{form.contactName || form.contactEmail || '—'}</div>
              </div>
              <div>
                <div className="text-[var(--ft-text-muted)]">Status &amp; Priority</div>
                <div>
                  {form.status} · {form.priority}
                </div>
              </div>
              <div>
                <div className="text-[var(--ft-text-muted)]">Next Follow-up</div>
                <div>{form.nextFollowUpAt || '—'}</div>
              </div>
            </CardContent>
          </Card>
        </form>
      </div>
    </AppShell>
  );
}
