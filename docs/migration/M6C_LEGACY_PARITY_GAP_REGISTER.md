# M6C Legacy Parity Gap Register

| ID | Area | Legacy PHP Behavior | M6C 2.0 Behavior | Severity | Status / Target Milestone |
|---|---|---|---|---|---|
| GAP-M6C-01 | `campaign_details.suppression_path` | Uploaded CSV/XLS/XLSX stored as campaign attachment on `campaign-details.php`; never parsed by `agent.php` or `check_duplicates.php`. | `GET /api/v1/leads/suppression` lists campaigns with `suppression_path` configured; no automated parsing invented. | Info (Legacy Parity) | **VERIFIED** (Matches legacy; file download lives in Campaign files) |
| GAP-M6C-02 | `dfDuplicateValidateInput` (`accepted_duplicates >= 2`) | Rejects when `existing >= limit` (`limit = max(1, accepted_duplicates)`). | Resolved via shared `evaluateDuplicateLimit()` in `lead-duplicate-rules.util.ts` used by both M6A & M6D (verified for 0/1/2/3 in `milestone6d.test.ts`). | Low | **RESOLVED** (M6D) |
| GAP-M6C-03 | `vendor_campaign_map.status` column in `LeadsEntryService` | `vendor_campaign_map` has no `status` column in MySQL (`milestone6b` logged benign caught SQL error). | Caught via `.catch(() => [])`; does not affect `LeadsDuplicatesService` or M6C. | Low | Cleanup in M6D / M10 Vendor Portal |
