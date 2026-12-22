# M7D Security & Privacy Audit

**Date:** 2026-12-22

- Gemini API key is stored server-side only (`GEMINI_API_KEY` env or `app_settings`), never returned in JSON responses, never logged, and stripped from provider error messages.
- Lead & campaign scope (`QaRecordingService.assertLeadAccess`) and `LeadStorageService.resolveDownload` prevent IDOR and path traversal before any audio is read or submitted.
- No real customer recordings are submitted to Gemini during automated or browser testing.
