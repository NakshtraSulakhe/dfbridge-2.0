# M7D Gemini Configuration Mapping

**Date:** 2026-12-22

## Legacy `qa.ai.*` Settings (`app_settings` + `GEMINI_API_KEY` env fallback)
- `qa.ai.enabled` (`'0'`/`'1'`)
- `qa.ai.gemini_api_key` (server-side only; **never** returned in API responses; masked as `AIConfig::maskApiKey()`)
- `qa.ai.transcription_model` (`'gemini-1.5-flash'`)
- `qa.ai.formatting_model` (`'gemini-1.5-flash'`)
- `qa.ai.output_language` (`'English'`)
- `qa.ai.transcript_prompt`, `qa.ai.exclusions`, `qa.ai.replacements`, `qa.ai.exceptions`
- `qa.ai.preserve_numbers`, `qa.ai.preserve_emails`, `qa.ai.preserve_phones`, `qa.ai.preserve_names`, `qa.ai.speaker_labels`, `qa.ai.max_retries` (`'3'`)
