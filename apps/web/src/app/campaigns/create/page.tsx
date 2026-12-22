'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMutation, useQuery } from '@tanstack/react-query';
import { ArrowLeft, Plus, Trash2 } from 'lucide-react';
import {
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  DatePicker,
  Input,
  PageHeader,
  Select,
  Textarea,
} from '@dfbridge/ui';
import { AppShell } from '@/components/app-shell';
import { LoadingState } from '@/components/ui-states';
import { useAuthUser } from '@/hooks/use-auth-user';
import { apiFetch } from '@/lib/api-client';

export default function CreateCampaignPage() {
  const router = useRouter();
  const auth = useAuthUser();
  const user = auth.data?.user;

  const [error, setError] = useState<string | null>(null);
  const [codePreview, setCodePreview] = useState<string>('');
  const [form, setForm] = useState({
    clientId: '',
    name: '',
    status: 'Draft',
    startDate: '',
    endDate: '',
    totalLeads: '',
    pacingType: 'Daily',
    pacingCount: '',
    cpc: '',
    cpl: '',
    cplCurrency: 'USD',
    campaignType: 'MQL',
    deliveryFormat: 'Internal CRM',
    deliveryFormatOther: '',
    targetedCountry: '',
    jobTitle: '',
    departments: '',
    seniorityLevels: '',
    industries: '',
    employeeSizes: '',
    revenueSizes: '',
    instruction: '',
  });
  const [customFields, setCustomFields] = useState<
    Array<{ label: string; type: string; value: string; options: string }>
  >([]);

  const optionsQuery = useQuery({
    queryKey: ['campaigns', 'options'],
    queryFn: () =>
      apiFetch<{
        clients: Array<{ id: number; clientCode: string; name: string }>;
        statuses: string[];
        campaignTypes: string[];
        pacingTypes: string[];
        deliveryFormats: string[];
        cplCurrencies: string[];
        canEditFinancials: boolean;
      }>('/campaigns/options'),
    enabled: !!user,
  });

  useEffect(() => {
    if (!form.clientId) {
      setCodePreview('');
      return;
    }
    apiFetch<{ code: string }>(`/campaigns/code-preview?clientId=${form.clientId}`)
      .then((res) => setCodePreview(res.code))
      .catch(() => setCodePreview(''));
  }, [form.clientId]);

  const createMut = useMutation({
    mutationFn: () => {
      const splitCsv = (s: string) =>
        s
          .split(',')
          .map((x) => x.trim())
          .filter(Boolean);
      return apiFetch<{ id: number; code: string }>('/campaigns', {
        method: 'POST',
        body: JSON.stringify({
          clientId: Number(form.clientId),
          name: form.name,
          status: form.status,
          startDate: form.startDate || null,
          endDate: form.endDate || null,
          totalLeads: form.totalLeads ? Number(form.totalLeads) : null,
          pacingType: form.pacingType || null,
          pacingCount: form.pacingCount ? Number(form.pacingCount) : null,
          cpc: form.cpc ? Number(form.cpc) : null,
          cpl: form.cpl ? Number(form.cpl) : null,
          cplCurrency: form.cplCurrency || null,
          campaignType: form.campaignType || null,
          deliveryFormat: form.deliveryFormat || null,
          deliveryFormatOther: form.deliveryFormatOther || null,
          targetedCountry: splitCsv(form.targetedCountry),
          jobTitle: form.jobTitle || null,
          departments: splitCsv(form.departments),
          seniorityLevels: splitCsv(form.seniorityLevels),
          industries: splitCsv(form.industries),
          employeeSizes: splitCsv(form.employeeSizes),
          revenueSizes: splitCsv(form.revenueSizes),
          instruction: form.instruction || null,
          customFields: customFields
            .filter((cf) => cf.label.trim())
            .map((cf) => ({
              label: cf.label.trim(),
              type: cf.type,
              value: cf.value.trim(),
              options: splitCsv(cf.options),
            })),
        }),
      });
    },
    onSuccess: (res) => router.replace(`/campaigns/${res.id}`),
    onError: (e: Error) => setError(e.message),
  });

  if (auth.isLoading || optionsQuery.isLoading) return <LoadingState label="Loading campaign form..." />;
  if (!user) return null;

  const opts = optionsQuery.data;

  return (
    <AppShell user={user}>
      <div className="min-w-0 w-full max-w-full space-y-5">
        <PageHeader
          title="Create Campaign"
          subtitle="Preserve legacy campaign configuration, targeting criteria, and TG-* code generation"
          actions={
            <Link href="/campaigns/list">
              <Button variant="outline" size="sm">
                <ArrowLeft className="h-3.5 w-3.5" />
                Back to Campaigns
              </Button>
            </Link>
          }
        />

        {error && (
          <div
            style={{ borderRadius: 'var(--ft-radius-sm)' }}
            className="border border-[var(--ft-danger)]/40 bg-[var(--ft-danger-soft)] px-4 py-2 text-xs font-semibold text-[var(--ft-danger)]"
          >
            {error}
          </div>
        )}

        <form
          className="space-y-5"
          onSubmit={(e) => {
            e.preventDefault();
            createMut.mutate();
          }}
        >
          <Card>
            <CardHeader>
              <CardTitle>Basic Configuration</CardTitle>
              {codePreview && (
                <span className="font-mono text-xs font-bold text-[var(--ft-accent)]">
                  Preview Code: {codePreview}
                </span>
              )}
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <Select
                label="Client *"
                required
                value={form.clientId}
                onChange={(e) => setForm({ ...form, clientId: e.target.value })}
                options={[
                  { value: '', label: '-- Select Client --' },
                  ...(opts?.clients || []).map((c) => ({
                    value: String(c.id),
                    label: `${c.clientCode} — ${c.name}`,
                  })),
                ]}
              />
              <Input
                label="Campaign Name *"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
              <Select
                label="Status"
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
                options={(opts?.statuses || ['Draft', 'Active', 'Pause', 'Complete']).map((s) => ({
                  value: s,
                  label: s,
                }))}
              />
              <Select
                label="Campaign Type"
                value={form.campaignType}
                onChange={(e) => setForm({ ...form, campaignType: e.target.value })}
                options={(opts?.campaignTypes || []).map((t) => ({ value: t, label: t }))}
              />
              <DatePicker
                label="Start Date"
                value={form.startDate}
                clearable={false}
                onChange={(v) => setForm({ ...form, startDate: v })}
              />
              <DatePicker
                label="End Date"
                value={form.endDate}
                clearable={false}
                onChange={(v) => setForm({ ...form, endDate: v })}
              />
              <Input
                label="Total Leads Target"
                type="number"
                value={form.totalLeads}
                onChange={(e) => setForm({ ...form, totalLeads: e.target.value })}
              />
              <Select
                label="Pacing Type"
                value={form.pacingType}
                onChange={(e) => setForm({ ...form, pacingType: e.target.value })}
                options={(opts?.pacingTypes || ['Daily', 'Weekly', 'Monthly']).map((p) => ({
                  value: p,
                  label: p,
                }))}
              />
              <Input
                label="Pacing Count"
                type="number"
                value={form.pacingCount}
                onChange={(e) => setForm({ ...form, pacingCount: e.target.value })}
              />
              <Select
                label="Delivery Format"
                value={form.deliveryFormat}
                onChange={(e) => setForm({ ...form, deliveryFormat: e.target.value })}
                options={(opts?.deliveryFormats || []).map((d) => ({ value: d, label: d }))}
              />
              {form.deliveryFormat === 'Other' && (
                <Input
                  label="Other Delivery Format"
                  value={form.deliveryFormatOther}
                  onChange={(e) => setForm({ ...form, deliveryFormatOther: e.target.value })}
                />
              )}
              {opts?.canEditFinancials && (
                <>
                  <Input
                    label="CPL"
                    type="number"
                    step="0.01"
                    value={form.cpl}
                    onChange={(e) => setForm({ ...form, cpl: e.target.value })}
                  />
                  <Select
                    label="CPL Currency"
                    value={form.cplCurrency}
                    onChange={(e) => setForm({ ...form, cplCurrency: e.target.value })}
                    options={(opts?.cplCurrencies || ['USD']).map((c) => ({ value: c, label: c }))}
                  />
                  <Input
                    label="CPC"
                    type="number"
                    step="0.01"
                    value={form.cpc}
                    onChange={(e) => setForm({ ...form, cpc: e.target.value })}
                  />
                </>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Targeting Criteria (7 Dimensions)</CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Input
                label="Targeted Countries (comma-separated)"
                value={form.targetedCountry}
                onChange={(e) => setForm({ ...form, targetedCountry: e.target.value })}
              />
              <Input
                label="Job Titles"
                value={form.jobTitle}
                onChange={(e) => setForm({ ...form, jobTitle: e.target.value })}
              />
              <Input
                label="Departments (comma-separated)"
                value={form.departments}
                onChange={(e) => setForm({ ...form, departments: e.target.value })}
              />
              <Input
                label="Seniority Levels (comma-separated)"
                value={form.seniorityLevels}
                onChange={(e) => setForm({ ...form, seniorityLevels: e.target.value })}
              />
              <Input
                label="Industries (comma-separated)"
                value={form.industries}
                onChange={(e) => setForm({ ...form, industries: e.target.value })}
              />
              <Input
                label="Employee Sizes (comma-separated)"
                value={form.employeeSizes}
                onChange={(e) => setForm({ ...form, employeeSizes: e.target.value })}
              />
              <Input
                label="Revenue Sizes (comma-separated)"
                value={form.revenueSizes}
                onChange={(e) => setForm({ ...form, revenueSizes: e.target.value })}
              />
              <Textarea
                label="Campaign Instructions"
                value={form.instruction}
                onChange={(e) => setForm({ ...form, instruction: e.target.value })}
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Custom Specifications ({customFields.length})</CardTitle>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                  setCustomFields((prev) => [
                    ...prev,
                    { label: '', type: 'text', value: '', options: '' },
                  ])
                }
              >
                <Plus className="h-3.5 w-3.5" />
                Add Spec
              </Button>
            </CardHeader>
            <CardContent className="space-y-3">
              {customFields.map((cf, idx) => (
                <div key={idx} className="grid grid-cols-1 gap-3 sm:grid-cols-5 sm:items-end">
                  <Input
                    label="Label"
                    value={cf.label}
                    onChange={(e) =>
                      setCustomFields((prev) =>
                        prev.map((item, i) => (i === idx ? { ...item, label: e.target.value } : item)),
                      )
                    }
                  />
                  <Select
                    label="Type"
                    value={cf.type}
                    onChange={(e) =>
                      setCustomFields((prev) =>
                        prev.map((item, i) => (i === idx ? { ...item, type: e.target.value } : item)),
                      )
                    }
                    options={[
                      { value: 'text', label: 'text' },
                      { value: 'select', label: 'select' },
                      { value: 'number', label: 'number' },
                    ]}
                  />
                  <Input
                    label="Value"
                    value={cf.value}
                    onChange={(e) =>
                      setCustomFields((prev) =>
                        prev.map((item, i) => (i === idx ? { ...item, value: e.target.value } : item)),
                      )
                    }
                  />
                  <Input
                    label="Options (comma-separated)"
                    value={cf.options}
                    onChange={(e) =>
                      setCustomFields((prev) =>
                        prev.map((item, i) => (i === idx ? { ...item, options: e.target.value } : item)),
                      )
                    }
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setCustomFields((prev) => prev.filter((_, i) => i !== idx))}
                  >
                    <Trash2 className="h-4 w-4 text-[var(--ft-danger)]" />
                  </Button>
                </div>
              ))}
            </CardContent>
          </Card>

          <div className="flex justify-end gap-2">
            <Link href="/campaigns/list">
              <Button type="button" variant="outline" size="sm">
                Cancel
              </Button>
            </Link>
            <Button type="submit" variant="primary" size="sm" loading={createMut.isPending}>
              Create Campaign
            </Button>
          </div>
        </form>
      </div>
    </AppShell>
  );
}
