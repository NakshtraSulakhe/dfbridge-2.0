# M7D Transcript Formatting Mapping

**Date:** 2026-12-22

## `TranscriptRuleEngine` + `GeminiFormatter`
1. Protect emails, phone numbers, and `qa.ai.exceptions` terms with placeholders.
2. Apply `qa.ai.replacements` (`from -> to`) word-aware.
3. Apply `qa.ai.exclusions` (filler words / bracketed noise tags).
4. Restore protected placeholders.
5. Pass filtered text to `qa.ai.formatting_model` with `qa.ai.transcript_prompt` when Gemini is configured.
