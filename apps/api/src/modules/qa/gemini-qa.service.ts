import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import * as fs from 'node:fs/promises';
import { getPool } from '@dfbridge/database';
import type { AuthUser } from '@dfbridge/shared-types';
import { LeadStorageService } from '../leads/lead-storage.service';
import { QaRecordingService } from './qa-recording.service';

const MAX_INLINE_AUDIO_BYTES = 25 * 1024 * 1024;
const GEMINI_BASE_URL = 'https://generativelanguage.googleapis.com/v1beta';

export interface AiSettings {
  enabled: boolean;
  apiKey: string;
  transcriptionModel: string;
  formattingModel: string;
  outputLanguage: string;
  transcriptPrompt: string;
  exclusions: string;
  replacements: string;
  exceptions: string;
  preserveEmails: boolean;
  preservePhones: boolean;
  speakerLabels: boolean;
}

@Injectable()
export class GeminiQaService {
  constructor(
    private readonly recordingService: QaRecordingService,
    private readonly storage: LeadStorageService,
  ) {}

  private maskApiKey(key: string): string {
    const trimmed = key.trim();
    if (!trimmed) return '';
    if (trimmed.length <= 8) return '********';
    return `${trimmed.slice(0, 4)}${'*'.repeat(trimmed.length - 8)}${trimmed.slice(-4)}`;
  }

  sanitizeErrorMessage(msg: string, apiKey: string): string {
    let out = String(msg || 'Gemini API request failed');
    if (apiKey && out.includes(apiKey)) {
      out = out.split(apiKey).join('[REDACTED]');
    }
    return out;
  }

  async loadSettings(): Promise<AiSettings> {
    const [rows] = await getPool().execute(
      `SELECT setting_key, setting_value FROM app_settings WHERE setting_key LIKE 'qa.ai.%'`,
    );
    const map = new Map<string, string>();
    for (const r of rows as any[]) {
      map.set(String(r.setting_key), String(r.setting_value ?? ''));
    }

    const dbKey = map.get('qa.ai.gemini_api_key') ?? '';
    const envKey = process.env.GEMINI_API_KEY ?? '';
    const apiKey = (dbKey.trim() || envKey.trim());

    return {
      enabled: (map.get('qa.ai.enabled') ?? '0') === '1' || Boolean(apiKey),
      apiKey,
      transcriptionModel: map.get('qa.ai.transcription_model') || 'gemini-1.5-flash',
      formattingModel: map.get('qa.ai.formatting_model') || 'gemini-1.5-flash',
      outputLanguage: map.get('qa.ai.output_language') || 'English',
      transcriptPrompt:
        map.get('qa.ai.transcript_prompt') ||
        'Format the transcript cleanly into a structured QA report with Speaker Dialogue, Key Customer Verification Answers, and Call Outcome.',
      exclusions: map.get('qa.ai.exclusions') ?? 'um, uh, hmm, you know, [background noise], [coughing]',
      replacements:
        map.get('qa.ai.replacements') ??
        'Demand Flow -> DemandFlow Bridge\nM Q L -> MQL\nT G S Tech -> TGS Tech Info',
      exceptions:
        map.get('qa.ai.exceptions') ??
        'Microsoft Azure, AWS, Power BI, Microsoft 365, BANT, MQL, CPL',
      preserveEmails: (map.get('qa.ai.preserve_emails') ?? '1') === '1',
      preservePhones: (map.get('qa.ai.preserve_phones') ?? '1') === '1',
      speakerLabels: (map.get('qa.ai.speaker_labels') ?? '1') === '1',
    };
  }

  async getAiConfigStatus() {
    const s = await this.loadSettings();
    return {
      enabled: s.enabled,
      configured: Boolean(s.apiKey),
      maskedKey: this.maskApiKey(s.apiKey),
      transcriptionModel: s.transcriptionModel,
      formattingModel: s.formattingModel,
      outputLanguage: s.outputLanguage,
    };
  }

  async testConnection() {
    const s = await this.loadSettings();
    if (!s.apiKey) {
      return {
        provider: 'gemini',
        configured: false,
        status: 'missing_configuration',
        authValid: 'unknown',
        message: 'Gemini API key is not configured.',
      };
    }
    try {
      await this.callGemini(
        s.apiKey,
        s.formattingModel,
        [{ parts: [{ text: 'Reply with OK.' }] }],
        { temperature: 0, maxOutputTokens: 4 },
      );
      return {
        provider: 'gemini',
        configured: true,
        status: 'ready',
        authValid: 'valid',
        message: 'Gemini API connection succeeded.',
      };
    } catch (err: any) {
      return {
        provider: 'gemini',
        configured: true,
        status: 'authentication_failure',
        authValid: 'invalid',
        message: this.sanitizeErrorMessage(err?.message || 'Gemini connection failed', s.apiKey),
      };
    }
  }

  applyRuleEngine(rawTranscript: string, settings: Pick<AiSettings, 'preserveEmails' | 'preservePhones' | 'exceptions' | 'replacements' | 'exclusions'>): string {
    if (!rawTranscript.trim()) return '';
    let text = rawTranscript;
    const protectedMap = new Map<string, string>();
    let idx = 0;

    if (settings.preserveEmails) {
      text = text.replace(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, (m) => {
        const key = `___PROTECTED_EMAIL_${idx++}___`;
        protectedMap.set(key, m);
        return key;
      });
    }

    if (settings.preservePhones) {
      text = text.replace(/(?:\+\d{1,3}[\s-]?)?\(?\d{3}\)?[\s-]?\d{3}[\s-]?\d{4}/g, (m) => {
        const key = `___PROTECTED_PHONE_${idx++}___`;
        protectedMap.set(key, m);
        return key;
      });
    }

    const exceptions = settings.exceptions
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    for (const ex of exceptions) {
      const escaped = ex.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      text = text.replace(new RegExp(`\\b${escaped}\\b`, 'gi'), (m) => {
        const key = `___PROTECTED_TERM_${idx++}___`;
        protectedMap.set(key, m);
        return key;
      });
    }

    const replacementLines = settings.replacements
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    for (const line of replacementLines) {
      const parts = line.split('->');
      if (parts.length !== 2) continue;
      const from = parts[0].trim();
      const to = parts[1].trim();
      if (!from) continue;
      const escaped = from.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const pattern = /^\w+$/.test(from) ? new RegExp(`\\b${escaped}\\b`, 'gi') : new RegExp(escaped, 'gi');
      text = text.replace(pattern, to);
    }

    const exclusions = settings.exclusions
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    for (const excl of exclusions) {
      const escaped = excl.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const pattern =
        excl.startsWith('[') && excl.endsWith(']')
          ? new RegExp(escaped, 'gi')
          : /^\w+$/.test(excl)
            ? new RegExp(`\\b${escaped}\\b\\s*`, 'gi')
            : new RegExp(`${escaped}\\s*`, 'gi');
      text = text.replace(pattern, '');
    }

    for (const [key, val] of protectedMap.entries()) {
      text = text.split(key).join(val);
    }

    return text.replace(/[ \t]{2,}/g, ' ').trim();
  }

  private async callGemini(apiKey: string, model: string, contents: any[], generationConfig?: any): Promise<string> {
    const url = `${GEMINI_BASE_URL}/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 120_000);
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ contents, generationConfig }),
        signal: controller.signal,
      });
      const data: any = await res.json().catch(() => ({}));
      if (!res.ok) {
        const msg = data?.error?.message || `HTTP ${res.status} from Gemini API`;
        throw new BadRequestException(this.sanitizeErrorMessage(msg, apiKey));
      }
      const parts = data?.candidates?.[0]?.content?.parts ?? [];
      const text = parts.map((p: any) => p?.text ?? '').join('\n').trim();
      if (!text) {
        throw new BadRequestException('No content returned from Gemini API.');
      }
      return text;
    } finally {
      clearTimeout(timer);
    }
  }

  async transcribeRecording(user: AuthUser, leadId: number, recordingId: number) {
    await this.recordingService.assertLeadAccess(user, leadId);

    const [rows] = await getPool().execute(
      `SELECT id, file_path FROM lead_files WHERE id = ? AND lead_id = ? LIMIT 1`,
      [recordingId, leadId],
    );
    const row = (rows as any[])[0];
    if (!row) {
      throw new NotFoundException('Recording not found for this lead');
    }

    const settings = await this.loadSettings();
    if (!settings.apiKey) {
      return {
        configured: false,
        status: 'configuration_required',
        message: 'Gemini API key is not configured.',
      };
    }

    const { absolutePath, mimeType } = await this.storage.resolveDownload(String(row.file_path ?? ''));
    const stat = await fs.stat(absolutePath);
    if (stat.size <= 0) {
      throw new BadRequestException('Audio file is empty (0 bytes).');
    }
    if (stat.size > MAX_INLINE_AUDIO_BYTES) {
      throw new BadRequestException('Audio file exceeds maximum 25MB threshold for transcription.');
    }

    const audioBase64 = (await fs.readFile(absolutePath)).toString('base64');
    const speakerInstruction = settings.speakerLabels
      ? "Use speaker labels (e.g. 'Agent:', 'Prospect:') to separate distinct speakers."
      : 'Do not include speaker labels.';
    const prompt = `You are an expert verbatim speech-to-text transcription engine for call center QA. Transcribe the provided audio recording verbatim into clear ${settings.outputLanguage}. ${speakerInstruction} Return only the transcribed text.`;

    const rawTranscript = await this.callGemini(
      settings.apiKey,
      settings.transcriptionModel,
      [{ parts: [{ inlineData: { mimeType, data: audioBase64 } }, { text: prompt }] }],
      { temperature: 0.1, topP: 0.95 },
    );

    const filteredTranscript = this.applyRuleEngine(rawTranscript, settings);
    return {
      configured: true,
      status: 'completed',
      rawTranscript,
      filteredTranscript,
    };
  }

  async formatTranscript(user: AuthUser, leadId: number, rawText: string) {
    await this.recordingService.assertLeadAccess(user, leadId);
    const settings = await this.loadSettings();
    const filteredText = this.applyRuleEngine(rawText, settings);

    if (!settings.apiKey) {
      return {
        configured: false,
        status: 'configuration_required',
        message: 'Gemini API key is not configured.',
        filteredText,
      };
    }

    const prompt = `${settings.transcriptPrompt}\n\nTranscript:\n${filteredText}`;
    const formattedText = await this.callGemini(
      settings.apiKey,
      settings.formattingModel,
      [{ parts: [{ text: prompt }] }],
      { temperature: 0.2 },
    );

    return {
      configured: true,
      status: 'completed',
      filteredText,
      formattedText,
    };
  }

  async analyzeTranscript(user: AuthUser, leadId: number, recordingId: number, transcriptText: string) {
    await this.recordingService.assertLeadAccess(user, leadId);
    const settings = await this.loadSettings();

    if (!settings.apiKey) {
      return {
        provider: 'gemini',
        configured: false,
        status: 'missing_configuration',
        message: 'Gemini API key is not configured.',
      };
    }

    const prompt = [
      'Analyze the following call center QA transcript and return ONLY valid JSON with keys:',
      'greeting_flag (0 or 1), pitch_flag (0 or 1), objection_flag (0 or 1), interest_level ("High"|"Medium"|"Low"), qa_score (0-100), evaluation_timeline (string), remarks (string), summary (string).',
      'Do not fabricate facts not present in the transcript.',
      '',
      transcriptText,
    ].join('\n');

    const rawJson = await this.callGemini(
      settings.apiKey,
      settings.formattingModel,
      [{ parts: [{ text: prompt }] }],
      { temperature: 0.1, responseMimeType: 'application/json' },
    );

    let parsed: any;
    try {
      parsed = JSON.parse(rawJson);
    } catch {
      throw new BadRequestException('Gemini returned malformed JSON for QA analysis.');
    }

    return {
      provider: 'gemini',
      configured: true,
      status: 'completed',
      aiGenerated: true,
      analysis: {
        recording_id: recordingId,
        greeting_flag: parsed.greeting_flag ? 1 : 0,
        pitch_flag: parsed.pitch_flag ? 1 : 0,
        objection_flag: parsed.objection_flag ? 1 : 0,
        interest_level: String(parsed.interest_level ?? 'Medium').slice(0, 8),
        qa_score: Math.min(100, Math.max(0, Number(parsed.qa_score) || 0)),
        evaluation_timeline: String(parsed.evaluation_timeline ?? '').slice(0, 16),
        remarks: String(parsed.remarks ?? ''),
        summary: String(parsed.summary ?? ''),
      },
    };
  }
}
