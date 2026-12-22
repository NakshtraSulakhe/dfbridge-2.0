'use client';

import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Copy, Lock, Plus, Trash2 } from 'lucide-react';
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
} from '@dfbridge/ui';
import { AppShell } from '@/components/app-shell';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui-states';
import { useAuthUser } from '@/hooks/use-auth-user';
import { apiFetch } from '@/lib/api-client';

const FIELD_TYPES = [
  'text',
  'email',
  'phone',
  'number',
  'date',
  'textarea',
  'select',
  'radio',
  'checkbox',
  'file',
];

interface FieldDraft {
  key: string;
  label: string;
  type: string;
  required: boolean;
  visible: boolean;
  options: string;
  duplicate_check: boolean;
  accepted_duplicates: string;
}

export default function FormsBuilderPage() {
  const auth = useAuthUser();
  const qc = useQueryClient();
  const user = auth.data?.user;

  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [formName, setFormName] = useState('');
  const [fields, setFields] = useState<FieldDraft[]>([]);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const [assignOpen, setAssignOpen] = useState(false);
  const [assignCampaignId, setAssignCampaignId] = useState('');

  const listQuery = useQuery({
    queryKey: ['forms', 'list'],
    queryFn: () => apiFetch<Array<Record<string, unknown>>>('/forms'),
    enabled: !!user,
  });

  const detailQuery = useQuery({
    queryKey: ['forms', 'detail', selectedId],
    queryFn: () =>
      apiFetch<{
        form: {
          id: number;
          name: string;
          fingerprint: string;
          schema: { fields: Array<Record<string, unknown>> };
        };
        assignedCampaigns: Array<{ campaignId: number; campaignName: string; status: string }>;
        isLiveLocked: boolean;
      }>(`/forms/${selectedId}`),
    enabled: !!user && selectedId !== null && selectedId > 0,
  });

  const campaignsQuery = useQuery({
    queryKey: ['campaigns', 'assign-options'],
    queryFn: () =>
      apiFetch<{ items: Array<{ id: number; name: string; code: string }> }>('/campaigns?perPage=100'),
    enabled: !!user && assignOpen,
  });

  const loadFormIntoEditor = async (id: number) => {
    setSelectedId(id);
    setMsg(null);
    setErr(null);
    const data = await apiFetch<{
      form: { id: number; name: string; schema: { fields: Array<Record<string, unknown>> } };
    }>(`/forms/${id}`);
    setFormName(data.form.name);
    setFields(
      (data.form.schema.fields || []).map((f) => ({
        key: String(f.key || ''),
        label: String(f.label || ''),
        type: String(f.type || 'text'),
        required: Boolean(f.required),
        visible: f.visible === undefined ? true : Boolean(f.visible),
        options: Array.isArray(f.options) ? f.options.join(', ') : '',
        duplicate_check: Boolean(f.duplicate_check),
        accepted_duplicates: String(f.accepted_duplicates ?? 1),
      })),
    );
  };

  const buildPayload = () => ({
    name: formName,
    schema: {
      fields: fields.map((f) => ({
        key: f.key,
        label: f.label,
        type: f.type,
        required: f.required,
        visible: f.visible,
        ...(f.options.trim()
          ? { options: f.options.split(',').map((o) => o.trim()).filter(Boolean) }
          : {}),
        ...(f.duplicate_check
          ? { duplicate_check: true, accepted_duplicates: Number(f.accepted_duplicates || 1) }
          : {}),
      })),
    },
  });

  const saveMut = useMutation({
    mutationFn: () =>
      apiFetch<{ id: number }>(selectedId ? `/forms/${selectedId}` : '/forms', {
        method: selectedId ? 'PATCH' : 'POST',
        body: JSON.stringify(buildPayload()),
      }),
    onSuccess: (res) => {
      setErr(null);
      setMsg(selectedId ? 'Form updated.' : `Form #${res.id} created/reused.`);
      setSelectedId(res.id);
      qc.invalidateQueries({ queryKey: ['forms'] });
    },
    onError: (e: Error) => setErr(e.message),
  });

  const copyMut = useMutation({
    mutationFn: () => {
      const nonce = Math.random().toString(36).slice(2) + Date.now().toString(36);
      return apiFetch<{ id: number }>(`/forms/${selectedId}/copy`, {
        method: 'POST',
        body: JSON.stringify({ newName: `${formName} Copy`, copyNonce: nonce }),
      });
    },
    onSuccess: (res) => {
      setMsg(`Editable copy #${res.id} created.`);
      setErr(null);
      qc.invalidateQueries({ queryKey: ['forms'] });
      loadFormIntoEditor(res.id);
    },
    onError: (e: Error) => setErr(e.message),
  });

  const assignMut = useMutation({
    mutationFn: () =>
      apiFetch<{ tableName: string; addedColumns: string[] }>(`/forms/${selectedId}/assign`, {
        method: 'POST',
        body: JSON.stringify({ campaignId: Number(assignCampaignId) }),
      }),
    onSuccess: (res) => {
      setAssignOpen(false);
      setErr(null);
      setMsg(`Form assigned. Dynamic table ${res.tableName} verified (${res.addedColumns.length} columns added).`);
      qc.invalidateQueries({ queryKey: ['forms'] });
    },
    onError: (e: Error) => setErr(e.message),
  });

  if (auth.isLoading) return <LoadingState label="Loading Form Builder..." />;
  if (!user) return null;

  const isLocked = Boolean(detailQuery.data?.isLiveLocked);

  return (
    <AppShell user={user}>
      <div className="min-w-0 w-full max-w-full space-y-5">
        <PageHeader
          title="Dynamic Form Builder"
          subtitle="Manage campaign lead forms, SHA-256 deduplication, Live-campaign locks, and dynamic lead tables"
          actions={
            <Button
              variant="primary"
              size="sm"
              onClick={() => {
                setSelectedId(null);
                setFormName('');
                setFields([
                  {
                    key: 'email',
                    label: 'Work Email',
                    type: 'email',
                    required: true,
                    visible: true,
                    options: '',
                    duplicate_check: true,
                    accepted_duplicates: '1',
                  },
                ]);
                setMsg(null);
                setErr(null);
              }}
            >
              <Plus className="h-3.5 w-3.5" />
              New Form
            </Button>
          }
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

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Forms List */}
          <Card className="lg:col-span-5">
            <CardHeader>
              <CardTitle>Saved Forms ({listQuery.data?.length ?? 0})</CardTitle>
            </CardHeader>
            <CardContent>
              {listQuery.isLoading ? (
                <LoadingState />
              ) : listQuery.isError ? (
                <ErrorState message="Failed to load forms." />
              ) : !listQuery.data?.length ? (
                <EmptyState title="No forms yet" description="Create a dynamic lead form." />
              ) : (
                <div className="space-y-2 max-h-[540px] overflow-y-auto">
                  {listQuery.data.map((f) => (
                    <button
                      key={String(f.id)}
                      type="button"
                      onClick={() => loadFormIntoEditor(Number(f.id))}
                      style={{ borderRadius: 'var(--ft-radius-sm)' }}
                      className={`w-full border px-3 py-2 text-left text-xs transition-colors cursor-pointer ${
                        selectedId === Number(f.id)
                          ? 'border-[var(--ft-accent)] bg-[var(--ft-accent-soft)]'
                          : 'border-[var(--ft-border-color)] hover:bg-[var(--ft-primary-soft)]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-[var(--ft-text)]">{String(f.name)}</span>
                        <div className="flex items-center gap-1">
                          {Boolean(f.isLiveLocked) && (
                            <Badge variant="warning">
                              <Lock className="mr-1 inline h-3 w-3" />
                              Live Locked
                            </Badge>
                          )}
                          <Badge variant="default">{String(f.fieldCount)} fields</Badge>
                        </div>
                      </div>
                      <div className="mt-1 text-[11px] text-[var(--ft-text-muted)]">
                        Assigned to {String(f.assignedCount ?? 0)} campaigns
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Form Editor */}
          <Card className="lg:col-span-7">
            <CardHeader>
              <CardTitle>{selectedId ? `Edit Form #${selectedId}` : 'Create Form'}</CardTitle>
              <div className="flex flex-wrap gap-2">
                {selectedId && isLocked && (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    loading={copyMut.isPending}
                    onClick={() => copyMut.mutate()}
                  >
                    <Copy className="h-3.5 w-3.5" />
                    Create Editable Copy
                  </Button>
                )}
                {selectedId && (
                  <Button type="button" size="sm" variant="outline" onClick={() => setAssignOpen(true)}>
                    Assign to Campaign
                  </Button>
                )}
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              {isLocked && (
                <div
                  style={{ borderRadius: 'var(--ft-radius-sm)' }}
                  className="border border-[var(--ft-warning)]/40 bg-[var(--ft-warning-soft)] px-3 py-2 text-xs text-[var(--ft-warning)]"
                >
                  This form is assigned to a Live campaign. Structural changes (keys, types, visibility, required) are locked. Use &quot;Create Editable Copy&quot; to fork.
                </div>
              )}

              <Input
                label="Form Name *"
                value={formName}
                onChange={(e) => setFormName(e.target.value)}
                placeholder="Enterprise BANT Lead Form"
              />

              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold">Schema Fields ({fields.length})</span>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={isLocked}
                    onClick={() =>
                      setFields((prev) => [
                        ...prev,
                        {
                          key: '',
                          label: '',
                          type: 'text',
                          required: false,
                          visible: true,
                          options: '',
                          duplicate_check: false,
                          accepted_duplicates: '1',
                        },
                      ])
                    }
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add Field
                  </Button>
                </div>

                {fields.map((fld, idx) => (
                  <div
                    key={idx}
                    style={{ borderRadius: 'var(--ft-radius-sm)' }}
                    className="space-y-2 border border-[var(--ft-border-color)] p-3"
                  >
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                      <Input
                        label="Key (snake_case)"
                        disabled={isLocked}
                        value={fld.key}
                        onChange={(e) =>
                          setFields((prev) =>
                            prev.map((item, i) => (i === idx ? { ...item, key: e.target.value } : item)),
                          )
                        }
                      />
                      <Input
                        label="Label"
                        value={fld.label}
                        onChange={(e) =>
                          setFields((prev) =>
                            prev.map((item, i) => (i === idx ? { ...item, label: e.target.value } : item)),
                          )
                        }
                      />
                      <Select
                        label="Type"
                        disabled={isLocked}
                        value={fld.type}
                        onChange={(e) =>
                          setFields((prev) =>
                            prev.map((item, i) => (i === idx ? { ...item, type: e.target.value } : item)),
                          )
                        }
                        options={FIELD_TYPES.map((t) => ({ value: t, label: t }))}
                      />
                    </div>

                    {['select', 'radio', 'checkbox'].includes(fld.type) && (
                      <Input
                        label="Options (comma-separated)"
                        value={fld.options}
                        onChange={(e) =>
                          setFields((prev) =>
                            prev.map((item, i) => (i === idx ? { ...item, options: e.target.value } : item)),
                          )
                        }
                      />
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                      <div className="flex flex-wrap items-center gap-4">
                        <Checkbox
                          label="Required"
                          disabled={isLocked}
                          checked={fld.required}
                          onChange={(e) =>
                            setFields((prev) =>
                              prev.map((item, i) =>
                                i === idx ? { ...item, required: e.target.checked } : item,
                              ),
                            )
                          }
                        />
                        <Checkbox
                          label="Visible"
                          disabled={isLocked}
                          checked={fld.visible}
                          onChange={(e) =>
                            setFields((prev) =>
                              prev.map((item, i) =>
                                i === idx ? { ...item, visible: e.target.checked } : item,
                              ),
                            )
                          }
                        />
                        <Checkbox
                          label="Duplicate Check"
                          checked={fld.duplicate_check}
                          onChange={(e) =>
                            setFields((prev) =>
                              prev.map((item, i) =>
                                i === idx ? { ...item, duplicate_check: e.target.checked } : item,
                              ),
                            )
                          }
                        />
                        {fld.duplicate_check && (
                          <div className="w-28">
                            <Input
                              label="Limit"
                              type="number"
                              min={1}
                              value={fld.accepted_duplicates}
                              onChange={(e) =>
                                setFields((prev) =>
                                  prev.map((item, i) =>
                                    i === idx ? { ...item, accepted_duplicates: e.target.value } : item,
                                  ),
                                )
                              }
                            />
                          </div>
                        )}
                      </div>
                      {!isLocked && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => setFields((prev) => prev.filter((_, i) => i !== idx))}
                        >
                          <Trash2 className="h-4 w-4 text-[var(--ft-danger)]" />
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex justify-end pt-2">
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  loading={saveMut.isPending}
                  onClick={() => saveMut.mutate()}
                >
                  Save Form
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>

        <Modal open={assignOpen} onClose={() => setAssignOpen(false)} title="Assign Form to Campaign">
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              assignMut.mutate();
            }}
          >
            <Select
              label="Campaign"
              required
              value={assignCampaignId}
              onChange={(e) => setAssignCampaignId(e.target.value)}
              options={[
                { value: '', label: '-- Select Campaign --' },
                ...(campaignsQuery.data?.items || []).map((c) => ({
                  value: String(c.id),
                  label: `${c.code} — ${c.name}`,
                })),
              ]}
            />
            <div className="flex justify-end gap-2">
              <Button type="button" variant="ghost" size="sm" onClick={() => setAssignOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" size="sm" loading={assignMut.isPending}>
                Assign &amp; Sync Dynamic Table
              </Button>
            </div>
          </form>
        </Modal>
      </div>
    </AppShell>
  );
}
