# M7D Transcription Workflow Mapping

**Date:** 2026-12-22

1. Authorized QA user opens `/leads/[id]` and accesses the recording.
2. User clicks **Request AI Transcription**.
3. Backend checks `qa.ai.gemini_api_key` / `GEMINI_API_KEY`.
   - If missing: returns `configuration_required` without fabricating output.
   - If present: submits base64 audio to Gemini, validates response, and returns preview/persisted segments without silently overwriting existing manual transcripts.
