# M7A QA Legacy Source Inventory

**Date:** 2026-12-21  
**Mode:** Strictly Read-Only Phase 0 (`../Demandflowbridge-main`)

| File | Purpose | Key Symbols / Guards |
|---|---|---|
| `modules/qa/dashboard.php` | QA Manager/Agent dashboard & metrics | `qa.dashboard.page`, `qa.access` |
| `modules/qa/audit.php` | QA Pending Audit queue & review workspace | `qa.audit.page`, `qa.access` |
| `modules/qa/action.php` | POST handler for QA status, comments, delivery & rework task creation | `qa.action.endpoint`, `updateLeadQuality()` |
| `modules/qa/assignments.php` | Campaign-to-QA user assignment & open request resolution | `requireRole(['admin','qa_director','qa_manager'])` |
| `modules/qa/request-assignment.php` | QA agent request for campaign assignment | `qa_assignment_requests` |
| `modules/qa/transcript_action.php` | AJAX endpoint for transcript status, Gemini formatting & human edits | `AIConfig`, `GeminiFormatter`, `TranscriptRepository` |
| `includes/ai/AIConfig.php` | Loads/saves `qa.ai.*` settings from `app_settings` | `AIConfig::getSettings()`, `saveSettings()` |
| `includes/ai/GeminiClient.php` | HTTP client for Google Gemini API | `GeminiClient` |
| `includes/ai/GeminiTranscriber.php` | Audio-to-transcript via Gemini | `GeminiTranscriber` |
| `includes/ai/GeminiFormatter.php` | Transcript formatting via Gemini | `GeminiFormatter` |
| `includes/ai/TranscriptPromptBuilder.php` | Prompt assembly for Gemini | `TranscriptPromptBuilder` |
| `includes/ai/TranscriptRuleEngine.php` | Exclusions/replacements/exceptions regex rules | `TranscriptRuleEngine::process()` |
| `includes/ai/TranscriptRepository.php` | Persistence for `call_transcripts` & `call_qa_analysis` | `TranscriptRepository` |
| `includes/functions.php` | Core QA helpers | `getQaVisibleCampaignIdsForUser()` (`5212`), `updateLeadQuality()` (`17460`) |
