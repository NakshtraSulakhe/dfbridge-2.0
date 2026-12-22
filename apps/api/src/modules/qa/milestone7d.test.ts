import { describe, it } from 'node:test';
import * as assert from 'node:assert/strict';
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { closePool, getPool } from '@dfbridge/database';
import { LeadStorageService } from '../leads/lead-storage.service';
import { QaRecordingService } from './qa-recording.service';
import { GeminiQaService } from './gemini-qa.service';

describe('Milestone 7D — Gemini AI Integration & Rule Engine', () => {
  it('applies TranscriptRuleEngine deterministically, redacts API keys, and handles missing credentials safely', async () => {
    const storage = new LeadStorageService();
    const recService = new QaRecordingService(storage);
    const geminiService = new GeminiQaService(recService, storage);

    // 1. Rule engine parity
    const filtered = geminiService.applyRuleEngine(
      'um hello, I work at Demand Flow [coughing] and use Microsoft Azure. Contact test@example.com or 555-123-4567.',
      {
        preserveEmails: true,
        preservePhones: true,
        exceptions: 'Microsoft Azure, MQL',
        replacements: 'Demand Flow -> DemandFlow Bridge',
        exclusions: 'um, [coughing]',
      },
    );
    assert.ok(filtered.includes('DemandFlow Bridge'));
    assert.ok(filtered.includes('Microsoft Azure'));
    assert.ok(filtered.includes('test@example.com'));
    assert.ok(filtered.includes('555-123-4567'));
    assert.ok(!filtered.includes('[coughing]'));
    assert.ok(!/\bum\b/i.test(filtered));

    // 2. Credential secrecy in error sanitizer
    const sanitized = geminiService.sanitizeErrorMessage(
      'Request failed with key=AIzaSySecretTestKey12345',
      'AIzaSySecretTestKey12345',
    );
    assert.ok(!sanitized.includes('AIzaSySecretTestKey12345'));
    assert.ok(sanitized.includes('[REDACTED]'));

    // 3. Config status & missing-credential handling
    const prevKey = process.env.GEMINI_API_KEY;
    delete process.env.GEMINI_API_KEY;
    try {
      const cfg = await geminiService.getAiConfigStatus();
      assert.equal(cfg.configured, false);
      assert.equal(cfg.maskedKey, '');

      const [[recRow]]: any = await getPool().query(
        `SELECT id, lead_id FROM lead_files LIMIT 1`,
      );
      if (recRow) {
        const res = await geminiService.transcribeRecording(
          { id: 1, role: 'admin' } as any,
          Number(recRow.lead_id),
          Number(recRow.id),
        );
        assert.equal(res.configured, false);
        assert.equal(res.status, 'configuration_required');

        await assert.rejects(
          () =>
            geminiService.transcribeRecording(
              { id: 999999, role: 'agent' } as any,
              Number(recRow.lead_id),
              Number(recRow.id),
            ),
          ForbiddenException,
        );
      }

      await assert.rejects(
        () => geminiService.transcribeRecording({ id: 1, role: 'admin' } as any, 999999999, 1),
        NotFoundException,
      );
    } finally {
      if (prevKey !== undefined) process.env.GEMINI_API_KEY = prevKey;
      await closePool().catch(() => {});
    }
  });
});
