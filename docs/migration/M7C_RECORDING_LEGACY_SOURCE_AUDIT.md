# M7C Recording Legacy Source Audit

**Date:** 2026-12-22  
**Milestone:** M7C — Recording Playback & Transcript Workflow

## Inspected Legacy PHP Files
1. `../Demandflowbridge-main/modules/qa/action.php`
   - Handles QA status transitions (`Qualified`, `Disqualified`, `Rework Needed`, `In Progress`, `Reopened`, `Rectified`, `Pending`), QA remarks, and audit logging.
2. `../Demandflowbridge-main/modules/qa/transcript_action.php`
   - `get_status` / `get_transcript`: Fetches transcripts for a lead, with RBAC check (`isQA() || isAdmin() || canUserAccessLead($user, $lead)`).
   - `save_final`: Saves human-reviewed `final_transcript` with `reviewed_by` and `reviewed_at`.
   - `reformat`, `retry`, `test_format`: Gemini AI-dependent actions (deferred to **M7D**).
3. `../Demandflowbridge-main/includes/ai/TranscriptRepository.php`
   - Defines `lead_transcripts` schema (created on-demand by `ensureLeadTranscriptsSchema()` for Gemini background jobs; **not present** in live `leads` DB).
4. `../Demandflowbridge-main/includes/ai/AIConfig.php`
   - Stores Gemini API key, model names, and rule engine settings in `app_settings` (`qa.ai.*`). Preserved untouched for **M7D**.
