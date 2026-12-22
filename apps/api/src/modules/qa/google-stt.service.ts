import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import * as fs from 'node:fs/promises';
import * as path from 'node:path';
import { getPool } from '@dfbridge/database';
import type { AuthUser } from '@dfbridge/shared-types';
import { LeadStorageService } from '../leads/lead-storage.service';
import { QaRecordingService } from './qa-recording.service';

const MAX_SYNC_STT_BYTES = 25 * 1024 * 1024;
const STT_ENDPOINT = 'https://speech.googleapis.com/v1/speech:recognize';

export interface SttSegment {
  speaker: string;
  start_sec: number;
  end_sec: number;
  transcript_text: string;
  confidence: number | null;
}

@Injectable()
export class GoogleSpeechToTextService {
  constructor(
    private readonly recordingService: QaRecordingService,
    private readonly storage: LeadStorageService,
  ) {}

  getSttConfigStatus() {
    const project = (process.env.GOOGLE_CLOUD_PROJECT || '').trim();
    const creds = (process.env.GOOGLE_APPLICATION_CREDENTIALS || '').trim();
    const apiKey = (process.env.GOOGLE_STT_API_KEY || '').trim();
    const configured = Boolean((project && creds) || apiKey);

    return {
      configured,
      status: configured ? ('ready' as const) : ('missing_configuration' as const),
      language: (process.env.GOOGLE_STT_LANGUAGE || 'en-US').trim(),
      model: (process.env.GOOGLE_STT_MODEL || 'default').trim(),
      location: (process.env.GOOGLE_CLOUD_LOCATION || 'global').trim(),
    };
  }

  async testConnection() {
    const cfg = this.getSttConfigStatus();
    if (!cfg.configured) {
      return {
        provider: 'google_stt',
        configured: false,
        status: 'missing_configuration',
        authValid: 'unknown',
        message: 'Google Cloud Speech-to-Text credentials are not configured.',
      };
    }
    return {
      provider: 'google_stt',
      configured: true,
      status: 'configured',
      authValid: 'unknown',
      message: 'Google Cloud Speech-to-Text is configured.',
    };
  }

  detectEncoding(ext: string): string {
    switch (ext.toLowerCase()) {
      case 'wav':
        return 'LINEAR16';
      case 'mp3':
        return 'MP3';
      case 'ogg':
        return 'OGG_OPUS';
      case 'm4a':
      case 'aac':
        return 'MP4';
      default:
        throw new BadRequestException(`Unsupported audio encoding for STT: ${ext}`);
    }
  }

  parseSttResponse(data: any): { rawTranscript: string; segments: SttSegment[] } {
    const results = Array.isArray(data?.results) ? data.results : [];
    const segments: SttSegment[] = [];
    const textParts: string[] = [];

    for (const r of results) {
      const alt = r?.alternatives?.[0];
      if (!alt || !alt.transcript) continue;
      const transcriptText = String(alt.transcript).trim();
      if (!transcriptText) continue;
      textParts.push(transcriptText);

      const words = Array.isArray(alt.words) ? alt.words : [];
      const firstWord = words[0];
      const lastWord = words[words.length - 1];
      const parseTime = (t: any) => {
        if (!t) return 0;
        const num = Number.parseFloat(String(t).replace(/s$/i, ''));
        return Number.isFinite(num) ? num : 0;
      };

      const startSec = firstWord ? parseTime(firstWord.startTime) : 0;
      const endSec = lastWord ? parseTime(lastWord.endTime) : startSec;
      const speakerTag = firstWord?.speakerTag ? `Speaker ${firstWord.speakerTag}` : 'Speaker';
      const confidence =
        typeof alt.confidence === 'number' && Number.isFinite(alt.confidence)
          ? alt.confidence
          : null;

      segments.push({
        speaker: speakerTag.slice(0, 12),
        start_sec: startSec,
        end_sec: endSec,
        transcript_text: transcriptText,
        confidence,
      });
    }

    return {
      rawTranscript: textParts.join(' ').trim(),
      segments,
    };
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

    const cfg = this.getSttConfigStatus();
    if (!cfg.configured) {
      return {
        provider: 'google_stt',
        configured: false,
        status: 'missing_configuration',
        message: 'Google Cloud Speech-to-Text credentials are not configured.',
      };
    }

    const relPath = String(row.file_path ?? '');
    const ext = path.extname(relPath).replace(/^\./, '').toLowerCase();
    const encoding = this.detectEncoding(ext);

    const { absolutePath } = await this.storage.resolveDownload(relPath);
    const stat = await fs.stat(absolutePath);
    if (stat.size <= 0) {
      throw new BadRequestException('Audio file is empty (0 bytes).');
    }
    if (stat.size > MAX_SYNC_STT_BYTES) {
      throw new BadRequestException('Audio file exceeds 25MB synchronous STT limit.');
    }

    const audioBase64 = (await fs.readFile(absolutePath)).toString('base64');
    const apiKey = (process.env.GOOGLE_STT_API_KEY || '').trim();
    const url = apiKey ? `${STT_ENDPOINT}?key=${encodeURIComponent(apiKey)}` : STT_ENDPOINT;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 120_000);
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          config: {
            encoding,
            languageCode: cfg.language,
            model: cfg.model,
            enableAutomaticPunctuation: true,
            enableWordTimeOffsets: true,
            diarizationConfig: { enableSpeakerDiarization: true },
          },
          audio: { content: audioBase64 },
        }),
        signal: controller.signal,
      });
      const data: any = await res.json().catch(() => ({}));
      if (!res.ok) {
        const msg = data?.error?.message || `HTTP ${res.status} from Google STT`;
        throw new BadRequestException(
          apiKey ? String(msg).split(apiKey).join('[REDACTED]') : String(msg),
        );
      }
      const parsed = this.parseSttResponse(data);
      return {
        provider: 'google_stt',
        configured: true,
        status: 'completed',
        rawTranscript: parsed.rawTranscript,
        segments: parsed.segments,
      };
    } finally {
      clearTimeout(timer);
    }
  }
}
