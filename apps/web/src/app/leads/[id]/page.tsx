'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  CheckCircle2,
  Download,
  FileAudio,
  FileText,
  Lock,
  Pencil,
  Save,
  ShieldAlert,
  Trash2,
  X,
} from 'lucide-react';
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
import { apiFetch, ApiError } from '@/lib/api-client';
import { LeadRecordingTranscriptPanel } from '@/components/qa/LeadRecordingTranscriptPanel';

interface LeadDetailResponse {
  lead: {
    id: number;
    lead_id: string;
    campaign_id: number;
    campaign_name: string;
    campaign_code: string | null;
    agent_id: number | null;
    agent_name: string | null;
    vendor_id: number | null;
    first_name: string;
    last_name: string;
    job_title: string;
    email: string;
    contact_phone: string;
    linkedin_link: string;
    company_name: string;
    company_size: string;
    industry: string;
    country: string;
    company_website: string;
    company_domain: string;
    company_linkedin: string;
    software_implementation_timeline: string;
    lead_comment: string;
    form_done: string;
    qa_status: string;
    qa_comment: string;
    qa_client_comment: string;
    qa_updated_at: string | null;
    client_delivery_status: string;
    lead_source: string;
    created_at: string | null;
    updated_at: string | null;
  };
  can_edit: boolean;
  form: {
    form_id: number;
    form_name: string;
    fields: Array<{
      key: string;
      label: string;
      type: string;
      required?: boolean;
      visible?: boolean;
      options?: string[];
    }>;
  } | null;
  submission: {
    id: number | null;
    submitted_at: string | null;
    data: Record<string, unknown>;
  };
  dynamic_data: Record<string, unknown> | null;
  files: Array<{
    id: number;
    field_id: string;
    is_recording: boolean;
    uploaded_at: string | null;
    download_url: string;
  }>;
  activities: Array<{
    id: number;
    action: string;
    actor_name: string;
    actor_role: string | null;
    created_at: string | null;
    meta: Record<string, unknown>;
  }>;
}

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1';

export default function LeadDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const authQuery = useAuthUser();
  const user = authQuery.data?.user;

  const leadId = params?.id || '';
  const initialEdit = searchParams.get('edit') === '1';

  const [isEditing, setIsEditing] = useState(initialEdit);
  const [formValues, setFormValues] = useState<Record<string, string>>({});
  const [newRecording, setNewRecording] = useState<File | null>(null);
  const [newFieldFiles, setNewFieldFiles] = useState<Record<string, File | null>>({});
  const [deleteFileIds, setDeleteFileIds] = useState<number[]>([]);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = useState<string | null>(null);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [deleteReason, setDeleteReason] = useState('');
  const [deletePhysicalFiles, setDeletePhysicalFiles] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const canDeleteLead = Boolean(
    user && ['admin', 'director', 'manager_director', 'operations_director'].includes(user.role),
  );

  const detailQuery = useQuery({
    queryKey: ['leads', 'detail', leadId],
    queryFn: () => apiFetch<LeadDetailResponse>(`/leads/${leadId}`),
    enabled: Boolean(user && leadId),
  });

  useEffect(() => {
    if (!detailQuery.data) return;
    const { lead, submission, form } = detailQuery.data;
    const init: Record<string, string> = {
      first_name: lead.first_name || '',
      last_name: lead.last_name || '',
      job_title: lead.job_title || '',
      email: lead.email || '',
      contact_phone: lead.contact_phone || '',
      linkedin_link: lead.linkedin_link || '',
      company_name: lead.company_name || '',
      company_size: lead.company_size || '',
      industry: lead.industry || '',
      country: lead.country || '',
      company_website: lead.company_website || '',
      company_linkedin: lead.company_linkedin || '',
      software_implementation_timeline: lead.software_implementation_timeline || '',
      lead_comment: lead.lead_comment || '',
    };
    for (const f of form?.fields ?? []) {
      if (!(f.key in init)) {
        const subVal = submission.data?.[f.key];
        init[f.key] = subVal !== undefined && subVal !== null ? String(subVal) : '';
      }
    }
    setFormValues(init);
    setDeleteFileIds([]);
    setNewRecording(null);
    setNewFieldFiles({});
  }, [detailQuery.data]);

  const updateMutation = useMutation({
    mutationFn: async () => {
      const fd = new FormData();
      fd.append('values', JSON.stringify(formValues));
      if (deleteFileIds.length > 0) {
        fd.append('deleteFileIds', JSON.stringify(deleteFileIds));
      }
      if (newRecording) {
        fd.append('recording', newRecording);
      }
      for (const [k, file] of Object.entries(newFieldFiles)) {
        if (file) fd.append(`file_${k}`, file);
      }
      return apiFetch<LeadDetailResponse>(`/leads/${leadId}`, {
        method: 'PATCH',
        body: fd,
      });
    },
    onSuccess: (updated) => {
      queryClient.setQueryData(['leads', 'detail', leadId], updated);
      setIsEditing(false);
      setSaveError(null);
      setSaveSuccess('Lead updated successfully across core and dynamic tables.');
    },
    onError: (err) => {
      setSaveSuccess(null);
      if (err instanceof ApiError) setSaveError(err.message);
      else setSaveError((err as Error)?.message || 'Failed to update lead');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: () =>
      apiFetch(`/leads/${leadId}`, {
        method: 'DELETE',
        body: JSON.stringify({
          confirmText: deleteConfirmText,
          reason: deleteReason,
          deleteFiles: deletePhysicalFiles,
        }),
      }),
    onSuccess: () => {
      setShowDeleteModal(false);
      queryClient.invalidateQueries({ queryKey: ['leads'] });
      router.push('/leads/my');
    },
    onError: (err) => {
      if (err instanceof ApiError) setDeleteError(err.message);
      else setDeleteError((err as Error)?.message || 'Failed to delete lead');
    },
  });

  if (authQuery.isLoading || !user) {
    return (
      <div className="p-6">
        <LoadingState label="Loading lead details..." />
      </div>
    );
  }

  const data = detailQuery.data;
  const lead = data?.lead;

  return (
    <AppShell user={user}>
      <div className="space-y-6">
        <PageHeader
          title={
            lead
              ? `${`${lead.first_name} ${lead.last_name}`.trim() || `Lead #${lead.id}`}`
              : 'Lead Details'
          }
          subtitle={
            lead
              ? `${lead.lead_id} · ${lead.campaign_name}${lead.campaign_code ? ` (${lead.campaign_code})` : ''}`
              : 'Inspect lead metadata, dynamic campaign fields, attachments & permitted edits.'
          }
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <Link href="/leads/my">
                <Button variant="outline" size="sm">
                  <ArrowLeft className="mr-1.5 h-3.5 w-3.5" />
                  Back to My Leads
                </Button>
              </Link>
              {data?.can_edit && !isEditing ? (
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  onClick={() => {
                    setIsEditing(true);
                    setSaveSuccess(null);
                    setSaveError(null);
                  }}
                >
                  <Pencil className="mr-1.5 h-3.5 w-3.5" />
                  Edit Lead
                </Button>
              ) : null}
              {lead && !data?.can_edit ? (
                <Badge variant="warning">
                  <Lock className="mr-1 h-3 w-3" />
                  Locked ({lead.qa_status})
                </Badge>
              ) : null}
              {lead && canDeleteLead ? (
                <Button
                  type="button"
                  variant="danger"
                  size="sm"
                  onClick={() => {
                    setDeleteError(null);
                    setDeleteConfirmText('');
                    setDeleteReason('');
                    setDeletePhysicalFiles(false);
                    setShowDeleteModal(true);
                  }}
                >
                  <Trash2 className="mr-1.5 h-3.5 w-3.5" />
                  Delete Lead
                </Button>
              ) : null}
            </div>
          }
        />

        {detailQuery.isLoading ? (
          <LoadingState label="Fetching lead record and dynamic table values..." />
        ) : detailQuery.isError ? (
          <ErrorState
            message={(detailQuery.error as Error)?.message || 'Unable to load lead details'}
          />
        ) : data && lead ? (
          <>
            {saveSuccess ? (
              <div className="flex items-center gap-2 rounded-[var(--ft-radius)] bg-[var(--ft-success-soft)] p-3.5 text-sm text-[var(--ft-success)]">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>{saveSuccess}</span>
              </div>
            ) : null}
            {saveError ? (
              <div className="flex items-center gap-2 rounded-[var(--ft-radius)] bg-[var(--ft-danger-soft)] p-3.5 text-sm text-[var(--ft-danger)]">
                <ShieldAlert className="h-4 w-4 shrink-0" />
                <span>{saveError}</span>
              </div>
            ) : null}

            {/* Summary Badges */}
            <Card>
              <CardContent className="flex flex-wrap items-center gap-2.5 py-4">
                <Badge variant="info">Ref: {lead.lead_id}</Badge>
                <Badge variant="default">QA: {lead.qa_status}</Badge>
                <Badge variant="default">Delivery: {lead.client_delivery_status}</Badge>
                <Badge variant="default">Form Done: {lead.form_done}</Badge>
                {lead.agent_name ? <Badge variant="default">Agent: {lead.agent_name}</Badge> : null}
              </CardContent>
            </Card>

            {/* Core & Dynamic Fields (View or Edit) */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!updateMutation.isPending) updateMutation.mutate();
              }}
              className="space-y-6"
            >
              <Card>
                <CardHeader className="flex flex-row items-center justify-between">
                  <CardTitle className="text-base">
                    {isEditing ? 'Edit Permitted Lead Fields' : 'Contact & Company Information'}
                  </CardTitle>
                  {isEditing ? (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setIsEditing(false)}
                    >
                      <X className="mr-1 h-3.5 w-3.5" />
                      Cancel
                    </Button>
                  ) : null}
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    {[
                      { key: 'first_name', label: 'First Name', required: true },
                      { key: 'last_name', label: 'Last Name', required: true },
                      { key: 'job_title', label: 'Job Title' },
                      { key: 'email', label: 'Email', type: 'email' },
                      { key: 'contact_phone', label: 'Contact Phone' },
                      { key: 'linkedin_link', label: 'LinkedIn URL' },
                      { key: 'company_name', label: 'Company Name' },
                      { key: 'company_size', label: 'Company Size' },
                      { key: 'industry', label: 'Industry' },
                      { key: 'country', label: 'Country' },
                      { key: 'company_website', label: 'Company Website' },
                      { key: 'company_linkedin', label: 'Company LinkedIn' },
                      {
                        key: 'software_implementation_timeline',
                        label: 'Implementation Timeline',
                      },
                    ].map((item) => (
                      <div key={item.key}>
                        <label className="mb-1 block text-xs font-semibold text-[var(--ft-text-muted)]">
                          {item.label}
                          {item.required && isEditing ? (
                            <span className="ml-1 text-[var(--ft-danger)]">*</span>
                          ) : null}
                        </label>
                        {isEditing ? (
                          <Input
                            type={item.type || 'text'}
                            required={item.required}
                            value={formValues[item.key] || ''}
                            onChange={(e) =>
                              setFormValues((prev) => ({
                                ...prev,
                                [item.key]: e.target.value,
                              }))
                            }
                          />
                        ) : (
                          <div className="rounded-[var(--ft-radius)] bg-[var(--ft-surface)] px-3 py-2 text-sm text-[var(--ft-text)] shadow-[var(--ft-shadow-inset-sm)]">
                            {formValues[item.key] || '—'}
                          </div>
                        )}
                      </div>
                    ))}

                    <div className="md:col-span-2">
                      <label className="mb-1 block text-xs font-semibold text-[var(--ft-text-muted)]">
                        Agent Comments
                      </label>
                      {isEditing ? (
                        <textarea
                          rows={3}
                          value={formValues.lead_comment || ''}
                          onChange={(e) =>
                            setFormValues((prev) => ({
                              ...prev,
                              lead_comment: e.target.value,
                            }))
                          }
                          className="w-full rounded-[var(--ft-radius)] border border-[var(--ft-border-color)] bg-[var(--ft-surface)] px-3.5 py-2.5 text-sm text-[var(--ft-text)] shadow-[var(--ft-shadow-inset-sm)] outline-none focus:border-[var(--ft-accent)]"
                        />
                      ) : (
                        <div className="rounded-[var(--ft-radius)] bg-[var(--ft-surface)] px-3 py-2 text-sm text-[var(--ft-text)] shadow-[var(--ft-shadow-inset-sm)]">
                          {lead.lead_comment || '—'}
                        </div>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Dynamic Form & Custom Fields */}
              {data.form && data.form.fields.length > 0 ? (
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">
                      Campaign Form Data ({data.form.form_name})
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                      {data.form.fields
                        .filter((f) => f.visible !== false)
                        .map((f) => {
                          const currentVal =
                            formValues[f.key] ??
                            (data.submission.data?.[f.key] !== undefined
                              ? String(data.submission.data[f.key])
                              : '');
                          return (
                            <div key={f.key}>
                              <label className="mb-1 block text-xs font-semibold text-[var(--ft-text-muted)]">
                                {f.label.replace(/\*+$/, '').trim()}
                                {f.required && isEditing ? (
                                  <span className="ml-1 text-[var(--ft-danger)]">*</span>
                                ) : null}
                              </label>
                              {isEditing && f.type === 'file' ? (
                                <input
                                  type="file"
                                  accept=".pdf,.doc,.docx,.txt,.csv,.xls,.xlsx,.png,.jpg,.jpeg,.mp3,.wav,.m4a"
                                  onChange={(e) =>
                                    setNewFieldFiles((prev) => ({
                                      ...prev,
                                      [f.key]: e.target.files?.[0] || null,
                                    }))
                                  }
                                  className="text-xs text-[var(--ft-text)]"
                                />
                              ) : isEditing && f.type === 'select' && f.options?.length ? (
                                <Select
                                  value={currentVal}
                                  required={f.required}
                                  onChange={(e) =>
                                    setFormValues((prev) => ({
                                      ...prev,
                                      [f.key]: e.target.value,
                                    }))
                                  }
                                >
                                  <option value="">Select {f.label}...</option>
                                  {f.options.map((opt) => (
                                    <option key={opt} value={opt}>
                                      {opt}
                                    </option>
                                  ))}
                                </Select>
                              ) : isEditing ? (
                                <Input
                                  required={f.required}
                                  value={currentVal}
                                  onChange={(e) =>
                                    setFormValues((prev) => ({
                                      ...prev,
                                      [f.key]: e.target.value,
                                    }))
                                  }
                                />
                              ) : (
                                <div className="rounded-[var(--ft-radius)] bg-[var(--ft-surface)] px-3 py-2 text-sm text-[var(--ft-text)] shadow-[var(--ft-shadow-inset-sm)]">
                                  {currentVal || '—'}
                                </div>
                              )}
                            </div>
                          );
                        })}
                    </div>
                  </CardContent>
                </Card>
              ) : null}

              {/* Attachments & Call Recordings */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">
                    Call Recordings & Attachments ({data.files.length})
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  {data.files.length === 0 ? (
                    <p className="text-sm text-[var(--ft-text-muted)]">
                      No recordings or attachments uploaded for this lead.
                    </p>
                  ) : (
                    data.files.map((file) => {
                      const markedDelete = deleteFileIds.includes(file.id);
                      return (
                        <div
                          key={file.id}
                          className={`flex flex-wrap items-center justify-between gap-2 rounded-[var(--ft-radius)] bg-[var(--ft-surface)] p-3 shadow-[var(--ft-shadow-sm)] ${
                            markedDelete ? 'opacity-50' : ''
                          }`}
                        >
                          <div className="flex items-center gap-2 text-sm">
                            {file.is_recording ? (
                              <FileAudio className="h-4 w-4 text-[var(--ft-accent)]" />
                            ) : (
                              <FileText className="h-4 w-4 text-[var(--ft-primary)]" />
                            )}
                            <span className="font-medium text-[var(--ft-text)]">
                              {file.field_id}
                            </span>
                            <span className="text-xs text-[var(--ft-text-muted)]">
                              #{file.id}
                            </span>
                          </div>
                          <div className="flex items-center gap-2">
                            <a
                              href={`${API_BASE.replace('/api/v1', '')}${file.download_url}`}
                              target="_blank"
                              rel="noreferrer"
                            >
                              <Button type="button" variant="outline" size="sm">
                                <Download className="mr-1 h-3.5 w-3.5" />
                                Download
                              </Button>
                            </a>
                            {isEditing ? (
                              <Button
                                type="button"
                                variant={markedDelete ? 'danger' : 'ghost'}
                                size="sm"
                                onClick={() =>
                                  setDeleteFileIds((prev) =>
                                    prev.includes(file.id)
                                      ? prev.filter((id) => id !== file.id)
                                      : [...prev, file.id],
                                  )
                                }
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </Button>
                            ) : null}
                          </div>
                        </div>
                      );
                    })
                  )}

                  {isEditing ? (
                    <div className="pt-2">
                      <label className="mb-1 block text-xs font-semibold text-[var(--ft-text-muted)]">
                        Upload New / Replacement Call Recording (MP3, WAV, M4A, AAC, OGG — max 50 MB)
                      </label>
                      <input
                        type="file"
                        accept=".mp3,.wav,.m4a,.aac,.ogg"
                        onChange={(e) => setNewRecording(e.target.files?.[0] || null)}
                        className="text-xs text-[var(--ft-text)]"
                      />
                    </div>
                  ) : null}
                </CardContent>
              </Card>

              {isEditing ? (
                <div className="flex justify-end gap-3">
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => setIsEditing(false)}
                    disabled={updateMutation.isPending}
                  >
                    Cancel
                  </Button>
                  <Button type="submit" variant="primary" disabled={updateMutation.isPending}>
                    <Save className="mr-1.5 h-4 w-4" />
                    {updateMutation.isPending ? 'Saving Changes...' : 'Save Changes'}
                  </Button>
                </div>
              ) : null}
            </form>

            {/* Activity History (Only shown when permitted by legacy rules) */}
            {data.activities.length > 0 ? (
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">
                    Lead Activity Timeline ({data.activities.length})
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-2.5">
                  {data.activities.map((act) => (
                    <div
                      key={act.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--ft-radius)] bg-[var(--ft-surface)] px-3.5 py-2.5 text-xs shadow-[var(--ft-shadow-inset-sm)]"
                    >
                      <div>
                        <span className="font-semibold text-[var(--ft-text)]">{act.action}</span>{' '}
                        <span className="text-[var(--ft-text-muted)]">by {act.actor_name}</span>
                      </div>
                      <span className="text-[var(--ft-text-muted)]">{act.created_at || '—'}</span>
                    </div>
                  ))}
                </CardContent>
              </Card>
            ) : null}
          </>
        ) : null}
      </div>

      {showDeleteModal && lead ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-lead-dialog-title"
        >
          <Card className="w-full max-w-md">
            <CardHeader>
              <CardTitle id="delete-lead-dialog-title" className="flex items-center gap-2 text-base text-[var(--ft-danger)]">
                <ShieldAlert className="h-4 w-4" />
                Permanently Delete Lead
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="rounded-[var(--ft-radius)] bg-[var(--ft-danger-soft)] p-3 text-xs text-[var(--ft-danger)]">
                This action is irreversible. Lead <strong>{lead.lead_id}</strong> and its activity,
                submissions, and attachment metadata will be permanently deleted. Historical QA audit
                and transcript evidence remain preserved with a durable deletion tombstone.
              </div>

              {deleteError ? (
                <div className="rounded-[var(--ft-radius)] bg-[var(--ft-danger-soft)] p-2.5 text-xs text-[var(--ft-danger)]">
                  {deleteError}
                </div>
              ) : null}

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[var(--ft-text-muted)]" htmlFor="delete-reason">
                  Deletion Reason (required)
                </label>
                <Input
                  id="delete-reason"
                  name="delete_reason"
                  value={deleteReason}
                  onChange={(e) => setDeleteReason(e.target.value)}
                  placeholder="State why this lead is being deleted..."
                />
              </div>

              <label className="flex items-center gap-2 text-xs text-[var(--ft-text)]">
                <input
                  type="checkbox"
                  checked={deletePhysicalFiles}
                  onChange={(e) => setDeletePhysicalFiles(e.target.checked)}
                />
                Also delete uploaded recording and lead files (2.0 storage only)
              </label>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[var(--ft-text-muted)]" htmlFor="delete-confirm-text">
                  Type <strong>DELETE</strong> to confirm
                </label>
                <Input
                  id="delete-confirm-text"
                  name="delete_confirm_text"
                  value={deleteConfirmText}
                  onChange={(e) => setDeleteConfirmText(e.target.value)}
                  placeholder="DELETE"
                  autoComplete="off"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setShowDeleteModal(false)}
                  disabled={deleteMutation.isPending}
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  variant="danger"
                  size="sm"
                  disabled={
                    deleteMutation.isPending ||
                    deleteConfirmText.trim().toUpperCase() !== 'DELETE' ||
                    deleteReason.trim().length < 3
                  }
                  onClick={() => deleteMutation.mutate()}
                >
                  {deleteMutation.isPending ? 'Deleting...' : 'Confirm Delete'}
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      ) : null}
      <LeadRecordingTranscriptPanel leadId={Number(leadId)} />
    </AppShell>
  );
}
