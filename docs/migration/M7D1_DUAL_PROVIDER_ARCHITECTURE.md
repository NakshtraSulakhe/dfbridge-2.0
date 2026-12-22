# M7D.1 Dual Google AI Provider Architecture

**Date:** 2026-12-22

## Independent Providers
1. **Google Cloud Speech-to-Text (`GoogleSpeechToTextService`)**
   - Audio transcription (`POST /api/v1/qa/leads/:leadId/recordings/:recordingId/transcribe`).
   - Encoding detection (`LINEAR16`, `MP3`, `OGG_OPUS`, `MP4`), word-level timestamps, speaker diarization (`Speaker <tag>`), and confidence values.
   - Configured via `GOOGLE_CLOUD_PROJECT`, `GOOGLE_CLOUD_LOCATION`, `GOOGLE_APPLICATION_CREDENTIALS` / `GOOGLE_STT_API_KEY`, `GOOGLE_STT_LANGUAGE`, `GOOGLE_STT_MODEL`.
2. **Google Gemini (`GeminiQaService`)**
   - Transcript formatting (`POST /api/v1/qa/leads/:leadId/transcripts/format`) with legacy `TranscriptRuleEngine`.
   - Structured AI QA analysis (`POST /api/v1/qa/leads/:leadId/transcripts/analyze`) returning `greeting_flag`, `pitch_flag`, `objection_flag`, `interest_level`, `qa_score`, `evaluation_timeline`, `remarks`, `summary` without auto-qualifying/disqualifying leads.
   - Configured via `GEMINI_API_KEY` / `qa.ai.gemini_api_key` and `qa.ai.formatting_model`.
3. **Configuration Status (`GET /api/v1/qa/ai/config`)**
   - Reports `{ speechToText, gemini, configured }` independently without exposing secrets.
