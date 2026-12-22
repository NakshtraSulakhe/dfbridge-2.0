import { describe, it } from 'node:test';
import * as assert from 'node:assert/strict';
import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { closePool, getPool } from '@dfbridge/database';
import { LeadStorageService } from '../leads/lead-storage.service';
import { QaRecordingService } from './qa-recording.service';
import { GoogleSpeechToTextService } from './google-stt.service';
import { GeminiQaService } from './gemini-qa.service';

describe('Milestone 7D.1 — Dual Google AI Provider (STT + Gemini)', () => {
  it('validates Google STT encoding, response parsing, missing credentials, and independent Gemini QA analysis', async () => {
    const storage = new LeadStorageService();
    const recService = new QaRecordingService(storage);
    const sttService = new GoogleSpeechToTextService(recService, storage);
    const geminiService = new GeminiQaService(recService, storage);

    // 1. STT encoding validation
    assert.equal(sttService.detectEncoding('wav'), 'LINEAR16');
    assert.equal(sttService.detectEncoding('mp3'), 'MP3');
    assert.equal(sttService.detectEncoding('ogg'), 'OGG_OPUS');
    assert.equal(sttService.detectEncoding('m4a'), 'MP4');
    assert.throws(() => sttService.detectEncoding('exe'), BadRequestException);

    // 2. STT response parsing (timestamps, speaker diarization, confidence)
    const parsed = sttService.parseSttResponse({
      results: [
        {
          alternatives: [
            {
              transcript: 'Hello, this is DemandFlow Bridge.',
              confidence: 0.96,
              words: [
                { startTime: '0.2s', endTime: '0.5s', speakerTag: 1 },
                { startTime: '1.8s', endTime: '2.4s', speakerTag: 1 },
              ],
            },
          ],
        },
      ],
    });
    assert.equal(parsed.rawTranscript, 'Hello, this is DemandFlow Bridge.');
    assert.equal(parsed.segments.length, 1);
    assert.equal(parsed.segments[0].speaker, 'Speaker 1');
    assert.equal(parsed.segments[0].start_sec, 0.2);
    assert.equal(parsed.segments[0].end_sec, 2.4);
    assert.equal(parsed.segments[0].confidence, 0.96);

    // 3. Missing credentials handling for both providers
    const prevProject = process.env.GOOGLE_CLOUD_PROJECT;
    const prevCreds = process.env.GOOGLE_APPLICATION_CREDENTIALS;
    const prevSttKey = process.env.GOOGLE_STT_API_KEY;
    const prevGemKey = process.env.GEMINI_API_KEY;
    delete process.env.GOOGLE_CLOUD_PROJECT;
    delete process.env.GOOGLE_APPLICATION_CREDENTIALS;
    delete process.env.GOOGLE_STT_API_KEY;
    delete process.env.GEMINI_API_KEY;

    try {
      const sttCfg = sttService.getSttConfigStatus();
      assert.equal(sttCfg.configured, false);
      assert.equal(sttCfg.status, 'missing_configuration');

      const [[recRow]]: any = await getPool().query(`SELECT id, lead_id FROM lead_files LIMIT 1`);
      if (recRow) {
        const sttRes = await sttService.transcribeRecording(
          { id: 1, role: 'admin' } as any,
          Number(recRow.lead_id),
          Number(recRow.id),
        );
        assert.equal(sttRes.provider, 'google_stt');
        assert.equal(sttRes.configured, false);
        assert.equal(sttRes.status, 'missing_configuration');

        const gemRes = await geminiService.analyzeTranscript(
          { id: 1, role: 'admin' } as any,
          Number(recRow.lead_id),
          Number(recRow.id),
          'Hello, this is a test transcript.',
        );
        assert.equal(gemRes.provider, 'gemini');
        assert.equal(gemRes.configured, false);
        assert.equal(gemRes.status, 'missing_configuration');

        await assert.rejects(
          () =>
            sttService.transcribeRecording(
              { id: 999999, role: 'agent' } as any,
              Number(recRow.lead_id),
              Number(recRow.id),
            ),
          ForbiddenException,
        );
      }

      await assert.rejects(
        () => sttService.transcribeRecording({ id: 1, role: 'admin' } as any, 999999999, 1),
        NotFoundException,
      );
    } finally {
      if (prevProject !== undefined) process.env.GOOGLE_CLOUD_PROJECT = prevProject;
      if (prevCreds !== undefined) process.env.GOOGLE_APPLICATION_CREDENTIALS = prevCreds;
      if (prevSttKey !== undefined) process.env.GOOGLE_STT_API_KEY = prevSttKey;
      if (prevGemKey !== undefined) process.env.GEMINI_API_KEY = prevGemKey;
      await closePool().catch(() => {});
    }
  });
});
