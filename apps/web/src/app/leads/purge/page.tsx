'use client';

import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  CheckCircle2,
  Database,
  RefreshCw,
  ShieldAlert,
  Trash2,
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
} from '@dfbridge/ui';
import { AppShell } from '@/components/app-shell';
import { ErrorState, LoadingState } from '@/components/ui-states';
import { useAuthUser } from '@/hooks/use-auth-user';
import { apiFetch, ApiError } from '@/lib/api-client';

interface PurgePreviewResponse {
  totalLeads: number;
  totalDynamicTables: number;
  dynamicTables: Array<{ tableName: string; rowCount: number }>;
  leadActivityCount: number;
  leadFilesCount: number;
  formSubmissionsCount: number;
  retainedCounts: {
    qa_audit_logs: number;
    call_transcripts: number;
    call_qa_analysis: number;
    campaign_delivery_files: number;
    lead_upload_runs: number;
    lead_upload_rejections: number;
  };
  fileSummary: {
    totalDbPaths: number;
    eligibleStorageFiles: number;
    protectedLegacyOrUnsafePaths: number;
  };
  previewSnapshotHash: string;
}

interface PurgeAuditRow {
  id: number;
  operation_id: string;
  operation_type: string;
  lead_ref: string | null;
  actor_role: string;
  reason: string;
  status: string;
  started_at: string;
  completed_at: string | null;
}

export default function LeadsPurgePage() {
  const queryClient = useQueryClient();
  const authQuery = useAuthUser();
  const user = authQuery.data?.user;

  const [reason, setReason] = useState('');
  const [confirmText, setConfirmText] = useState('');
  const [deleteFiles, setDeleteFiles] = useState(false);
  const [showFinalModal, setShowFinalModal] = useState(false);
  const [purgeError, setPurgeError] = useState<string | null>(null);
  const [purgeSuccess, setPurgeSuccess] = useState<string | null>(null);

  const previewQuery = useQuery({
    queryKey: ['leads', 'purge', 'preview'],
    queryFn: () => apiFetch<PurgePreviewResponse>('/leads/purge/preview'),
    enabled: Boolean(user),
  });

  const auditsQuery = useQuery({
    queryKey: ['leads', 'purge', 'audits'],
    queryFn: () => apiFetch<PurgeAuditRow[]>('/leads/purge/audits'),
    enabled: Boolean(user),
  });

  const purgeMutation = useMutation({
    mutationFn: () =>
      apiFetch<{ operationId: string; status: string }>('/leads/purge', {
        method: 'POST',
        body: JSON.stringify({
          confirmText,
          reason,
          deleteFiles,
          finalConfirmed: true,
          previewSnapshotHash: previewQuery.data?.previewSnapshotHash || '',
        }),
      }),
    onSuccess: (res) => {
      setShowFinalModal(false);
      setConfirmText('');
      setReason('');
      setPurgeError(null);
      setPurgeSuccess(`Global purge completed (${res.operationId} · ${res.status}).`);
      queryClient.invalidateQueries({ queryKey: ['leads', 'purge'] });
    },
    onError: (err) => {
      setShowFinalModal(false);
      setPurgeSuccess(null);
      if (err instanceof ApiError) setPurgeError(err.message);
      else setPurgeError((err as Error)?.message || 'Global purge failed');
    },
  });

  if (authQuery.isLoading || !user) {
    return (
      <div className="p-6">
        <LoadingState label="Loading lead purge console..." />
      </div>
    );
  }

  const preview = previewQuery.data;
  const audits = auditsQuery.data || [];

  return (
    <AppShell user={user}>
      <div className="space-y-6">
        <PageHeader
          title="Global Lead Purge"
          subtitle="Read-only dry-run preview, mandatory justification, typed confirmation, and durable audit trail."
          actions={
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => previewQuery.refetch()}
              disabled={previewQuery.isFetching}
            >
              <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
              Refresh Dry-Run
            </Button>
          }
        />

        {purgeSuccess ? (
          <div className="flex items-center gap-2 rounded-[var(--ft-radius)] bg-[var(--ft-success-soft)] p-3.5 text-sm text-[var(--ft-success)]">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{purgeSuccess}</span>
          </div>
        ) : null}

        {purgeError ? (
          <div className="flex items-center gap-2 rounded-[var(--ft-radius)] bg-[var(--ft-danger-soft)] p-3.5 text-sm text-[var(--ft-danger)]">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>{purgeError}</span>
          </div>
        ) : null}

        {previewQuery.isLoading ? (
          <LoadingState label="Running read-only dry-run count across core and dynamic lead tables..." />
        ) : previewQuery.isError ? (
          <ErrorState
            message={
              (previewQuery.error as Error)?.message ||
              'You do not have permission to view global lead purge.'
            }
          />
        ) : preview ? (
          <div className="grid gap-6 lg:grid-cols-12">
            <div className="space-y-6 lg:col-span-7">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-base">
                    <Database className="h-4 w-4 text-[var(--ft-primary)]" />
                    Dry-Run Target Counts (Will Be Removed)
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3 text-sm">
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                    <div className="rounded-[var(--ft-radius)] bg-[var(--ft-surface)] p-3 shadow-[var(--ft-shadow-inset-sm)]">
                      <div className="text-xs text-[var(--ft-text-muted)]">Core Leads</div>
                      <div className="mt-1 text-lg font-bold">{preview.totalLeads.toLocaleString()}</div>
                    </div>
                    <div className="rounded-[var(--ft-radius)] bg-[var(--ft-surface)] p-3 shadow-[var(--ft-shadow-inset-sm)]">
                      <div className="text-xs text-[var(--ft-text-muted)]">Dynamic Tables</div>
                      <div className="mt-1 text-lg font-bold">{preview.totalDynamicTables}</div>
                    </div>
                    <div className="rounded-[var(--ft-radius)] bg-[var(--ft-surface)] p-3 shadow-[var(--ft-shadow-inset-sm)]">
                      <div className="text-xs text-[var(--ft-text-muted)]">Form Submissions</div>
                      <div className="mt-1 text-lg font-bold">
                        {preview.formSubmissionsCount.toLocaleString()}
                      </div>
                    </div>
                    <div className="rounded-[var(--ft-radius)] bg-[var(--ft-surface)] p-3 shadow-[var(--ft-shadow-inset-sm)]">
                      <div className="text-xs text-[var(--ft-text-muted)]">Lead Files</div>
                      <div className="mt-1 text-lg font-bold">{preview.leadFilesCount.toLocaleString()}</div>
                    </div>
                    <div className="rounded-[var(--ft-radius)] bg-[var(--ft-surface)] p-3 shadow-[var(--ft-shadow-inset-sm)]">
                      <div className="text-xs text-[var(--ft-text-muted)]">Lead Activity</div>
                      <div className="mt-1 text-lg font-bold">
                        {preview.leadActivityCount.toLocaleString()}
                      </div>
                    </div>
                    <div className="rounded-[var(--ft-radius)] bg-[var(--ft-surface)] p-3 shadow-[var(--ft-shadow-inset-sm)]">
                      <div className="text-xs text-[var(--ft-text-muted)]">2.0 Eligible Files</div>
                      <div className="mt-1 text-lg font-bold">
                        {preview.fileSummary.eligibleStorageFiles.toLocaleString()}
                      </div>
                    </div>
                  </div>

                  <div className="rounded-[var(--ft-radius)] bg-[var(--ft-surface)] p-3 text-xs shadow-[var(--ft-shadow-inset-sm)]">
                    <div className="mb-1.5 font-semibold text-[var(--ft-text)]">
                      Retained Business & Compliance Records (Preserved)
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Badge variant="info">
                        QA Audit Logs: {preview.retainedCounts.qa_audit_logs.toLocaleString()}
                      </Badge>
                      <Badge variant="info">
                        Transcripts: {preview.retainedCounts.call_transcripts.toLocaleString()}
                      </Badge>
                      <Badge variant="info">
                        QA Analysis: {preview.retainedCounts.call_qa_analysis.toLocaleString()}
                      </Badge>
                      <Badge variant="default">
                        Delivery Files: {preview.retainedCounts.campaign_delivery_files}
                      </Badge>
                      <Badge variant="warning">
                        Protected Legacy/Unsafe Paths:{' '}
                        {preview.fileSummary.protectedLegacyOrUnsafePaths.toLocaleString()}
                      </Badge>
                    </div>
                  </div>

                  <div className="max-h-64 overflow-x-auto overflow-y-auto rounded-[var(--ft-radius)] border border-[var(--ft-border)]">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-[var(--ft-surface-solid)] text-[var(--ft-text-muted)]">
                        <tr>
                          <th className="px-3 py-2">Dynamic Campaign Table</th>
                          <th className="px-3 py-2 text-right">Rows</th>
                        </tr>
                      </thead>
                      <tbody>
                        {preview.dynamicTables.map((t) => (
                          <tr key={t.tableName} className="border-t border-[var(--ft-border)]">
                            <td className="px-3 py-1.5 font-mono">{t.tableName}</td>
                            <td className="px-3 py-1.5 text-right font-semibold">
                              {t.rowCount.toLocaleString()}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </CardContent>
              </Card>
            </div>

            <div className="space-y-6 lg:col-span-5">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-base text-[var(--ft-danger)]">
                    <ShieldAlert className="h-4 w-4" />
                    Execute Global Purge
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="rounded-[var(--ft-radius)] bg-[var(--ft-danger-soft)] p-3 text-xs text-[var(--ft-danger)]">
                    Irreversible operation. Removes all core leads, dynamic campaign lead rows,
                    submissions, file metadata, and activity history. Legacy PHP files are never
                    deleted.
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-[var(--ft-text-muted)]" htmlFor="purge-reason">
                      Mandatory Purge Reason
                    </label>
                    <Input
                      id="purge-reason"
                      name="purge_reason"
                      value={reason}
                      onChange={(e) => setReason(e.target.value)}
                      placeholder="Explain why global purge is being executed..."
                    />
                  </div>

                  <label className="flex items-center gap-2 text-xs text-[var(--ft-text)]">
                    <input
                      type="checkbox"
                      checked={deleteFiles}
                      onChange={(e) => setDeleteFiles(e.target.checked)}
                    />
                    Also delete eligible physical files in 2.0 storage
                  </label>

                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-[var(--ft-text-muted)]" htmlFor="purge-confirm">
                      Type <strong>DELETE ALL</strong> to confirm
                    </label>
                    <Input
                      id="purge-confirm"
                      name="purge_confirm"
                      value={confirmText}
                      onChange={(e) => setConfirmText(e.target.value)}
                      placeholder="DELETE ALL"
                      autoComplete="off"
                    />
                  </div>

                  <Button
                    type="button"
                    variant="danger"
                    className="w-full"
                    disabled={
                      purgeMutation.isPending ||
                      confirmText.trim().toUpperCase() !== 'DELETE ALL' ||
                      reason.trim().length < 3
                    }
                    onClick={() => setShowFinalModal(true)}
                  >
                    <Trash2 className="mr-1.5 h-4 w-4" />
                    Prepare Global Purge
                  </Button>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Durable Deletion Audit History</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2 text-xs">
                  {audits.length === 0 ? (
                    <div className="text-[var(--ft-text-muted)]">No purge/delete operations recorded.</div>
                  ) : (
                    audits.slice(0, 8).map((a) => (
                      <div
                        key={a.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--ft-radius)] bg-[var(--ft-surface)] px-3 py-2 shadow-[var(--ft-shadow-inset-sm)]"
                      >
                        <div>
                          <div className="font-semibold">
                            {a.operation_type} {a.lead_ref ? `(${a.lead_ref})` : ''}
                          </div>
                          <div className="text-[var(--ft-text-muted)]">{a.reason}</div>
                        </div>
                        <Badge variant={a.status === 'completed' ? 'success' : 'warning'}>
                          {a.status}
                        </Badge>
                      </div>
                    ))
                  )}
                </CardContent>
              </Card>
            </div>
          </div>
        ) : null}
      </div>

      {showFinalModal && preview ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="final-purge-dialog-title"
        >
          <Card className="w-full max-w-md">
            <CardHeader>
              <CardTitle id="final-purge-dialog-title" className="text-base text-[var(--ft-danger)]">
                Final Confirmation — Global Lead Purge
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 text-xs">
              <p>
                Confirm permanent purge of <strong>{preview.totalLeads.toLocaleString()}</strong>{' '}
                leads across <strong>{preview.totalDynamicTables}</strong> dynamic campaign tables.
              </p>
              <p className="text-[var(--ft-text-muted)]">Reason: {reason}</p>
              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setShowFinalModal(false)}
                  disabled={purgeMutation.isPending}
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  variant="danger"
                  size="sm"
                  disabled={purgeMutation.isPending}
                  onClick={() => purgeMutation.mutate()}
                >
                  {purgeMutation.isPending ? 'Purging...' : 'Confirm Global Purge'}
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      ) : null}
    </AppShell>
  );
}
