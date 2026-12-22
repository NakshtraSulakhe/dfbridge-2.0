# Lead Duplicate Detection & Suppression Mapping — M6 Phase 0

**Sources:** `includes/functions.php:6286-6383` (`dfDuplicateValidateInput`, `dfDuplicateIncrementBatchCounts`, `extractDomain`, `findClientDomainSuppressionLead`), `modules/leads/check_duplicates.php`

## 1. Per-Field Campaign Duplicate Rules (`dfDuplicateValidateInput()`)
- Reads `duplicate_check = true` and `accepted_duplicates` (`limit >= 1`, default `1`) from `forms.schema_json.fields`.
- Normalizes field keys via `dfNormalizeFieldKey()` and values via `dfNormalizeDuplicateValue()` (lowercase, trimmed). Empty values are skipped.
- Evaluates `current = existing_db_count + in_batch_count`.
- **Rejection condition:** If `current >= limit`, rejects with structured error (`field_key`, `field_label`, `value`, `allowed`, `existing`, `in_file`).

## 2. Client-Level 90-Day Domain Suppression (`findClientDomainSuppressionLead()`)
- Normalizes company website/email domain via `extractDomain()`.
- Resolves `client_id` from `campaign_details` for `$campaignId`.
- Queries `leads l JOIN campaign_details d ON d.campaign_id = l.campaign_id` where:
  - `d.client_id = ?`
  - `l.client_delivery_status = 'Delivered'`
  - `l.company_domain = ?`
  - `COALESCE(l.qa_updated_at, l.created_at) >= (NOW() - INTERVAL 90 DAY)`
- If a match exists, blocks duplicate submission/import within the 90-day client suppression window.

## 3. Live Duplicate Search (`check_duplicates.php`)
- Accepts `first_name`, `last_name`, `email`, `company_name`, `search`, `campaign_id` (or `all_data = true` -> `campaignId = 0`), calls `findDuplicateLeads(..., limit=20)`.
