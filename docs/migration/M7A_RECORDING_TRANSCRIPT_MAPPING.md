# M7A Recording & Transcript Mapping

**Sources:** `modules/qa/transcript_action.php`, `includes/ai/{AIConfig,GeminiClient,GeminiTranscriber,GeminiFormatter,TranscriptPromptBuilder,TranscriptRuleEngine,TranscriptRepository}.php`

1. **Recording Storage:** Primary path on `leads.recording_path` and additional/field recordings in `lead_files` (`field_id = 'call_recording'`).
2. **Transcript & AI Pipeline:**
   - `AIConfig::getSettings()` reads `qa.ai.*` from `app_settings` (currently **empty/unconfigured** in local `leads` DB → external Gemini AI calls are **BLOCKED** until `qa.ai.gemini_api_key` or `GEMINI_API_KEY` is configured).
   - `TranscriptRuleEngine` applies regex exclusions, replacements, and protected exceptions before `GeminiFormatter` / `GeminiTranscriber`.
   - `TranscriptRepository` persists speaker-segmented rows into `call_transcripts` (`recording_id`) and structured QA scores (`greeting_flag`, `pitch_flag`, `objection_flag`, `interest_level`, `qa_score`, `summary_json`) into `call_qa_analysis`.
3. **Manual Editing:** `transcript_action.php` supports manual human edits and status/retry actions with CSRF + role checks (`admin`, `qa_director`, `qa_manager`, `qa_agent`).
