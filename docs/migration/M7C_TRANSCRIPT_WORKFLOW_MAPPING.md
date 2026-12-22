# M7C Transcript Workflow Mapping

**Date:** 2026-12-22

## Supported Capabilities (Non-Gemini)
1. **Transcript Listing & Viewing (`GET /api/v1/qa/leads/:leadId/transcripts`):**
   - Returns recordings for the lead (`lead_files` audio entries + `leads.recording_path` metadata without exposing physical paths).
   - Returns `call_transcripts` segments ordered by `start_sec ASC, id ASC` with `id`, `recording_id`, `speaker`, `start_sec`, `end_sec`, `transcript_text`, `confidence`, `qa_comment`, `created_at`.
   - Returns `call_qa_analysis` if present for the recording.
2. **Manual Transcript Segment Creation (`POST /api/v1/qa/leads/:leadId/transcripts`):**
   - Authorized QA/Admin roles can add manual transcript segments (`recording_id`, `speaker`, `start_sec`, `end_sec`, `transcript_text`, `qa_comment`).
3. **QA Comment / Segment Update (`PATCH /api/v1/qa/leads/:leadId/transcripts/:segmentId`):**
   - Authorized QA/Admin roles can update `qa_comment` and `transcript_text` on existing `call_transcripts` segments.
4. **Gemini Exclusion (M7D):**
   - No Gemini API calls, no `lead_transcripts` job creation, no `reformat`/`retry` AI actions in M7C.
