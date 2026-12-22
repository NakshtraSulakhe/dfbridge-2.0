# M7C Recording & Transcript Database Mapping

**Date:** 2026-12-22  
**Database:** `leads` (MySQL via `mysql2/promise`)

## Inspected Tables
1. `lead_files` (`19,383` rows)
   - `id` (INT, PK), `lead_id` (INT, MUL), `field_id` (VARCHAR(80), MUL), `file_path` (VARCHAR(255)), `uploaded_at` (DATETIME).
   - Recordings are stored in `lead_files` (typically `field_id = 'recording'` or audio extensions `.mp3`, `.wav`, `.m4a`, `.aac`, `.ogg`) and/or `leads.recording_path`.
2. `call_transcripts` (`1` row)
   - `id` (INT, PK), `recording_id` (INT, MUL), `speaker` (VARCHAR(12), MUL), `start_sec` (DECIMAL(10,3), MUL), `end_sec` (DECIMAL(10,3)), `transcript_text` (TEXT), `confidence` (DECIMAL(5,3), NULL), `qa_comment` (TEXT, NULL), `created_at` (DATETIME).
3. `call_qa_analysis` (`1` row)
   - `recording_id` (INT, PK), `greeting_flag` (TINYINT(1)), `pitch_flag` (TINYINT(1)), `objection_flag` (TINYINT(1)), `interest_level` (VARCHAR(8)), `remarks` (TEXT), `qa_score` (INT), `updated_by` (INT), `updated_at` (DATETIME), `evaluation_timeline` (VARCHAR(16)), `vendor_contact_json` (TEXT), `summary_json` (TEXT).
4. `lead_transcripts`
   - **Not present** in live `leads` DB (only created on-demand by legacy Gemini worker). Deferred to **M7D**.
