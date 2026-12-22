# M7A QA Migration Gap Analysis

**Date:** 2026-12-21

| ID | Area | Gap / Blocker | Severity | Status |
|---|---|---|---|---|
| GAP-M7A-01 | Gemini AI API Key | `app_settings` has `0` `qa.ai.*` rows in local DB; live Gemini transcription/formatting is **BLOCKED** until `GEMINI_API_KEY` / `qa.ai.gemini_api_key` is provided | External | **BLOCKED** |
| GAP-M7A-02 | `Rework Needed` Task Creation | `action.php` inserts into `tasks` (`M10` not migrated yet); M7B should guard/noop or insert safely if `tasks` table exists | Medium | **IDENTIFIED** |
| GAP-M7A-03 | M6 Reuse | Reuse `LeadStorageService`, `DynamicTableService`, and `dbms_audit_logs` rather than duplicating file/table services | Architecture | **READY** |
