import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import * as fsSync from 'node:fs';
import * as fs from 'node:fs/promises';
import * as path from 'node:path';
import type { Response } from 'express';
import { getPool } from '@dfbridge/database';
import type { AuthUser } from '@dfbridge/shared-types';
import { LeadStorageService, RECORDING_ALLOWED_EXTS } from '../leads/lead-storage.service';

const QA_FULL_ACCESS_ROLES = new Set([
  'admin',
  'director',
  'manager_director',
  'operations_director',
  'qa_director',
  'qa_manager',
]);

const QA_ANALYST_ROLES = new Set(['qa_analyst', 'qa', 'quality_analyst']);

@Injectable()
export class QaRecordingService {
  constructor(
    private readonly storage: LeadStorageService,
  ) {}

  private async query<T = any>(sql: string, params: any[] = []): Promise<T[]> {
    const [rows] = await getPool().execute(sql, params);
    return rows as T[];
  }

  private async execute(sql: string, params: any[] = []): Promise<any> {
    const [res] = await getPool().execute(sql, params);
    return res;
  }

  private normalizeRole(role?: string | null): string {
    return String(role ?? '').trim().toLowerCase();
  }

  private isAudioPath(filePath: string): boolean {
    const ext = path.extname(filePath || '').replace(/^\./, '').toLowerCase();
    return RECORDING_ALLOWED_EXTS.has(ext);
  }

  async assertLeadAccess(
    user: AuthUser,
    leadId: number,
  ): Promise<{ id: number; campaign_id: number; created_by_user: number | null; vendor_id: number | null }> {
    const rows = await this.query<any>(
      `SELECT id, campaign_id, created_by, vendor_id FROM leads WHERE id = ? LIMIT 1`,
      [leadId],
    );
    const lead = rows[0];
    if (!lead) {
      throw new NotFoundException('Lead not found');
    }

    const role = this.normalizeRole(user.role);
    if (QA_FULL_ACCESS_ROLES.has(role)) {
      return lead;
    }

    if (QA_ANALYST_ROLES.has(role)) {
      const assigned = await this.query<any>(
        `SELECT 1 FROM qa_campaign_assignments WHERE user_id = ? AND campaign_id = ? LIMIT 1`,
        [user.id, lead.campaign_id],
      );
      if (assigned.length === 0) {
        throw new ForbiddenException('You are not assigned to this campaign');
      }
      return lead;
    }

    if (role === 'vendor_admin' || role === 'vendor_user') {
      if (!user.vendorId || Number(lead.vendor_id) !== Number(user.vendorId)) {
        throw new ForbiddenException('Access denied to this lead');
      }
      return lead;
    }

    if (Number(lead.created_by) !== Number(user.id)) {
      throw new ForbiddenException('Access denied to this lead');
    }
    return lead;
  }

  async getLeadRecordingsAndTranscripts(user: AuthUser, leadId: number) {
    await this.assertLeadAccess(user, leadId);

    const fileRows = await this.query<any>(
      `SELECT id, lead_id, field_id, file_path, uploaded_at
       FROM lead_files
       WHERE lead_id = ?
       ORDER BY id ASC`,
      [leadId],
    );

    const recordings = fileRows
      .filter((r: any) => r.field_id === 'recording' || this.isAudioPath(String(r.file_path ?? '')))
      .map((r: any) => {
        const filename = path.basename(String(r.file_path ?? ''));
        const ext = path.extname(filename).replace(/^\./, '').toLowerCase();
        return {
          id: Number(r.id),
          lead_id: Number(r.lead_id),
          field_id: String(r.field_id ?? 'recording'),
          filename,
          ext,
          uploaded_at: r.uploaded_at,
        };
      });

    const recordingIds = recordings.map((r: any) => r.id);
    let transcripts: any[] = [];
    let analysis: any[] = [];

    if (recordingIds.length > 0) {
      const placeholders = recordingIds.map(() => '?').join(', ');
      transcripts = await this.query<any>(
        `SELECT id, recording_id, speaker, start_sec, end_sec, transcript_text, confidence, qa_comment, created_at
         FROM call_transcripts
         WHERE recording_id IN (${placeholders})
         ORDER BY start_sec ASC, id ASC`,
        recordingIds,
      );
      analysis = await this.query<any>(
        `SELECT recording_id, greeting_flag, pitch_flag, objection_flag, interest_level, remarks, qa_score, updated_by, updated_at, evaluation_timeline
         FROM call_qa_analysis
         WHERE recording_id IN (${placeholders})`,
        recordingIds,
      );
    }

    return {
      leadId,
      recordings,
      transcripts: transcripts.map((t) => ({
        id: Number(t.id),
        recording_id: Number(t.recording_id),
        speaker: String(t.speaker ?? ''),
        start_sec: Number(t.start_sec ?? 0),
        end_sec: Number(t.end_sec ?? 0),
        transcript_text: String(t.transcript_text ?? ''),
        confidence: t.confidence !== null && t.confidence !== undefined ? Number(t.confidence) : null,
        qa_comment: t.qa_comment ?? null,
        created_at: t.created_at,
      })),
      analysis,
    };
  }

  async streamRecording(
    user: AuthUser,
    leadId: number,
    recordingId: number,
    rangeHeader: string | undefined,
    res: Response,
  ): Promise<void> {
    await this.assertLeadAccess(user, leadId);

    const rows = await this.query<any>(
      `SELECT id, lead_id, field_id, file_path
       FROM lead_files
       WHERE id = ? AND lead_id = ?
       LIMIT 1`,
      [recordingId, leadId],
    );
    const row = rows[0];
    if (!row) {
      throw new NotFoundException('Recording not found for this lead');
    }

    const relPath = String(row.file_path ?? '');
    if (row.field_id !== 'recording' && !this.isAudioPath(relPath)) {
      throw new BadRequestException('Requested file is not an audio recording');
    }

    const { absolutePath, filename, mimeType } = await this.storage.resolveDownload(relPath);
    const stat = await fs.stat(absolutePath);
    const fileSize = stat.size;

    res.setHeader('Accept-Ranges', 'bytes');
    res.setHeader('Content-Type', mimeType);
    res.setHeader('Content-Disposition', `inline; filename="${filename.replace(/"/g, '')}"`);
    res.setHeader('Cache-Control', 'private, no-store');

    if (rangeHeader && rangeHeader.startsWith('bytes=')) {
      const [startStr, endStr] = rangeHeader.replace(/^bytes=/, '').split('-');
      const start = startStr ? Number.parseInt(startStr, 10) : 0;
      const end = endStr ? Number.parseInt(endStr, 10) : fileSize - 1;

      if (
        Number.isNaN(start) ||
        Number.isNaN(end) ||
        start < 0 ||
        end >= fileSize ||
        start > end
      ) {
        res.status(416);
        res.setHeader('Content-Range', `bytes */${fileSize}`);
        res.end();
        return;
      }

      const chunkSize = end - start + 1;
      res.status(206);
      res.setHeader('Content-Range', `bytes ${start}-${end}/${fileSize}`);
      res.setHeader('Content-Length', String(chunkSize));
      fsSync.createReadStream(absolutePath, { start, end }).pipe(res);
      return;
    }

    res.status(200);
    res.setHeader('Content-Length', String(fileSize));
    fsSync.createReadStream(absolutePath).pipe(res);
  }

  async createTranscriptSegment(
    user: AuthUser,
    leadId: number,
    input: {
      recording_id: number;
      speaker: string;
      start_sec: number;
      end_sec: number;
      transcript_text: string;
      confidence?: number | null;
      qa_comment?: string | null;
    },
  ) {
    await this.assertLeadAccess(user, leadId);

    const recRows = await this.query<any>(
      `SELECT id FROM lead_files WHERE id = ? AND lead_id = ? LIMIT 1`,
      [input.recording_id, leadId],
    );
    if (recRows.length === 0) {
      throw new NotFoundException('Recording not found for this lead');
    }

    if (input.end_sec < input.start_sec) {
      throw new BadRequestException('end_sec must be greater than or equal to start_sec');
    }

    const result: any = await this.execute(
      `INSERT INTO call_transcripts
         (recording_id, speaker, start_sec, end_sec, transcript_text, confidence, qa_comment, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, NOW())`,
      [
        input.recording_id,
        input.speaker.slice(0, 12),
        input.start_sec,
        input.end_sec,
        input.transcript_text,
        input.confidence ?? null,
        input.qa_comment ?? null,
      ],
    );

    const insertId = Number(result.insertId);
    const created = await this.query<any>(
      `SELECT id, recording_id, speaker, start_sec, end_sec, transcript_text, confidence, qa_comment, created_at
       FROM call_transcripts WHERE id = ? LIMIT 1`,
      [insertId],
    );
    return created[0];
  }

  async updateTranscriptSegment(
    user: AuthUser,
    leadId: number,
    segmentId: number,
    input: {
      transcript_text?: string;
      qa_comment?: string | null;
    },
  ) {
    await this.assertLeadAccess(user, leadId);

    const existing = await this.query<any>(
      `SELECT ct.id
       FROM call_transcripts ct
       INNER JOIN lead_files lf ON lf.id = ct.recording_id
       WHERE ct.id = ? AND lf.lead_id = ?
       LIMIT 1`,
      [segmentId, leadId],
    );
    if (existing.length === 0) {
      throw new NotFoundException('Transcript segment not found for this lead');
    }

    const updates: string[] = [];
    const params: any[] = [];
    if (input.transcript_text !== undefined) {
      updates.push('transcript_text = ?');
      params.push(input.transcript_text);
    }
    if (input.qa_comment !== undefined) {
      updates.push('qa_comment = ?');
      params.push(input.qa_comment);
    }
    if (updates.length === 0) {
      throw new BadRequestException('No fields provided to update');
    }

    params.push(segmentId);
    await this.execute(
      `UPDATE call_transcripts SET ${updates.join(', ')} WHERE id = ? LIMIT 1`,
      params,
    );

    const updated = await this.query<any>(
      `SELECT id, recording_id, speaker, start_sec, end_sec, transcript_text, confidence, qa_comment, created_at
       FROM call_transcripts WHERE id = ? LIMIT 1`,
      [segmentId],
    );
    return updated[0];
  }
}
