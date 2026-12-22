# M7D.2 Provider Configuration Audit

**Date:** 2026-12-22

| Provider / Service | Configured | Auth Status | Notes |
|---|---|---|---|
| Google Cloud Speech-to-Text | **No** (`GOOGLE_CLOUD_PROJECT`, `GOOGLE_APPLICATION_CREDENTIALS`, `GOOGLE_STT_API_KEY` not set) | **Unknown / Missing Configuration** | `GET /api/v1/qa/ai/test-stt` returns `missing_configuration` |
| Google Gemini | **No** (`GEMINI_API_KEY` not set, `qa.ai.gemini_api_key` empty) | **Unknown / Missing Configuration** | `GET /api/v1/qa/ai/test-gemini` returns `missing_configuration` |
| Redis / BullMQ | **Unavailable** (`127.0.0.1:6379` `ECONNREFUSED`) | N/A | Async queue execution **BLOCKED** |
