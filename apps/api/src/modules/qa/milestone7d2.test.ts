import { describe, it } from 'node:test';
import * as assert from 'node:assert/strict';
import { closePool, getPool } from '@dfbridge/database';
import { LeadStorageService } from '../leads/lead-storage.service';
import { QaRecordingService } from './qa-recording.service';
import { GoogleSpeechToTextService } from './google-stt.service';
import { GeminiQaService } from './gemini-qa.service';

describe('Milestone 7D.2 — Provider Independence & Connection Readiness', () => {
  it('verifies independent STT and Gemini testConnection() and graceful degradation when both are unconfigured', async () => {
    const storage = new LeadStorageService();
    const recService = new QaRecordingService(storage);
    const sttService = new GoogleSpeechToTextService(recService, storage);
    const geminiService = new GeminiQaService(recService, storage);

    const prevProject = process.env.GOOGLE_CLOUD_PROJECT;
    const prevCreds = process.env.GOOGLE_APPLICATION_CREDENTIALS;
    const prevSttKey = process.env.GOOGLE_STT_API_KEY;
    const prevGemKey = process.env.GEMINI_API_KEY;
    delete process.env.GOOGLE_CLOUD_PROJECT;
    delete process.env.GOOGLE_APPLICATION_CREDENTIALS;
    delete process.env.GOOGLE_STT_API_KEY;
    delete process.env.GEMINI_API_KEY;

    try {
      const sttTest = await sttService.testConnection();
      assert.equal(sttTest.provider, 'google_stt');
      assert.equal(sttTest.configured, false);
      assert.equal(sttTest.status, 'missing_configuration');

      const gemTest = await geminiService.testConnection();
      assert.equal(gemTest.provider, 'gemini');
      assert.equal(gemTest.configured, false);
      assert.equal(gemTest.status, 'missing_configuration');

      // Existing transcript processed by rule engine even when Gemini key is missing
      const [[recRow]]: any = await getPool().query(`SELECT id, lead_id FROM lead_files LIMIT 1`);
      if (recRow) {
        const fmtRes = await geminiService.formatTranscript(
          { id: 1, role: 'admin' } as any,
          Number(recRow.lead_id),
          'um hello Demand Flow',
        );
        assert.equal(fmtRes.configured, false);
        assert.equal(fmtRes.filteredText, 'hello DemandFlow Bridge');
      }
    } finally {
      if (prevProject !== undefined) process.env.GOOGLE_CLOUD_PROJECT = prevProject;
      if (prevCreds !== undefined) process.env.GOOGLE_APPLICATION_CREDENTIALS = prevCreds;
      if (prevSttKey !== undefined) process.env.GOOGLE_STT_API_KEY = prevSttKey;
      if (prevGemKey !== undefined) process.env.GEMINI_API_KEY = prevGemKey;
      await closePool().catch(() => {});
    }
  });
});
