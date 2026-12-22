'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import {
  AlertTriangle,
  CheckCircle2,
  FileAudio,
  FileUp,
  RotateCcw,
  Send,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Checkbox,
  Input,
  PageHeader,
  Select,
} from '@dfbridge/ui';
import { AppShell } from '@/components/app-shell';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui-states';
import { useAuthUser } from '@/hooks/use-auth-user';
import { apiFetch, ApiError } from '@/lib/api-client';

interface EntryCampaign {
  id: number;
  name: string;
  code: string;
  status: string;
  client_id: number | null;
  form_id: number;
  form_name: string;
  table_name: string;
  require_recording: boolean;
}

interface FormFieldSchema {
  key: string;
  label: string;
  type: string;
  required?: boolean;
  visible?: boolean;
  placeholder?: string;
  help_text?: string;
  default_value?: string;
  options?: string[];
  duplicate_check?: boolean;
  accepted_duplicates?: number;
  conditional?: {
    field?: string;
    operator?: string;
    value?: string;
  };
}

interface CampaignFormPayload {
  campaign: EntryCampaign;
  fields: FormFieldSchema[];
}

interface DuplicateMatchWarning {
  field_key: string;
  field_label: string;
  match_count: number;
  accepted_duplicates: number;
  blocked: boolean;
  reason: string;
}

interface SuppressionWarning {
  suppressed: boolean;
  domain: string | null;
  matched_lead_code?: string | null;
  reason?: string;
}

interface DuplicateCheckResult {
  duplicates: DuplicateMatchWarning[];
  suppression: SuppressionWarning;
  hasBlocker: boolean;
}

interface SubmitLeadResult {
  id: number;
  lead_id: string;
  campaign_id: number;
  campaign_name: string;
  campaign_code: string;
  table_name: string;
  files: Array<{ id: number; field_id: string }>;
  warnings: DuplicateMatchWarning[];
}

function isFieldConditionallyVisible(
  field: FormFieldSchema,
  values: Record<string, string>,
): boolean {
  if (field.visible === false) return false;
  const cond = field.conditional;
  if (!cond || !cond.field) return true;
  const targetVal = (values[cond.field] || '').trim().toLowerCase();
  const expected = (cond.value || '').trim().toLowerCase();
  const op = (cond.operator || 'equals').toLowerCase();
  if (op === 'not_equals') return targetVal !== expected;
  if (op === 'contains') return targetVal.includes(expected);
  if (op === 'not_empty') return targetVal.length > 0;
  return targetVal === expected;
}

export default function AgentLeadEntryPage() {
  const authQuery = useAuthUser();
  const user = authQuery.data?.user;
  const [selectedCampaignId, setSelectedCampaignId] = useState<string>('');
  const [values, setValues] = useState<Record<string, string>>({});
  const [fieldFiles, setFieldFiles] = useState<Record<string, File | null>>({});
  const [recordingFile, setRecordingFile] = useState<File | null>(null);
  const dupCheckInFlightRef = React.useRef(false);
  const [dupCheck, setDupCheck] = useState<DuplicateCheckResult | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submittedLead, setSubmittedLead] = useState<SubmitLeadResult | null>(null);

  const campaignsQuery = useQuery({
    queryKey: ['leads', 'entry', 'campaigns'],
    queryFn: () => apiFetch<EntryCampaign[]>('/leads/entry/campaigns'),
    enabled: Boolean(user),
  });

  const campaigns = useMemo(() => campaignsQuery.data ?? [], [campaignsQuery.data]);

  useEffect(() => {
    if (!selectedCampaignId && campaigns.length > 0) {
      setSelectedCampaignId(String(campaigns[0].id));
    }
  }, [campaigns, selectedCampaignId]);

  const formQuery = useQuery({
    queryKey: ['leads', 'entry', 'form', selectedCampaignId],
    queryFn: () =>
      apiFetch<CampaignFormPayload>(`/leads/entry/campaigns/${selectedCampaignId}/form`),
    enabled: Boolean(user && selectedCampaignId),
  });

  const activeCampaign = formQuery.data?.campaign;
  const fields = useMemo(() => formQuery.data?.fields ?? [], [formQuery.data]);

  // Apply default_values when campaign form loads or changes
  useEffect(() => {
    if (!formQuery.data) return;
    const initial: Record<string, string> = {};
    for (const f of formQuery.data.fields) {
      initial[f.key] = f.default_value ? String(f.default_value) : '';
    }
    setValues(initial);
    setFieldFiles({});
    setRecordingFile(null);
    setDupCheck(null);
    setSubmitError(null);
  }, [formQuery.data]);

  const checkDupMutation = useMutation({
    mutationFn: (payload: { campaignId: number; values: Record<string, string> }) =>
      apiFetch<DuplicateMatchWarning extends never ? never : DuplicateCheckResult>(
        '/leads/entry/check-duplicate',
        {
          method: 'POST',
          body: JSON.stringify(payload),
        },
      ),
    onSuccess: (data) => {
      setDupCheck(data);
    },
    onSettled: () => {
      dupCheckInFlightRef.current = false;
    },
  });

  const submitMutation = useMutation({
    mutationFn: async () => {
      if (!activeCampaign) throw new Error('Select a campaign first');
      const fd = new FormData();
      fd.append('campaignId', String(activeCampaign.id));
      fd.append('values', JSON.stringify(values));
      if (recordingFile) {
        fd.append('recording', recordingFile);
      }
      for (const [k, file] of Object.entries(fieldFiles)) {
        if (file) {
          fd.append(`file_${k}`, file);
        }
      }
      return apiFetch<SubmitLeadResult>('/leads/entry', {
        method: 'POST',
        body: fd,
      });
    },
    onSuccess: (data) => {
      setSubmittedLead(data);
      setSubmitError(null);
      setDupCheck(null);
    },
    onError: (err) => {
      if (err instanceof ApiError) {
        setSubmitError(err.message);
      } else if (err instanceof Error) {
        setSubmitError(err.message);
      } else {
        setSubmitError('Failed to submit lead');
      }
    },
  });

  const handleFieldChange = (key: string, nextValue: string) => {
    setValues((prev) => ({ ...prev, [key]: nextValue }));
    setSubmitError(null);
  };

  const handleRunDuplicateCheck = () => {
    if (!activeCampaign || dupCheckInFlightRef.current || checkDupMutation.isPending) return;
    dupCheckInFlightRef.current = true;
    checkDupMutation.mutate({
      campaignId: activeCampaign.id,
      values,
    });
  };

  const handleResetForm = () => {
    const initial: Record<string, string> = {};
    for (const f of fields) {
      initial[f.key] = f.default_value ? String(f.default_value) : '';
    }
    setValues(initial);
    setFieldFiles({});
    setRecordingFile(null);
    setDupCheck(null);
    setSubmitError(null);
    setSubmittedLead(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (submitMutation.isPending) return;
    setSubmitError(null);
    submitMutation.mutate();
  };

  const visibleFields = useMemo(
    () => fields.filter((f) => isFieldConditionallyVisible(f, values)),
    [fields, values],
  );

  if (authQuery.isLoading || !user) {
    return (
      <div className="p-6">
        <LoadingState label="Loading agent workspace..." />
      </div>
    );
  }

  return (
    <AppShell user={user}>
      <div className="space-y-6">
        <PageHeader
          title="Agent Lead Entry"
          subtitle="Submit validated leads into authorized Active/Live campaigns with live duplicate & 90-day client domain suppression checks."
          actions={
            activeCampaign ? (
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="info">{activeCampaign.code}</Badge>
                <Badge variant="success">{activeCampaign.status}</Badge>
                {activeCampaign.require_recording ? (
                  <Badge variant="warning">Recording Required</Badge>
                ) : null}
              </div>
            ) : null
          }
        />

        {/* Campaign Selector Card */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">1. Select Authorized Campaign</CardTitle>
          </CardHeader>
          <CardContent>
            {campaignsQuery.isLoading ? (
              <LoadingState label="Loading authorized campaigns..." />
            ) : campaignsQuery.isError ? (
              <ErrorState
                message={(campaignsQuery.error as Error)?.message || 'Failed to load campaigns'}
              />
            ) : campaigns.length === 0 ? (
              <EmptyState
                title="No Active Campaigns Assigned"
                description="You do not currently have any Active or Live campaigns with an assigned lead form and dynamic table."
              />
            ) : (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                <div className="md:col-span-2">
                  <label
                    htmlFor="entry-campaign-select"
                    className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-[var(--ft-text-muted)]"
                  >
                    Campaign
                  </label>
                  <Select
                    id="entry-campaign-select"
                    value={selectedCampaignId}
                    onChange={(e) => {
                      setSelectedCampaignId(e.target.value);
                      setSubmittedLead(null);
                    }}
                  >
                    {campaigns.map((c) => (
                      <option key={c.id} value={String(c.id)}>
                        {c.name} ({c.code}) — {c.form_name}
                      </option>
                    ))}
                  </Select>
                </div>

                {activeCampaign ? (
                  <div className="flex flex-col justify-end rounded-[var(--ft-radius)] bg-[var(--ft-surface)] p-3 shadow-[var(--ft-shadow-inset-sm)]">
                    <span className="text-[11px] font-semibold uppercase tracking-wide text-[var(--ft-text-muted)]">
                      Assigned Form
                    </span>
                    <span className="truncate text-sm font-semibold text-[var(--ft-text)]">
                      {activeCampaign.form_name}
                    </span>
                    <span className="truncate text-xs text-[var(--ft-text-muted)]">
                      Table: {activeCampaign.table_name}
                    </span>
                  </div>
                ) : null}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Success Confirmation Banner */}
        {submittedLead ? (
          <Card>
            <CardContent className="flex flex-col gap-4 py-5 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--ft-success-soft)] text-[var(--ft-success)]">
                  <CheckCircle2 className="h-5 w-5" />
                </div>
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-base font-bold text-[var(--ft-text)]">
                      Lead Submitted Successfully
                    </h3>
                    <Badge variant="success">{submittedLead.lead_id}</Badge>
                  </div>
                  <p className="text-sm text-[var(--ft-text-muted)]">
                    Saved to <span className="font-semibold text-[var(--ft-text)]">{submittedLead.campaign_name}</span>{' '}
                    ({submittedLead.table_name})
                    {submittedLead.files.length > 0
                      ? ` with ${submittedLead.files.length} attached file(s).`
                      : '.'}
                  </p>
                </div>
              </div>
              <Button type="button" variant="primary" onClick={handleResetForm}>
                <RotateCcw className="mr-2 h-4 w-4" />
                Submit Another Lead
              </Button>
            </CardContent>
          </Card>
        ) : null}

        {/* Dynamic Lead Form */}
        {activeCampaign ? (
          formQuery.isLoading ? (
            <LoadingState label="Loading campaign form schema..." />
          ) : formQuery.isError ? (
            <ErrorState
              message={(formQuery.error as Error)?.message || 'Failed to load campaign form'}
            />
          ) : (
            <form onSubmit={handleSubmit} className="space-y-6">
              {/* Duplicate & Suppression Warnings */}
              {dupCheck && (dupCheck.suppression.suppressed || dupCheck.duplicates.length > 0) ? (
                <Card>
                  <CardContent className="space-y-3 py-4">
                    {dupCheck.suppression.suppressed ? (
                      <div className="flex items-start gap-2.5 rounded-[var(--ft-radius)] bg-[var(--ft-danger-soft)] p-3 text-sm text-[var(--ft-danger)]">
                        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
                        <div>
                          <div className="font-semibold">90-Day Client Domain Suppression</div>
                          <div>{dupCheck.suppression.reason}</div>
                        </div>
                      </div>
                    ) : null}
                    {dupCheck.duplicates.map((d) => (
                      <div
                        key={d.field_key}
                        className={`flex items-start gap-2.5 rounded-[var(--ft-radius)] p-3 text-sm ${
                          d.blocked
                            ? 'bg-[var(--ft-danger-soft)] text-[var(--ft-danger)]'
                            : 'bg-[var(--ft-warning-soft)] text-[var(--ft-warning)]'
                        }`}
                      >
                        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                        <div>
                          <div className="font-semibold">
                            {d.blocked ? 'Duplicate Limit Exceeded' : 'Duplicate Notice'} —{' '}
                            {d.field_label}
                          </div>
                          <div>{d.reason}</div>
                        </div>
                      </div>
                    ))}
                  </CardContent>
                </Card>
              ) : null}

              {submitError ? (
                <div className="flex items-start gap-2.5 rounded-[var(--ft-radius)] bg-[var(--ft-danger-soft)] p-4 text-sm text-[var(--ft-danger)]">
                  <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
                  <div>
                    <div className="font-semibold">Submission Rejected</div>
                    <div>{submitError}</div>
                  </div>
                </div>
              ) : null}

              <Card>
                <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <CardTitle className="text-base">2. Lead Details ({visibleFields.length} fields)</CardTitle>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleRunDuplicateCheck}
                    disabled={checkDupMutation.isPending}
                  >
                    <Sparkles className="mr-1.5 h-3.5 w-3.5" />
                    {checkDupMutation.isPending ? 'Checking...' : 'Check Duplicates & Suppression'}
                  </Button>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    {visibleFields.map((field) => {
                      const val = values[field.key] || '';
                      const isWide = field.type === 'textarea' || field.type === 'file';
                      const inputType =
                        field.type === 'email'
                          ? 'email'
                          : field.type === 'number'
                            ? 'number'
                            : field.type === 'date'
                              ? 'date'
                              : field.type === 'phone' || field.type === 'tel'
                                ? 'tel'
                                : field.type === 'url'
                                  ? 'url'
                                  : 'text';

                      return (
                        <div key={field.key} className={isWide ? 'md:col-span-2' : ''}>
                          <label
                            htmlFor={`field-${field.key}`}
                            className="mb-1.5 flex flex-wrap items-center gap-1.5 text-xs font-semibold text-[var(--ft-text)]"
                          >
                            <span>{field.label.replace(/\*+$/, '').trim()}</span>
                            {field.required ? (
                              <span className="text-[var(--ft-danger)]">*</span>
                            ) : null}
                            {field.duplicate_check ? (
                              <Badge variant="default">Dup Check</Badge>
                            ) : null}
                          </label>

                          {field.type === 'select' ? (
                            <Select
                              id={`field-${field.key}`}
                              value={val}
                              required={field.required}
                              onChange={(e) => handleFieldChange(field.key, e.target.value)}
                            >
                              <option value="">Select {field.label}...</option>
                              {(field.options || []).map((opt) => (
                                <option key={opt} value={opt}>
                                  {opt}
                                </option>
                              ))}
                            </Select>
                          ) : field.type === 'radio' ? (
                            <div className="flex flex-wrap gap-3 pt-1">
                              {(field.options || []).map((opt) => (
                                <label
                                  key={opt}
                                  className="inline-flex cursor-pointer items-center gap-2 rounded-[var(--ft-radius)] bg-[var(--ft-surface)] px-3 py-2 text-sm text-[var(--ft-text)] shadow-[var(--ft-shadow-sm)]"
                                >
                                  <input
                                    type="radio"
                                    name={`field-${field.key}`}
                                    value={opt}
                                    checked={val === opt}
                                    required={field.required}
                                    onChange={() => handleFieldChange(field.key, opt)}
                                    className="accent-[var(--ft-accent)]"
                                  />
                                  <span>{opt}</span>
                                </label>
                              ))}
                            </div>
                          ) : field.type === 'checkbox' ? (
                            field.options && field.options.length > 0 ? (
                              <div className="flex flex-wrap gap-3 pt-1">
                                {field.options.map((opt) => {
                                  const selected = val
                                    .split(',')
                                    .map((s) => s.trim())
                                    .filter(Boolean);
                                  const isChecked = selected.includes(opt);
                                  return (
                                    <label
                                      key={opt}
                                      className="inline-flex cursor-pointer items-center gap-2 text-sm text-[var(--ft-text)]"
                                    >
                                      <Checkbox
                                        checked={isChecked}
                                        onChange={(e) => {
                                          const next = e.target.checked
                                            ? [...selected, opt]
                                            : selected.filter((item) => item !== opt);
                                          handleFieldChange(field.key, next.join(', '));
                                        }}
                                      />
                                      <span>{opt}</span>
                                    </label>
                                  );
                                })}
                              </div>
                            ) : (
                              <label className="inline-flex cursor-pointer items-center gap-2 pt-1 text-sm text-[var(--ft-text)]">
                                <Checkbox
                                  checked={val === 'Yes' || val === 'true'}
                                  onChange={(e) =>
                                    handleFieldChange(field.key, e.target.checked ? 'Yes' : '')
                                  }
                                />
                                <span>{field.placeholder || 'Yes'}</span>
                              </label>
                            )
                          ) : field.type === 'textarea' ? (
                            <textarea
                              id={`field-${field.key}`}
                              rows={3}
                              value={val}
                              required={field.required}
                              placeholder={field.placeholder || `Enter ${field.label}`}
                              onChange={(e) => handleFieldChange(field.key, e.target.value)}
                              className="w-full rounded-[var(--ft-radius)] border border-[var(--ft-border-color)] bg-[var(--ft-surface)] px-3.5 py-2.5 text-sm text-[var(--ft-text)] shadow-[var(--ft-shadow-inset-sm)] outline-none transition focus:border-[var(--ft-accent)]"
                            />
                          ) : field.type === 'file' ? (
                            <div className="flex flex-col gap-2 rounded-[var(--ft-radius)] border border-dashed border-[var(--ft-border-color)] bg-[var(--ft-surface)] p-3 shadow-[var(--ft-shadow-inset-sm)] sm:flex-row sm:items-center sm:justify-between">
                              <div className="flex items-center gap-2 text-xs text-[var(--ft-text-muted)]">
                                <FileUp className="h-4 w-4 shrink-0 text-[var(--ft-accent)]" />
                                <span className="truncate">
                                  {fieldFiles[field.key]?.name ||
                                    'Max 15 MB (pdf, doc, docx, txt, csv, xls, xlsx, png, jpg, mp3, wav, m4a)'}
                                </span>
                              </div>
                              <input
                                id={`field-${field.key}`}
                                type="file"
                                required={field.required && !fieldFiles[field.key]}
                                accept=".pdf,.doc,.docx,.txt,.csv,.xls,.xlsx,.png,.jpg,.jpeg,.mp3,.wav,.m4a"
                                onChange={(e) =>
                                  setFieldFiles((prev) => ({
                                    ...prev,
                                    [field.key]: e.target.files?.[0] || null,
                                  }))
                                }
                                className="text-xs text-[var(--ft-text)] file:mr-2 file:rounded-lg file:border-0 file:bg-[var(--ft-primary-soft)] file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-[var(--ft-text)]"
                              />
                            </div>
                          ) : (
                            <Input
                              id={`field-${field.key}`}
                              type={inputType}
                              value={val}
                              required={field.required}
                              placeholder={field.placeholder || `Enter ${field.label}`}
                              onChange={(e) => handleFieldChange(field.key, e.target.value)}
                              onBlur={() => {
                                if (
                                  field.duplicate_check ||
                                  field.key.includes('domain') ||
                                  field.key.includes('website') ||
                                  field.key.includes('email')
                                ) {
                                  handleRunDuplicateCheck();
                                }
                              }}
                            />
                          )}

                          {field.help_text ? (
                            <p className="mt-1 text-xs text-[var(--ft-text-muted)]">
                              {field.help_text}
                            </p>
                          ) : null}
                        </div>
                      );
                    })}
                  </div>
                </CardContent>
              </Card>

              {/* Call Recording Upload Card */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-base">
                    <FileAudio className="h-4 w-4 text-[var(--ft-accent)]" />
                    <span>
                      3. Call Recording {activeCampaign.require_recording ? '(Required)' : '(Optional)'}
                    </span>
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="flex flex-col gap-3 rounded-[var(--ft-radius)] border border-dashed border-[var(--ft-border-color)] bg-[var(--ft-surface)] p-4 shadow-[var(--ft-shadow-inset-sm)] sm:flex-row sm:items-center sm:justify-between">
                    <div className="space-y-0.5">
                      <div className="text-sm font-medium text-[var(--ft-text)]">
                        {recordingFile ? recordingFile.name : 'Upload call recording audio'}
                      </div>
                      <div className="text-xs text-[var(--ft-text-muted)]">
                        Allowed formats: MP3, WAV, M4A, AAC, OGG — Maximum size: 50 MB
                      </div>
                    </div>
                    <input
                      id="lead-recording-input"
                      type="file"
                      accept=".mp3,.wav,.m4a,.aac,.ogg"
                      required={activeCampaign.require_recording && !recordingFile}
                      onChange={(e) => setRecordingFile(e.target.files?.[0] || null)}
                      className="text-xs text-[var(--ft-text)] file:mr-2 file:rounded-lg file:border-0 file:bg-[var(--ft-primary-soft)] file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-[var(--ft-text)]"
                    />
                  </div>
                </CardContent>
              </Card>

              {/* Submit Actions */}
              <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-end">
                <Button
                  type="button"
                  variant="ghost"
                  onClick={handleResetForm}
                  disabled={submitMutation.isPending}
                >
                  <RotateCcw className="mr-1.5 h-4 w-4" />
                  Clear Form
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  disabled={submitMutation.isPending}
                >
                  <Send className="mr-1.5 h-4 w-4" />
                  {submitMutation.isPending ? 'Submitting Lead...' : 'Submit Lead'}
                </Button>
              </div>
            </form>
          )
        ) : null}
      </div>
    </AppShell>
  );
}
