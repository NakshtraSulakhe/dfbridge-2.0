# M7D Gemini Integration Architecture

**Date:** 2026-12-22

## NestJS Backend (`GeminiQaService`)
- **Configuration Status (`GET /api/v1/qa/ai/config`):** Returns `{ enabled, configured, maskedKey, transcriptionModel, formattingModel, outputLanguage }` without exposing the raw API key.
- **Transcription (`POST /api/v1/qa/leads/:leadId/recordings/:recordingId/transcribe`):**
  - Verifies `qa.access` + `QaRecordingService.assertLeadAccess` + recording ownership.
  - If Gemini API key is missing, returns `{ configured: false, status: 'configuration_required', message: 'Gemini API key is not configured.' }` (never fabricates mock transcripts).
  - Resolves audio via `LeadStorageService.resolveDownload()`, enforces 25MB limit, calls Gemini `generateContent` with `temperature: 0.1, topP: 0.95`.
- **Formatting (`POST /api/v1/qa/leads/:leadId/transcripts/format`):**
  - Applies `TranscriptRuleEngine.process()` deterministically, then calls Gemini formatting model if configured.
- **Background Processing:** Queue-ready architecture; Redis/BullMQ live execution is **BLOCKED** when Redis is unavailable.
