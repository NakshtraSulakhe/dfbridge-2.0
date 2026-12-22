# Campaign Dynamic Table Safety Analysis — M5 Phase 0

**Source:** `ensureCampaignLeadTable()` (`includes/functions.php:4951-5036`) & `upsertCampaignLeadRow()` (`5038-5081`)  
**Observed MySQL State:** `100` existing `leads_<campaign_code>` tables (`37` to `66` columns, e.g., `leads_tg_1070_003` has `66` cols, `leads_tg_1090_002` has `37` cols).

## 1. Creation & Alteration Mechanics
1. **Table Naming:** `leads_` + sanitized lowercase `campaign_details.code` (e.g., `TG-1010-001` -> `leads_tg_1010_001`), validated by `/^[A-Za-z0-9_]+$/`.
2. **Base Schema (34 columns + 5 indexes):** Created via `CREATE TABLE IF NOT EXISTS` with `id INT NOT NULL PRIMARY KEY` (matches `leads.id`), campaign/client/QA/delivery/agent/vendor metadata, 13 standard contact/company columns, and 5 indexes (`idx_campaign`, `idx_created_at`, `idx_qa`, `idx_delivery`, `idx_email`).
3. **Custom Field Columns:** Iterates `forms.schema_json.fields`, normalizes `key` to snake_case (`normalizeFieldKey`), skips the 34 reserved columns, and runs `ALTER TABLE \`<table\>\` ADD COLUMN \`<key\>\` TEXT NULL` if missing.
4. **Defensive Lead Insert:** `upsertCampaignLeadRow()` also checks each incoming key via `campaignLeadColumnExists()` and adds missing `TEXT NULL` columns before `INSERT ... ON DUPLICATE KEY UPDATE`.

## 2. Historical Data & Safety Guarantees
- **Field Renamed / Removed:** Legacy `ensureCampaignLeadTable()` **never drops or renames** existing columns — historical columns and data remain intact in `leads_<code`.
- **Field Type Changed:** Columns for custom fields are uniformly `TEXT NULL`, avoiding `ALTER COLUMN` data truncation.
- **Live Campaign Lock:** `form-edit.php` prevents adding/removing keys or changing `type`/`visible`/`required` when any assigned campaign has `status = 'Live'`; admins must use `create_editable_copy`.
- **Concurrency Risk for 2.0:** `CREATE TABLE IF NOT EXISTS` and `ADD COLUMN` in PHP check `SHOW COLUMNS` without a lock. In NestJS (`mysql2/promise`), serialize DDL per `campaign_id` (e.g., advisory lock `GET_LOCK('ensure_lead_tbl_' + id, 10)` or `ER_DUP_FIELDNAME` 1060 idempotency) and **never** drop/truncate any of the 100 existing `leads_*` tables.
