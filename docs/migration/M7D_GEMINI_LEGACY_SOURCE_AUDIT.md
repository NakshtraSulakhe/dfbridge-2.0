# M7D Gemini Legacy Source Audit

**Date:** 2026-12-22  
**Milestone:** M7D — Gemini AI Integration, Transcription & Transcript Formatting

## Inspected Legacy PHP Files
1. `../Demandflowbridge-main/includes/ai/AIConfig.php`: 16 `qa.ai.*` settings in `app_settings` + `maskApiKey()`.
2. `../Demandflowbridge-main/includes/ai/GeminiClient.php`: `generateContent()` REST call to `generativelanguage.googleapis.com/v1beta/models/{model}:generateContent`, `sanitizeErrorMessage()`.
3. `../Demandflowbridge-main/includes/ai/GeminiTranscriber.php`: `transcribe()` (audio <= 25MB, base64 `inlineData`, `temperature: 0.1`, `topP: 0.95`, speaker labels).
4. `../Demandflowbridge-main/includes/ai/TranscriptRuleEngine.php`: `process()` deterministic preprocessing (protect emails/phones/exceptions, apply replacements, apply exclusions, restore).
5. `../Demandflowbridge-main/includes/ai/GeminiFormatter.php`: `format()` using `qa.ai.formatting_model` and `qa.ai.transcript_prompt`.
6. `../Demandflowbridge-main/modules/qa/transcript_action.php`: `reformat`, `retry`, `save_final`, `test_format`.
