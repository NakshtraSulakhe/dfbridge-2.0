'use client';

import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { FileAudio, MessageSquare, Plus, Save, Sparkles } from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Input,
  Textarea,
} from '@dfbridge/ui';
import { apiFetch } from '@/lib/api-client';

interface RecordingItem {
  id: number;
  lead_id: number;
  field_id: string;
  filename: string;
  ext: string;
  uploaded_at: string;
}

interface TranscriptSegment {
  id: number;
  recording_id: number;
  speaker: string;
  start_sec: number;
  end_sec: number;
  transcript_text: string;
  confidence: number | null;
  qa_comment: string | null;
  created_at: string;
}

interface TranscriptsResponse {
  leadId: number;
  recordings: RecordingItem[];
  transcripts: TranscriptSegment[];
  analysis: any[];
}

function formatSec(sec: number): string {
  const total = Math.max(0, Math.floor(sec));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function LeadRecordingTranscriptPanel({ leadId }: { leadId: number }) {
  const queryClient = useQueryClient();
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editComment, setEditComment] = useState('');
  const [showAddForm, setShowAddForm] = useState(false);
  const [selectedRecordingId, setSelectedRecordingId] = useState<number | null>(null);
  const [speaker, setSpeaker] = useState('Agent');
  const [startSec, setStartSec] = useState('0');
  const [endSec, setEndSec] = useState('5');
  const [transcriptText, setTranscriptText] = useState('');
  const [qaComment, setQaComment] = useState('');
  const [aiStatusMsg, setAiStatusMsg] = useState<string | null>(null);
  const [aiPreview, setAiPreview] = useState<string | null>(null);
  const [formattedPreview, setFormattedPreview] = useState<string | null>(null);
  const [aiAnalysis, setAiAnalysis] = useState<any | null>(null);

  const { data: aiConfig } = useQuery<{
    speechToText: { configured: boolean; status: string; language: string; model: string };
    gemini: { configured: boolean; maskedKey: string; formattingModel: string };
    configured: boolean;
  }>({
    queryKey: ['qa-ai-config'],
    queryFn: () => apiFetch('/qa/ai/config'),
    retry: false,
  });

  const transcribeMutation = useMutation({
    mutationFn: (recordingId: number) =>
      apiFetch<any>(`/qa/leads/${leadId}/recordings/${recordingId}/transcribe`, {
        method: 'POST',
      }),
    onSuccess: (res) => {
      if (!res?.configured) {
        setAiStatusMsg(res?.message || 'Gemini API key is not configured.');
        setAiPreview(null);
      } else {
        setAiStatusMsg(null);
        setAiPreview(res?.filteredTranscript || res?.rawTranscript || '');
      }
    },
    onError: (err: any) => {
      setAiStatusMsg(err?.message || 'AI transcription failed.');
    },
  });

  const { data, isLoading, isError } = useQuery<TranscriptsResponse>({
    queryKey: ['qa-lead-transcripts', leadId],
    queryFn: () => apiFetch<TranscriptsResponse>(`/qa/leads/${leadId}/transcripts`),
    enabled: Number.isFinite(leadId) && leadId > 0,
    retry: false,
  });

  const updateMutation = useMutation({
    mutationFn: ({ segmentId, qa_comment }: { segmentId: number; qa_comment: string | null }) =>
      apiFetch(`/qa/leads/${leadId}/transcripts/${segmentId}`, {
        method: 'PATCH',
        body: JSON.stringify({ qa_comment }),
      }),
    onSuccess: () => {
      setEditingId(null);
      queryClient.invalidateQueries({ queryKey: ['qa-lead-transcripts', leadId] });
    },
  });

  const createMutation = useMutation({
    mutationFn: (payload: {
      recording_id: number;
      speaker: string;
      start_sec: number;
      end_sec: number;
      transcript_text: string;
      qa_comment?: string | null;
    }) =>
      apiFetch(`/qa/leads/${leadId}/transcripts`, {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    onSuccess: () => {
      setShowAddForm(false);
      setTranscriptText('');
      setQaComment('');
      queryClient.invalidateQueries({ queryKey: ['qa-lead-transcripts', leadId] });
    },
  });

  const formatMutation = useMutation({
    mutationFn: (raw_text: string) =>
      apiFetch<any>(`/qa/leads/${leadId}/transcripts/format`, {
        method: 'POST',
        body: JSON.stringify({ raw_text }),
      }),
    onSuccess: (res) => {
      if (!res?.configured) {
        setAiStatusMsg(res?.message || 'Gemini API key is not configured.');
      } else {
        setAiStatusMsg(null);
      }
      if (res?.formattedText || res?.filteredText) {
        setFormattedPreview(res.formattedText || res.filteredText);
      }
    },
    onError: (err: any) => {
      setAiStatusMsg(err?.message || 'Transcript formatting failed.');
    },
  });

  const analyzeMutation = useMutation({
    mutationFn: ({ recording_id, transcript_text }: { recording_id: number; transcript_text: string }) =>
      apiFetch<any>(`/qa/leads/${leadId}/transcripts/analyze`, {
        method: 'POST',
        body: JSON.stringify({ recording_id, transcript_text }),
      }),
    onSuccess: (res) => {
      if (!res?.configured) {
        setAiStatusMsg(res?.message || 'Gemini API key is not configured.');
        setAiAnalysis(null);
      } else {
        setAiStatusMsg(null);
        setAiAnalysis(res?.analysis ?? null);
      }
    },
    onError: (err: any) => {
      setAiStatusMsg(err?.message || 'AI QA analysis failed.');
    },
  });

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <FileAudio className="h-4 w-4" />
            Recording Playback &amp; Transcript Review
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-[var(--ft-text-muted)]">Loading recording and transcript data…</p>
        </CardContent>
      </Card>
    );
  }

  if (isError || !data) {
    return null;
  }

  const recordings = data.recordings ?? [];
  const transcripts = data.transcripts ?? [];
  const apiBase = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1';

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
        <CardTitle className="flex items-center gap-2 text-base">
          <FileAudio className="h-4 w-4" />
          Recording Playback &amp; Transcript Review
        </CardTitle>
        {recordings.length > 0 && (
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              setSelectedRecordingId(recordings[0].id);
              setShowAddForm((v) => !v);
            }}
          >
            <Plus className="mr-1 h-3.5 w-3.5" />
            Add Manual Segment
          </Button>
        )}
      </CardHeader>
      <CardContent className="space-y-5">
        {recordings.length === 0 ? (
          <div className="rounded-[var(--ft-radius)] border border-[var(--ft-border)] p-4 text-sm text-[var(--ft-text-muted)]">
            No call recording attached to this lead.
          </div>
        ) : (
          <div className="space-y-4">
            {recordings.map((rec) => (
              <div
                key={rec.id}
                className="space-y-2 rounded-[var(--ft-radius)] border border-[var(--ft-border)] p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium text-[var(--ft-text)]">{rec.filename}</span>
                    <Badge variant="default">{rec.ext.toUpperCase() || 'AUDIO'}</Badge>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs text-[var(--ft-text-muted)]">
                      Uploaded: {rec.uploaded_at ? new Date(rec.uploaded_at).toLocaleString() : '—'}
                    </span>
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={transcribeMutation.isPending}
                      onClick={() => transcribeMutation.mutate(rec.id)}
                    >
                      <Sparkles className="mr-1 h-3.5 w-3.5" />
                      {transcribeMutation.isPending ? 'Transcribing…' : 'Transcribe (Google STT)'}
                    </Button>
                  </div>
                </div>
                <audio
                  controls
                  preload="metadata"
                  crossOrigin="use-credentials"
                  className="w-full"
                  src={`${apiBase}/qa/leads/${leadId}/recordings/${rec.id}/stream`}
                >
                  Your browser does not support audio playback.
                </audio>
              </div>
            ))}
          </div>
        )}

        {aiConfig && (!aiConfig.speechToText?.configured || !aiConfig.gemini?.configured) && (
          <div className="rounded-[var(--ft-radius)] border border-[var(--ft-border)] px-3 py-2 text-xs text-[var(--ft-text-muted)]">
            Google STT: <span className="font-semibold">{aiConfig.speechToText?.configured ? 'Ready' : 'Missing Configuration'}</span>
            {' · '}
            Gemini: <span className="font-semibold">{aiConfig.gemini?.configured ? 'Ready' : 'Missing Configuration'}</span>
            {' '} (manual transcript &amp; playback remain active).
          </div>
        )}

        {aiStatusMsg && (
          <div className="rounded-[var(--ft-radius)] border border-[var(--ft-border)] px-3 py-2 text-xs text-[var(--ft-text-muted)]">
            {aiStatusMsg}
          </div>
        )}

        {aiPreview && (
          <div className="space-y-2 rounded-[var(--ft-radius)] border border-[var(--ft-border)] p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-semibold text-[var(--ft-text)]">Original / STT Transcript Preview</div>
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={formatMutation.isPending}
                  onClick={() => formatMutation.mutate(aiPreview)}
                >
                  {formatMutation.isPending ? 'Formatting…' : 'Format Transcript (Gemini)'}
                </Button>
                {recordings[0] && (
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={analyzeMutation.isPending}
                    onClick={() =>
                      analyzeMutation.mutate({
                        recording_id: recordings[0].id,
                        transcript_text: formattedPreview || aiPreview,
                      })
                    }
                  >
                    {analyzeMutation.isPending ? 'Analyzing…' : 'Generate QA Analysis (Gemini)'}
                  </Button>
                )}
              </div>
            </div>
            <p className="whitespace-pre-wrap text-sm text-[var(--ft-text)]">{aiPreview}</p>
          </div>
        )}

        {formattedPreview && (
          <div className="space-y-1 rounded-[var(--ft-radius)] border border-[var(--ft-border)] p-3">
            <div className="text-xs font-semibold text-[var(--ft-text)]">Formatted Transcript Preview (Gemini)</div>
            <p className="whitespace-pre-wrap text-sm text-[var(--ft-text)]">{formattedPreview}</p>
          </div>
        )}

        {aiAnalysis && (
          <div className="space-y-2 rounded-[var(--ft-radius)] border border-[var(--ft-border)] p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-semibold text-[var(--ft-text)]">AI QA Analysis (Requires Human Review)</div>
              <Badge variant="default">Score: {aiAnalysis.qa_score ?? 0}/100</Badge>
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs text-[var(--ft-text-muted)] sm:grid-cols-4">
              <span>Greeting: {aiAnalysis.greeting_flag ? 'Yes' : 'No'}</span>
              <span>Pitch: {aiAnalysis.pitch_flag ? 'Yes' : 'No'}</span>
              <span>Objection: {aiAnalysis.objection_flag ? 'Yes' : 'No'}</span>
              <span>Interest: {aiAnalysis.interest_level || '—'}</span>
            </div>
            {aiAnalysis.remarks && <p className="text-xs text-[var(--ft-text)]">{aiAnalysis.remarks}</p>}
          </div>
        )}

        {showAddForm && recordings.length > 0 && (
          <div className="space-y-3 rounded-[var(--ft-radius)] border border-[var(--ft-border)] p-4">
            <div className="text-sm font-semibold text-[var(--ft-text)]">Add Manual Transcript Segment</div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs text-[var(--ft-text-muted)]">Speaker</label>
                <Input value={speaker} onChange={(e) => setSpeaker(e.target.value)} maxLength={12} />
              </div>
              <div>
                <label className="mb-1 block text-xs text-[var(--ft-text-muted)]">Start (sec)</label>
                <Input
                  type="number"
                  min="0"
                  step="0.1"
                  value={startSec}
                  onChange={(e) => setStartSec(e.target.value)}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-[var(--ft-text-muted)]">End (sec)</label>
                <Input
                  type="number"
                  min="0"
                  step="0.1"
                  value={endSec}
                  onChange={(e) => setEndSec(e.target.value)}
                />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs text-[var(--ft-text-muted)]">Transcript Text</label>
              <Textarea
                rows={2}
                value={transcriptText}
                onChange={(e) => setTranscriptText(e.target.value)}
                placeholder="Enter spoken transcript segment..."
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-[var(--ft-text-muted)]">QA Comment (optional)</label>
              <Input
                value={qaComment}
                onChange={(e) => setQaComment(e.target.value)}
                placeholder="Optional QA note..."
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="ghost" size="sm" onClick={() => setShowAddForm(false)}>
                Cancel
              </Button>
              <Button
                size="sm"
                disabled={createMutation.isPending || !transcriptText.trim()}
                onClick={() =>
                  createMutation.mutate({
                    recording_id: selectedRecordingId ?? recordings[0].id,
                    speaker: speaker.trim() || 'Agent',
                    start_sec: Number(startSec) || 0,
                    end_sec: Number(endSec) || 0,
                    transcript_text: transcriptText.trim(),
                    qa_comment: qaComment.trim() || null,
                  })
                }
              >
                <Save className="mr-1 h-3.5 w-3.5" />
                Save Segment
              </Button>
            </div>
          </div>
        )}

        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-semibold text-[var(--ft-text)]">
              Transcript Segments ({transcripts.length})
            </h4>
          </div>
          {transcripts.length === 0 ? (
            <p className="text-sm text-[var(--ft-text-muted)]">
              No transcript segments recorded yet.
            </p>
          ) : (
            <div className="max-h-96 space-y-2 overflow-y-auto pr-1">
              {transcripts.map((seg) => (
                <div
                  key={seg.id}
                  className="space-y-2 rounded-[var(--ft-radius)] border border-[var(--ft-border)] p-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Badge variant="secondary">{seg.speaker}</Badge>
                      <span className="text-xs font-mono text-[var(--ft-text-muted)]">
                        {formatSec(seg.start_sec)} – {formatSec(seg.end_sec)}
                      </span>
                      {seg.confidence !== null && (
                        <Badge variant="default">{Math.round(seg.confidence * 100)}%</Badge>
                      )}
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setEditingId(seg.id);
                        setEditComment(seg.qa_comment ?? '');
                      }}
                    >
                      <MessageSquare className="mr-1 h-3.5 w-3.5" />
                      {seg.qa_comment ? 'Edit Note' : 'Add Note'}
                    </Button>
                  </div>
                  <p className="text-sm text-[var(--ft-text)] whitespace-pre-wrap">{seg.transcript_text}</p>
                  {seg.qa_comment && editingId !== seg.id && (
                    <div className="rounded bg-[var(--ft-surface-2)] px-2.5 py-1.5 text-xs text-[var(--ft-text-muted)]">
                      <span className="font-semibold">QA Note:</span> {seg.qa_comment}
                    </div>
                  )}
                  {editingId === seg.id && (
                    <div className="flex flex-col gap-2 sm:flex-row">
                      <Input
                        value={editComment}
                        onChange={(e) => setEditComment(e.target.value)}
                        placeholder="Enter QA comment..."
                      />
                      <div className="flex gap-2">
                        <Button
                          size="sm"
                          disabled={updateMutation.isPending}
                          onClick={() =>
                            updateMutation.mutate({
                              segmentId: seg.id,
                              qa_comment: editComment.trim() || null,
                            })
                          }
                        >
                          Save
                        </Button>
                        <Button variant="ghost" size="sm" onClick={() => setEditingId(null)}>
                          Cancel
                        </Button>
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
