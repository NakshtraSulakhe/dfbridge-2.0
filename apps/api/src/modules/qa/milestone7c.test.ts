import { describe, it } from 'node:test';
import * as assert from 'node:assert/strict';
import * as fs from 'node:fs/promises';
import * as path from 'node:path';
import { Writable } from 'node:stream';
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { closePool, getPool } from '@dfbridge/database';
import { LeadStorageService } from '../leads/lead-storage.service';
import { QaRecordingService } from './qa-recording.service';

function makeMockResponse() {
  const headers: Record<string, string> = {};
  const chunks: Buffer[] = [];
  let statusCode = 200;
  const stream = new Writable({
    write(chunk, _enc, cb) {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
      cb();
    },
  }) as any;
  stream.status = (code: number) => {
    statusCode = code;
    return stream;
  };
  stream.setHeader = (k: string, v: string) => {
    headers[k.toLowerCase()] = String(v);
  };
  stream.getStatus = () => statusCode;
  stream.getHeaders = () => headers;
  stream.getBody = () => Buffer.concat(chunks);
  return stream;
}

describe('Milestone 7C — Recording Playback & Transcript Workflow', () => {
  it('supports authorized recording playback, HTTP Range streaming, RBAC/IDOR protection, and transcript CRUD', async () => {
    const db = getPool();
    const storage = new LeadStorageService();
    const service = new QaRecordingService(storage);

    const ts = Date.now();
    const relPath = `recordings/test_m7c/rec_${ts}.mp3`;
    const absPath = path.resolve(storage.getRootDir(), relPath);
    const audioBytes = Buffer.from('ID3-M7C-SYNTHETIC-AUDIO-STREAM-PAYLOAD');

    let campaignId = 0;
    let leadId = 0;
    let recordingId = 0;
    let segmentId = 0;

    try {
      await fs.mkdir(path.dirname(absPath), { recursive: true });
      await fs.writeFile(absPath, audioBytes);

      const [cRows]: any = await db.query(`SELECT id FROM campaigns LIMIT 1`);
      campaignId = Number(cRows[0].id);

      const [lRes]: any = await db.execute(
        `INSERT INTO leads (lead_id, campaign_id, email, created_by, qa_status, created_at)
         VALUES (?, ?, ?, 999991, 'Pending', NOW())`,
        [`LDM7C${ts}`, campaignId, `m7c_${ts}@example.com`],
      );
      leadId = Number(lRes.insertId);

      const [fRes]: any = await db.execute(
        `INSERT INTO lead_files (lead_id, field_id, file_path, uploaded_at)
         VALUES (?, 'recording', ?, NOW())`,
        [leadId, relPath],
      );
      recordingId = Number(fRes.insertId);

      const adminUser: any = { id: 1, role: 'admin' };
      const unassignedQa: any = { id: 999992, role: 'qa_analyst' };
      const otherAgent: any = { id: 999993, role: 'agent' };

      // 1. Unauthorized access blocked
      await assert.rejects(
        () => service.getLeadRecordingsAndTranscripts(unassignedQa, leadId),
        ForbiddenException,
      );
      await assert.rejects(
        () => service.getLeadRecordingsAndTranscripts(otherAgent, leadId),
        ForbiddenException,
      );
      await assert.rejects(
        () => service.getLeadRecordingsAndTranscripts(adminUser, 999999999),
        NotFoundException,
      );

      // 2. Manual transcript creation & update
      const created = await service.createTranscriptSegment(adminUser, leadId, {
        recording_id: recordingId,
        speaker: 'Agent',
        start_sec: 0,
        end_sec: 4.5,
        transcript_text: 'Hello, this is a synthetic M7C test.',
        confidence: 0.98,
        qa_comment: 'Initial note',
      });
      segmentId = Number(created.id);
      assert.equal(created.speaker, 'Agent');

      const updated = await service.updateTranscriptSegment(adminUser, leadId, segmentId, {
        qa_comment: 'Updated QA note',
      });
      assert.equal(updated.qa_comment, 'Updated QA note');

      // 3. Listing never exposes physical file_path
      const listing = await service.getLeadRecordingsAndTranscripts(adminUser, leadId);
      assert.equal(listing.recordings.length, 1);
      assert.equal((listing.recordings[0] as any).file_path, undefined);
      assert.equal(listing.transcripts.length, 1);

      // 4. Full 200 OK stream
      const resFull = makeMockResponse();
      await new Promise<void>((resolve, reject) => {
        resFull.on('finish', resolve);
        resFull.on('error', reject);
        service.streamRecording(adminUser, leadId, recordingId, undefined, resFull).catch(reject);
      });
      assert.equal(resFull.getStatus(), 200);
      assert.equal(resFull.getHeaders()['content-type'], 'audio/mpeg');
      assert.equal(resFull.getHeaders()['accept-ranges'], 'bytes');
      assert.deepEqual(resFull.getBody(), audioBytes);

      // 5. Partial 206 Range stream
      const resRange = makeMockResponse();
      await new Promise<void>((resolve, reject) => {
        resRange.on('finish', resolve);
        resRange.on('error', reject);
        service.streamRecording(adminUser, leadId, recordingId, 'bytes=0-2', resRange).catch(reject);
      });
      assert.equal(resRange.getStatus(), 206);
      assert.equal(resRange.getHeaders()['content-range'], `bytes 0-2/${audioBytes.length}`);
      assert.deepEqual(resRange.getBody(), audioBytes.subarray(0, 3));
    } finally {
      if (segmentId > 0) await db.execute(`DELETE FROM call_transcripts WHERE id = ?`, [segmentId]);
      if (recordingId > 0) await db.execute(`DELETE FROM lead_files WHERE id = ?`, [recordingId]);
      if (leadId > 0) await db.execute(`DELETE FROM leads WHERE id = ?`, [leadId]);
      await fs.rm(path.dirname(absPath), { recursive: true, force: true }).catch(() => {});
      await closePool().catch(() => {});
    }
  });
});
